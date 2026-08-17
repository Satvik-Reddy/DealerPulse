"""
Import dealership_data.json into the database.

    python manage.py import_data /path/to/dealership_data.json

This version is written against the ACTUAL shape of dealership_data.json
(verified against the real export), not the assignment brief. The shape is:

{
  "branches": [{"id", "name", "city"}],

  "sales_reps": [{"id", "name", "branch_id", "role", "joined"}],

  "leads": [{
      "id", "customer_name", "phone", "source", "model_interested",
      "status": "current status string (new/contacted/test_drive/negotiation/"
                "order_placed/delivered/lost)",
      "assigned_to": "sales rep external id (maps to sales_reps[].id)",
      "branch_id",
      "created_at", "last_activity_at",
      "status_history": [{"status", "timestamp", "note"}],
      "expected_close_date", "deal_value", "lost_reason"
  }],

  "targets": [{"branch_id", "month": "YYYY-MM", "target_units", "target_revenue"}],

  "deliveries": [{
      "lead_id", "order_date", "delivery_date", "days_to_deliver", "delay_reason"
  }]  # NOTE: deliveries carry no branch_id/rep_id/promised_date/revenue of
      # their own -- those are derived from the linked Lead below.
}

Key differences from the old (brief-based) importer this replaces:
  - sales_reps have "joined", not present before.
  - leads use "assigned_to" (not "rep_id"), "created_at"/"last_activity_at"
    (not "updated_at"), "deal_value" (not "estimated_value"), and also carry
    "customer_name", "phone", "expected_close_date" which the old importer
    didn't know about at all.
  - targets use "target_units"/"target_revenue" (not "unit_target"/
    "revenue_target"), and "month" is "YYYY-MM" (no day component).
  - deliveries have "delivery_date"/"days_to_deliver" (not "delivered_date"/
    "delay_days"), have no "promised_date" or "revenue" field, and have no
    branch_id/rep_id at all -- these three are backfilled from the Lead
    (expected_close_date -> promised_date, deal_value -> revenue,
    lead.branch/lead.rep -> branch/rep).

This importer is defensive about the *target model* rather than the source
JSON: field names below are what's actually in the JSON (no guessing), but
before writing to the DB we check whether the destination model actually
has a given field (via `_model_has_field`) so this command won't blow up
if core.models doesn't have e.g. `customer_name` on Lead yet -- it'll just
skip that field and tell you in the summary.
"""
import json
from datetime import datetime, date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from core.models import Branch, SalesRep, Lead, LeadStatusEvent, Target, Delivery


def _get(d, *keys, default=None):
    for k in keys:
        if k in d and d[k] is not None:
            return d[k]
    return default


def _parse_dt(value):
    if not value:
        return None
    if isinstance(value, (int, float)):
        return datetime.fromtimestamp(value)
    return datetime.fromisoformat(str(value).replace("Z", "+00:00"))


def _parse_date(value):
    dt = _parse_dt(value)
    return dt.date() if dt else None


def _parse_month(value):
    """Targets use 'YYYY-MM'. Fall back to full-date parsing just in case."""
    if not value:
        return None
    try:
        return datetime.strptime(str(value), "%Y-%m").date()
    except ValueError:
        return _parse_date(value)


def _model_has_field(model, field_name):
    try:
        model._meta.get_field(field_name)
        return True
    except Exception:
        return False


def _filter_to_model_fields(model, defaults, skipped_tracker):
    """Drop keys that don't exist on `model`, remembering what we dropped."""
    clean = {}
    for k, v in defaults.items():
        if _model_has_field(model, k):
            clean[k] = v
        else:
            skipped_tracker.add(k)
    return clean


class Command(BaseCommand):
    help = "Import dealership_data.json into Branch/SalesRep/Lead/Target/Delivery tables"

    def add_arguments(self, parser):
        parser.add_argument("json_path", type=str)
        parser.add_argument(
            "--flush", action="store_true",
            help="Delete existing rows in these tables before importing",
        )

    def handle(self, *args, **options):
        path = options["json_path"]
        try:
            with open(path) as f:
                data = json.load(f)
        except FileNotFoundError:
            raise CommandError(f"File not found: {path}")
        except json.JSONDecodeError as e:
            raise CommandError(f"Invalid JSON in {path}: {e}")

        if options["flush"]:
            self.stdout.write("Flushing existing data...")
            Delivery.objects.all().delete()
            LeadStatusEvent.objects.all().delete()
            Lead.objects.all().delete()
            Target.objects.all().delete()
            SalesRep.objects.all().delete()
            Branch.objects.all().delete()

        self._skipped_fields = {
            "SalesRep": set(), "Lead": set(), "Target": set(), "Delivery": set(),
        }

        with transaction.atomic():
            branch_count = self._import_branches(data)
            rep_count = self._import_reps(data)
            lead_count, event_count = self._import_leads(data)
            target_count = self._import_targets(data)
            delivery_count = self._import_deliveries(data)

        self.stdout.write(self.style.SUCCESS(
            f"Imported: {branch_count} branches, {rep_count} reps, "
            f"{lead_count} leads ({event_count} status events), "
            f"{target_count} targets, {delivery_count} deliveries."
        ))

        for model_name, fields in self._skipped_fields.items():
            if fields:
                self.stdout.write(self.style.WARNING(
                    f"{model_name}: source JSON had fields with no matching "
                    f"model column, so these were ignored: {sorted(fields)}"
                ))

    # ------------------------------------------------------------------
    # Branches
    # ------------------------------------------------------------------
    def _import_branches(self, data):
        rows = _get(data, "branches", default=[])
        count = 0
        for row in rows:
            ext_id = str(_get(row, "id"))
            Branch.objects.update_or_create(
                external_id=ext_id,
                defaults={
                    "name": _get(row, "name", default=""),
                    "city": _get(row, "city", default=""),
                },
            )
            count += 1
        return count

    # ------------------------------------------------------------------
    # Sales reps
    # ------------------------------------------------------------------
    def _import_reps(self, data):
        rows = _get(data, "sales_reps", default=[])
        count = 0
        for row in rows:
            ext_id = str(_get(row, "id"))
            branch_ext = str(_get(row, "branch_id"))
            branch = Branch.objects.filter(external_id=branch_ext).first()

            role_raw = (_get(row, "role", default="sales_officer") or "sales_officer").lower()
            role = "branch_manager" if "manager" in role_raw else "sales_officer"

            defaults = {
                "name": _get(row, "name", default=""),
                "role": role,
                "branch": branch,
                "joined_date": _parse_date(_get(row, "joined")),
            }
            defaults = _filter_to_model_fields(SalesRep, defaults, self._skipped_fields["SalesRep"])

            SalesRep.objects.update_or_create(external_id=ext_id, defaults=defaults)
            count += 1
        return count

    # ------------------------------------------------------------------
    # Leads (+ status history)
    # ------------------------------------------------------------------
    def _import_leads(self, data):
        rows = _get(data, "leads", default=[])
        lead_count = 0
        event_count = 0
        for row in rows:
            ext_id = str(_get(row, "id"))
            branch_ext = str(_get(row, "branch_id"))
            branch = Branch.objects.filter(external_id=branch_ext).first()
            if branch is None:
                continue  # can't import a lead with no branch link

            rep_ext = _get(row, "assigned_to")
            rep = SalesRep.objects.filter(external_id=str(rep_ext)).first() if rep_ext else None

            history = _get(row, "status_history", default=[])
            current_status = _get(row, "status")
            if not current_status and history:
                current_status = _get(history[-1], "status", default="new")
            current_status = (current_status or "new").lower().replace(" ", "_")

            created_at = _parse_dt(_get(row, "created_at")) or (
                _parse_dt(_get(history[0], "timestamp")) if history else datetime.now()
            )
            updated_at = _parse_dt(_get(row, "last_activity_at")) or (
                _parse_dt(_get(history[-1], "timestamp")) if history else created_at
            )

            defaults = {
                "branch": branch,
                "rep": rep,
                "customer_name": _get(row, "customer_name", default=""),
                "phone": _get(row, "phone", default=""),
                "source": _get(row, "source", default=""),
                "model_interested": _get(row, "model_interested", default=""),
                "current_status": current_status,
                "created_at": created_at,
                "updated_at": updated_at,
                "lost_reason": _get(row, "lost_reason", default="") or "",
                "estimated_value": _get(row, "deal_value"),
                "expected_close_date": _parse_date(_get(row, "expected_close_date")),
            }
            defaults = _filter_to_model_fields(Lead, defaults, self._skipped_fields["Lead"])

            lead, _created = Lead.objects.update_or_create(external_id=ext_id, defaults=defaults)
            lead_count += 1

            lead.status_history.all().delete()
            events = []
            for ev in history:
                ts = _parse_dt(_get(ev, "timestamp"))
                if not ts:
                    continue
                events.append(LeadStatusEvent(
                    lead=lead,
                    status=(_get(ev, "status", default="new") or "new").lower().replace(" ", "_"),
                    timestamp=ts,
                    note=_get(ev, "note", default="") or "",
                ))
            LeadStatusEvent.objects.bulk_create(events)
            event_count += len(events)

        return lead_count, event_count

    # ------------------------------------------------------------------
    # Targets
    # ------------------------------------------------------------------
    def _import_targets(self, data):
        rows = _get(data, "targets", default=[])
        count = 0
        for row in rows:
            branch_ext = str(_get(row, "branch_id"))
            branch = Branch.objects.filter(external_id=branch_ext).first()
            if branch is None:
                continue
            month = _parse_month(_get(row, "month"))
            if month is None:
                continue
            month = month.replace(day=1)

            defaults = {
                "unit_target": _get(row, "target_units", default=0) or 0,
                "revenue_target": _get(row, "target_revenue", default=0) or 0,
            }
            defaults = _filter_to_model_fields(Target, defaults, self._skipped_fields["Target"])

            Target.objects.update_or_create(branch=branch, month=month, defaults=defaults)
            count += 1
        return count

    # ------------------------------------------------------------------
    # Deliveries
    # ------------------------------------------------------------------
    def _import_deliveries(self, data):
        rows = _get(data, "deliveries", default=[])
        count = 0
        for row in rows:
            lead_ext = str(_get(row, "lead_id"))
            lead = Lead.objects.filter(external_id=lead_ext).first()
            if lead is None:
                continue  # delivery references a lead we don't have

            # deliveries carry no branch_id/rep_id/promised_date/revenue of
            # their own in this JSON -- derive them from the linked lead.
            branch = getattr(lead, "branch", None)
            rep = getattr(lead, "rep", None)
            promised_date = getattr(lead, "expected_close_date", None)
            revenue = getattr(lead, "estimated_value", None)

            defaults = {
                "branch": branch,
                "rep": rep,
                "order_date": _parse_date(_get(row, "order_date")),
                "delivered_date": _parse_date(_get(row, "delivery_date")),
                "promised_date": promised_date,
                "delay_days": _get(row, "days_to_deliver", default=0) or 0,
                "delay_reason": _get(row, "delay_reason", default="") or "",
                "revenue": revenue,
            }
            defaults = _filter_to_model_fields(Delivery, defaults, self._skipped_fields["Delivery"])

            Delivery.objects.update_or_create(lead=lead, defaults=defaults)
            count += 1
        return count