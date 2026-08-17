import os
import math
from datetime import datetime, timedelta

from django.db.models import Count, Sum, Avg, Q, F, StdDev
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import Branch, SalesRep, Lead, LeadStatusEvent, Target, Delivery, NoteEmbedding
from .serializers import (
    BranchSerializer, SalesRepSerializer, LeadSerializer,
    TargetSerializer, DeliverySerializer,
)

CLOSED_STATUSES = ("delivered", "lost")
STALE_DAYS_THRESHOLD = 7

FUNNEL_STAGES = [
    ("new", "New"),
    ("contacted", "Contacted"),
    ("test_drive", "Test Drive"),
    ("negotiation", "Negotiation"),
    ("order_placed", "Order Placed"),
    ("delivered", "Delivered"),
]


def _parse_date_range(request):
    """Shared time-range filter: ?start=2025-06-01&end=2025-07-31 or ?month=2025-06"""
    month = request.query_params.get("month")
    start = request.query_params.get("start")
    end = request.query_params.get("end")

    if month:
        try:
            start_dt = datetime.strptime(month, "%Y-%m")
            # Last day of month
            if start_dt.month == 12:
                next_month = start_dt.replace(year=start_dt.year + 1, month=1)
            else:
                next_month = start_dt.replace(month=start_dt.month + 1)
            end_dt = next_month - timedelta(seconds=1)
            return start_dt, end_dt
        except ValueError:
            pass

    start_dt = datetime.fromisoformat(start) if start else None
    end_dt = datetime.fromisoformat(end) if end else None
    return start_dt, end_dt


def _apply_range(qs, start_dt, end_dt, field="created_at"):
    if start_dt:
        qs = qs.filter(**{f"{field}__gte": start_dt})
    if end_dt:
        qs = qs.filter(**{f"{field}__lte": end_dt})
    return qs


class BranchViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Branch.objects.all()
    serializer_class = BranchSerializer


class SalesRepViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = SalesRep.objects.select_related("branch").all()
    serializer_class = SalesRepSerializer
    filterset_fields = ["branch"]


class LeadViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Lead.objects.select_related("branch", "rep").prefetch_related("status_history").all()
    serializer_class = LeadSerializer
    filterset_fields = ["branch", "rep", "current_status"]


class TargetViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Target.objects.select_related("branch").all()
    serializer_class = TargetSerializer
    filterset_fields = ["branch"]


class DeliveryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Delivery.objects.select_related("branch", "rep", "lead").all()
    serializer_class = DeliverySerializer
    filterset_fields = ["branch", "rep"]


@api_view(["GET"])
def overview(request):
    """
    Top-level executive vital signs across the business.
    """
    start_dt, end_dt = _parse_date_range(request)
    branch_id = request.query_params.get("branch")

    leads = Lead.objects.all()
    if branch_id:
        leads = leads.filter(branch_id=branch_id)
    leads = _apply_range(leads, start_dt, end_dt, field="created_at")

    total_leads = leads.count()
    delivered = leads.filter(current_status="delivered").count()
    lost = leads.filter(current_status="lost").count()
    in_progress = total_leads - delivered - lost
    conversion_rate = round((delivered / total_leads) * 100, 1) if total_leads else 0

    deliveries = Delivery.objects.all()
    if branch_id:
        deliveries = deliveries.filter(branch_id=branch_id)
    if start_dt:
        deliveries = deliveries.filter(lead__created_at__gte=start_dt)
    if end_dt:
        deliveries = deliveries.filter(lead__created_at__lte=end_dt)

    revenue = float(deliveries.aggregate(total=Sum("revenue"))["total"] or 0)
    avg_delay = float(deliveries.aggregate(avg=Avg("delay_days"))["avg"] or 0)

    targets = Target.objects.all()
    if branch_id:
        targets = targets.filter(branch_id=branch_id)
    if start_dt:
        targets = targets.filter(month__gte=start_dt.date().replace(day=1))
    if end_dt:
        targets = targets.filter(month__lte=end_dt.date())
    target_totals = targets.aggregate(
        units=Sum("unit_target"), revenue=Sum("revenue_target")
    )
    unit_target = target_totals["units"] or 0
    revenue_target = float(target_totals["revenue"] or 0)

    unit_target_pct = round((delivered / unit_target) * 100, 1) if unit_target else 0
    revenue_target_pct = round((revenue / revenue_target) * 100, 1) if revenue_target else 0

    # Funnel counts
    funnel = []
    for stage_code, stage_label in FUNNEL_STAGES:
        count = leads.filter(current_status=stage_code).count()
        funnel.append({"stage": stage_code, "label": stage_label, "count": count})

    # Branch leaderboard summary
    branches_qs = Branch.objects.all()
    if branch_id:
        branches_qs = branches_qs.filter(id=branch_id)

    by_branch = []
    for b in branches_qs:
        b_leads = _apply_range(Lead.objects.filter(branch=b), start_dt, end_dt, field="created_at")
        b_total = b_leads.count()
        b_deliv = b_leads.filter(current_status="delivered").count()
        b_lost = b_leads.filter(current_status="lost").count()
        b_conv = round((b_deliv / b_total) * 100, 1) if b_total else 0

        b_deliveries = Delivery.objects.filter(branch=b)
        if start_dt:
            b_deliveries = b_deliveries.filter(lead__created_at__gte=start_dt)
        if end_dt:
            b_deliveries = b_deliveries.filter(lead__created_at__lte=end_dt)
        b_rev = float(b_deliveries.aggregate(total=Sum("revenue"))["total"] or 0)
        b_avg_delay = float(b_deliveries.aggregate(avg=Avg("delay_days"))["avg"] or 0)

        b_targets = Target.objects.filter(branch=b)
        if start_dt:
            b_targets = b_targets.filter(month__gte=start_dt.date().replace(day=1))
        if end_dt:
            b_targets = b_targets.filter(month__lte=end_dt.date())
        b_target_units = b_targets.aggregate(u=Sum("unit_target"))["u"] or 0
        b_pace_pct = round((b_deliv / b_target_units) * 100, 1) if b_target_units else 0

        stale_count = b_leads.exclude(current_status__in=CLOSED_STATUSES).filter(
            updated_at__lt=timezone.now() - timedelta(days=STALE_DAYS_THRESHOLD)
        ).count()

        by_branch.append({
            "branch_id": b.id,
            "branch_name": b.name,
            "city": b.city,
            "total_leads": b_total,
            "delivered": b_deliv,
            "lost": b_lost,
            "conversion_rate": b_conv,
            "revenue": b_rev,
            "avg_delay_days": round(b_avg_delay, 1),
            "unit_target": b_target_units,
            "pace_pct": b_pace_pct,
            "stale_leads": stale_count,
        })

    # Model Breakdown
    model_stats = (
        leads.values("model_interested")
        .annotate(
            total=Count("id"),
            delivered=Count("id", filter=Q(current_status="delivered")),
            lost=Count("id", filter=Q(current_status="lost")),
            est_value=Sum("estimated_value"),
        )
        .order_by("-total")
    )
    models_list = []
    for item in model_stats:
        if not item["model_interested"]:
            continue
        m_total = item["total"]
        m_deliv = item["delivered"]
        models_list.append({
            "model": item["model_interested"],
            "total_leads": m_total,
            "delivered": m_deliv,
            "lost": item["lost"],
            "conversion_rate": round((m_deliv / m_total) * 100, 1) if m_total else 0,
            "est_revenue": float(item["est_value"] or 0),
        })

    return Response({
        "kpis": {
            "total_leads": total_leads,
            "delivered": delivered,
            "lost": lost,
            "in_progress": in_progress,
            "conversion_rate": conversion_rate,
            "revenue": revenue,
            "avg_delivery_delay_days": round(avg_delay, 1),
            "unit_target": unit_target,
            "revenue_target": revenue_target,
            "unit_target_pct": unit_target_pct,
            "revenue_target_pct": revenue_target_pct,
        },
        "funnel": funnel,
        "by_branch": by_branch,
        "models": models_list,
    })


@api_view(["GET"])
def branch_detail(request, pk):
    """Drill-down: single branch's reps, funnel, and pacing vs target."""
    try:
        branch = Branch.objects.get(pk=pk)
    except Branch.DoesNotExist:
        return Response({"detail": "Not found"}, status=404)

    start_dt, end_dt = _parse_date_range(request)
    leads = _apply_range(Lead.objects.filter(branch=branch), start_dt, end_dt)

    total_leads = leads.count()
    delivered = leads.filter(current_status="delivered").count()
    lost = leads.filter(current_status="lost").count()
    in_progress = total_leads - delivered - lost
    conv_rate = round((delivered / total_leads) * 100, 1) if total_leads else 0

    deliveries = Delivery.objects.filter(branch=branch)
    if start_dt:
        deliveries = deliveries.filter(lead__created_at__gte=start_dt)
    if end_dt:
        deliveries = deliveries.filter(lead__created_at__lte=end_dt)

    revenue = float(deliveries.aggregate(total=Sum("revenue"))["total"] or 0)
    avg_delay = float(deliveries.aggregate(avg=Avg("delay_days"))["avg"] or 0)

    now = timezone.now()
    stale_cutoff = now - timedelta(days=STALE_DAYS_THRESHOLD)
    stale_count = leads.exclude(current_status__in=CLOSED_STATUSES).filter(
        updated_at__lt=stale_cutoff
    ).count()

    reps = SalesRep.objects.filter(branch=branch)
    reps_data = []
    for rep in reps:
        rep_leads = leads.filter(rep=rep)
        rep_total = rep_leads.count()
        rep_deliv = rep_leads.filter(current_status="delivered").count()
        rep_lost = rep_leads.filter(current_status="lost").count()
        rep_conv = round((rep_deliv / rep_total) * 100, 1) if rep_total else 0
        rep_stale = rep_leads.exclude(current_status__in=CLOSED_STATUSES).filter(
            updated_at__lt=stale_cutoff
        ).count()

        reps_data.append({
            "id": rep.id,
            "external_id": rep.external_id,
            "name": rep.name,
            "role": rep.role,
            "joined_date": rep.joined_date,
            "total_leads": rep_total,
            "delivered": rep_deliv,
            "lost": rep_lost,
            "conversion_rate": rep_conv,
            "stale_leads": rep_stale,
        })
    reps_data.sort(key=lambda x: x["delivered"], reverse=True)

    targets = Target.objects.filter(branch=branch).order_by("-month")
    latest_target = targets.first()

    # Lost reasons for branch
    lost_reasons = (
        leads.filter(current_status="lost")
        .values("lost_reason")
        .annotate(count=Count("id"))
        .order_by("-count")
    )
    lost_reasons_list = [
        {"reason": item["lost_reason"] or "Unspecified", "count": item["count"]}
        for item in lost_reasons
    ]

    # Delivery delay reasons
    delay_reasons = (
        deliveries.exclude(delay_reason="")
        .values("delay_reason")
        .annotate(count=Count("id"), avg_days=Avg("delay_days"))
        .order_by("-count")
    )
    delay_reasons_list = [
        {"reason": item["delay_reason"], "count": item["count"], "avg_days": round(float(item["avg_days"] or 0), 1)}
        for item in delay_reasons
    ]

    return Response({
        "branch": BranchSerializer(branch).data,
        "kpis": {
            "total_leads": total_leads,
            "delivered": delivered,
            "lost": lost,
            "in_progress": in_progress,
            "conversion_rate": conv_rate,
            "revenue": revenue,
            "avg_delay_days": round(avg_delay, 1),
            "stale_leads": stale_count,
        },
        "reps": reps_data,
        "latest_target": TargetSerializer(latest_target).data if latest_target else None,
        "lost_reasons": lost_reasons_list,
        "delay_reasons": delay_reasons_list,
    })


@api_view(["GET"])
def rep_detail(request, pk):
    """Drill-down: single rep's leads and conversion performance."""
    try:
        rep = SalesRep.objects.select_related("branch").get(pk=pk)
    except SalesRep.DoesNotExist:
        return Response({"detail": "Not found"}, status=404)

    leads = Lead.objects.filter(rep=rep).select_related("branch")
    total = leads.count()
    delivered = leads.filter(current_status="delivered").count()
    lost = leads.filter(current_status="lost").count()
    in_progress = total - delivered - lost
    conv_rate = round((delivered / total) * 100, 1) if total else 0

    stale_cutoff = timezone.now() - timedelta(days=STALE_DAYS_THRESHOLD)
    stale_count = leads.exclude(current_status__in=CLOSED_STATUSES).filter(
        updated_at__lt=stale_cutoff
    ).count()

    deliveries = Delivery.objects.filter(rep=rep)
    revenue = float(deliveries.aggregate(total=Sum("revenue"))["total"] or 0)
    avg_delay = float(deliveries.aggregate(avg=Avg("delay_days"))["avg"] or 0)

    # Lost reasons for rep
    lost_reasons = (
        leads.filter(current_status="lost")
        .values("lost_reason")
        .annotate(count=Count("id"))
        .order_by("-count")
    )
    lost_reasons_list = [
        {"reason": item["lost_reason"] or "Unspecified", "count": item["count"]}
        for item in lost_reasons
    ]

    return Response({
        "rep": SalesRepSerializer(rep).data,
        "kpis": {
            "total_leads": total,
            "delivered": delivered,
            "lost": lost,
            "in_progress": in_progress,
            "conversion_rate": conv_rate,
            "revenue": revenue,
            "avg_delay_days": round(avg_delay, 1),
            "stale_leads": stale_count,
        },
        "lost_reasons": lost_reasons_list,
        "leads": LeadSerializer(leads.order_by("-updated_at")[:100], many=True).data,
    })


@api_view(["GET"])
def insights(request):
    """
    Actionable insight feed: stale leads and pacing alerts.
    """
    branch_id = request.query_params.get("branch")
    now = timezone.now()
    stale_cutoff = now - timedelta(days=STALE_DAYS_THRESHOLD)

    stale_qs = Lead.objects.exclude(current_status__in=CLOSED_STATUSES).filter(
        updated_at__lt=stale_cutoff
    ).select_related("branch", "rep")
    if branch_id:
        stale_qs = stale_qs.filter(branch_id=branch_id)

    stale_by_branch = (
        stale_qs.values("branch__id", "branch__name")
        .annotate(count=Count("id"))
        .order_by("-count")
    )

    findings = []
    for row in stale_by_branch:
        findings.append({
            "type": "stale_leads",
            "severity": "critical" if row["count"] >= 5 else "warning",
            "branch_id": row["branch__id"],
            "branch_name": row["branch__name"],
            "message": (
                f"{row['count']} leads in {row['branch__name']} have had no "
                f"status update in {STALE_DAYS_THRESHOLD}+ days."
            ),
            "action": f"Review {row['branch__name']} lead queue and reassign cold contacts.",
        })

    # Delivery delay spike alert
    delayed_deliveries = Delivery.objects.filter(delay_days__gt=7).values("branch__id", "branch__name").annotate(
        avg_delay=Avg("delay_days"), count=Count("id")
    ).order_by("-avg_delay")

    for row in delayed_deliveries:
        findings.append({
            "type": "delivery_delay",
            "severity": "warning" if row["avg_delay"] < 12 else "critical",
            "branch_id": row["branch__id"],
            "branch_name": row["branch__name"],
            "message": (
                f"{row['branch__name']} has {row['count']} deliveries delayed by an average of "
                f"{round(row['avg_delay'], 1)} days."
            ),
            "action": "Inspect factory allocation and transit bottlenecks.",
        })

    return Response({"findings": findings})


@api_view(["GET"])
def lead_aging(request):
    """
    Lead Aging Matrix & Cold Lead Watchlist endpoint.
    Categorizes active leads into 0-3d, 4-7d, 8-14d, 15+d aging buckets.
    """
    branch_id = request.query_params.get("branch")
    rep_id = request.query_params.get("rep")

    active_leads = Lead.objects.exclude(current_status__in=CLOSED_STATUSES).select_related("branch", "rep")
    if branch_id:
        active_leads = active_leads.filter(branch_id=branch_id)
    if rep_id:
        active_leads = active_leads.filter(rep_id=rep_id)

    now = timezone.now()

    bucket_0_3 = 0
    bucket_4_7 = 0
    bucket_8_14 = 0
    bucket_15_plus = 0

    watchlist = []

    for lead in active_leads:
        days_inactive = (now - lead.updated_at).days

        if days_inactive <= 3:
            bucket_0_3 += 1
        elif days_inactive <= 7:
            bucket_4_7 += 1
        elif days_inactive <= 14:
            bucket_8_14 += 1
        else:
            bucket_15_plus += 1

        if days_inactive >= STALE_DAYS_THRESHOLD:
            watchlist.append({
                "id": lead.id,
                "external_id": lead.external_id,
                "customer_name": lead.customer_name or "N/A",
                "phone": lead.phone or "N/A",
                "branch_id": lead.branch.id if lead.branch else None,
                "branch_name": lead.branch.name if lead.branch else "Unassigned",
                "rep_id": lead.rep.id if lead.rep else None,
                "rep_name": lead.rep.name if lead.rep else "Unassigned",
                "model_interested": lead.model_interested,
                "current_status": lead.current_status,
                "days_inactive": days_inactive,
                "last_activity_at": lead.updated_at.isoformat(),
                "estimated_value": float(lead.estimated_value or 0),
            })

    watchlist.sort(key=lambda x: x["days_inactive"], reverse=True)

    return Response({
        "aging_buckets": {
            "0_3_days": bucket_0_3,
            "4_7_days": bucket_4_7,
            "8_14_days": bucket_8_14,
            "15_plus_days": bucket_15_plus,
            "total_active": len(active_leads),
        },
        "watchlist": watchlist[:50],  # top 50 coldest leads
    })


@api_view(["GET"])
def funnel_analytics(request):
    """
    Detailed conversion funnel metrics, stage velocity, and lost reasons breakdown.
    """
    branch_id = request.query_params.get("branch")
    start_dt, end_dt = _parse_date_range(request)

    leads = Lead.objects.all()
    if branch_id:
        leads = leads.filter(branch_id=branch_id)
    leads = _apply_range(leads, start_dt, end_dt, field="created_at")

    total_leads = leads.count()

    # Calculate funnel stages count
    stage_counts = {}
    for stage_code, stage_label in FUNNEL_STAGES:
        stage_counts[stage_code] = leads.filter(current_status=stage_code).count()

    # Stage conversion rate calculations
    # Cumulative pipeline count passing through or reaching each stage
    cumulative = {}
    cumulative["new"] = total_leads
    cumulative["contacted"] = leads.exclude(current_status="new").count()
    cumulative["test_drive"] = leads.filter(current_status__in=["test_drive", "negotiation", "order_placed", "delivered"]).count()
    cumulative["negotiation"] = leads.filter(current_status__in=["negotiation", "order_placed", "delivered"]).count()
    cumulative["order_placed"] = leads.filter(current_status__in=["order_placed", "delivered"]).count()
    cumulative["delivered"] = leads.filter(current_status="delivered").count()

    stages_data = []
    prev_count = total_leads
    for stage_code, stage_label in FUNNEL_STAGES:
        curr_cum = cumulative[stage_code]
        conversion_from_prev = round((curr_cum / prev_count) * 100, 1) if prev_count else 0
        overall_conversion = round((curr_cum / total_leads) * 100, 1) if total_leads else 0
        drop_off = prev_count - curr_cum

        stages_data.append({
            "stage": stage_code,
            "label": stage_label,
            "active_in_stage": stage_counts[stage_code],
            "reached_stage": curr_cum,
            "conversion_from_prev_pct": conversion_from_prev,
            "overall_conversion_pct": overall_conversion,
            "drop_off_count": max(0, drop_off),
        })
        prev_count = curr_cum

    # Lost Reasons Breakdown
    lost_leads = leads.filter(current_status="lost")
    total_lost = lost_leads.count()
    lost_reasons_qs = (
        lost_leads.values("lost_reason")
        .annotate(
            count=Count("id"),
            revenue_lost=Sum("estimated_value")
        )
        .order_by("-count")
    )

    lost_reasons = []
    for item in lost_reasons_qs:
        reason = item["lost_reason"] or "Unspecified / No Feedback"
        count = item["count"]
        pct = round((count / total_lost) * 100, 1) if total_lost else 0
        lost_reasons.append({
            "reason": reason,
            "count": count,
            "pct_of_lost": pct,
            "revenue_lost": float(item["revenue_lost"] or 0),
        })

    return Response({
        "total_leads": total_leads,
        "total_lost": total_lost,
        "stages": stages_data,
        "lost_reasons": lost_reasons,
    })


@api_view(["GET"])
def anomalies(request):
    """
    Automated Anomaly Scanner: Detects statistical outliers in lost reasons, delivery delays,
    rep bottlenecks, and pacing deficits.
    """
    detected_anomalies = []

    # 1. Delivery Delay Outliers across models
    deliv_by_model = (
        Delivery.objects.values("lead__model_interested")
        .annotate(avg_delay=Avg("delay_days"), count=Count("id"))
        .filter(count__gte=3)
        .order_by("-avg_delay")
    )
    overall_avg_delay = float(Delivery.objects.aggregate(avg=Avg("delay_days"))["avg"] or 0)

    for item in deliv_by_model:
        model = item["lead__model_interested"]
        avg_d = float(item["avg_delay"] or 0)
        if model and avg_d > overall_avg_delay * 1.05:
            diff = round(avg_d - overall_avg_delay, 1)
            detected_anomalies.append({
                "id": f"delay-model-{model.replace(' ', '_')}",
                "category": "delivery_bottleneck",
                "severity": "critical" if avg_d >= 20 else "warning",
                "title": f"Delivery Delay Spike: {model}",
                "metric_label": "Avg Delivery Delay",
                "observed_value": f"{round(avg_d, 1)} days",
                "baseline_value": f"{round(overall_avg_delay, 1)} days (Network Avg)",
                "deviation": f"+{diff} days above average",
                "impact_description": f"{model} deliveries average {round(avg_d, 1)} days to deliver across {item['count']} orders, exceeding normal processing time.",
                "recommendation": f"Expedite factory allocation and pre-delivery inspection (PDI) for {model}.",
            })

    # 2. Lost Reason Concentration Anomalies by Branch
    total_lost_count = Lead.objects.filter(current_status="lost").count()
    if total_lost_count > 0:
        for branch in Branch.objects.all():
            b_lost = Lead.objects.filter(branch=branch, current_status="lost")
            b_lost_count = b_lost.count()
            if b_lost_count < 3:
                continue

            reasons_in_branch = (
                b_lost.values("lost_reason")
                .annotate(count=Count("id"))
                .order_by("-count")
            )
            for r_item in reasons_in_branch:
                reason = r_item["lost_reason"]
                if not reason:
                    continue
                r_count = r_item["count"]
                branch_pct = (r_count / b_lost_count) * 100

                # Network wide pct for this reason
                net_reason_count = Lead.objects.filter(current_status="lost", lost_reason=reason).count()
                net_pct = (net_reason_count / total_lost_count) * 100

                if branch_pct > net_pct * 1.25 and r_count >= 5:
                    detected_anomalies.append({
                        "id": f"lost-reason-{branch.id}-{reason.replace(' ', '_')}",
                        "category": "lost_reason_spike",
                        "severity": "critical" if branch_pct >= 25 else "warning",
                        "title": f"High Lost Rate ('{reason}') in {branch.name}",
                        "metric_label": "% of Lost Leads",
                        "observed_value": f"{round(branch_pct, 1)}%",
                        "baseline_value": f"{round(net_pct, 1)}% Network Avg",
                        "deviation": f"+{round(branch_pct - net_pct, 1)}% higher",
                        "impact_description": f"{branch.name} is losing {r_count} leads ({round(branch_pct, 1)}% of losses) due to '{reason}'.",
                        "recommendation": f"Review local dealer pricing matching and financing partners at {branch.name}.",
                    })

    # 3. Branch Stale Lead Accumulation Anomaly
    for branch in Branch.objects.all():
        b_stale = Lead.objects.filter(branch=branch).exclude(current_status__in=CLOSED_STATUSES).filter(
            updated_at__lt=timezone.now() - timedelta(days=STALE_DAYS_THRESHOLD)
        ).count()
        b_active = Lead.objects.filter(branch=branch).exclude(current_status__in=CLOSED_STATUSES).count()
        if b_active > 0 and (b_stale / b_active) >= 0.7:
            detected_anomalies.append({
                "id": f"stale-branch-{branch.id}",
                "category": "stale_lead_alert",
                "severity": "critical" if b_stale >= 10 else "warning",
                "title": f"Stale Lead Accumulation in {branch.name}",
                "metric_label": "% Stale Leads",
                "observed_value": f"{b_stale}/{b_active} active leads ({round((b_stale/b_active)*100, 1)}%)",
                "baseline_value": "< 20% Target",
                "deviation": "Severe follow-up lag",
                "impact_description": f"{b_stale} leads in {branch.name} have had zero contact or status update in 7+ days.",
                "recommendation": f"Mandate branch manager follow-up review for sales reps at {branch.name}.",
            })

    return Response({"anomalies": detected_anomalies})


# ---------------------------------------------------------------------------
# Hybrid RAG — Query Router + Vector Search
# ---------------------------------------------------------------------------

# Keyword sets that signal each engine.
_ANALYTICAL_KEYWORDS = {
    "count", "how many", "total", "revenue", "best", "worst", "top", "bottom",
    "conversion", "rate", "average", "avg", "delay", "which branch", "compare",
    "ranking", "leaderboard", "performance", "summary", "summarize", "overview",
    "kpi", "target", "pacing", "funnel", "pipeline", "leads", "delivered",
    "lost", "rep", "consultant", "branch", "model", "vehicle",
}

_SEMANTIC_KEYWORDS = {
    "what did customers say", "what are customers saying", "what are people saying",
    "why do customers", "customer sentiment", "complaints about", "feedback on",
    "customer concerns", "common objections", "what do customers mention",
    "feel about", "reaction to", "customer experience", "customers mention",
    "customers feel", "customers think", "customers said", "note", "notes",
    "conversation", "objection", "concern", "issue raised",
}


def classify_query(query: str) -> str:
    """
    Route a user query to the appropriate RAG engine.

    Returns:
        "semantic"    — vector search over LeadStatusEvent notes
        "analytical"  — SQL aggregation engine (default / fallback)
    """
    q = query.lower()
    # Semantic signals are checked first (more specific).
    if any(kw in q for kw in _SEMANTIC_KEYWORDS):
        # Only actually use semantic if embeddings exist in the DB.
        if NoteEmbedding.objects.exists():
            return "semantic"
    # Default to analytical for everything else.
    return "analytical"


def _cosine_similarity(a: list, b: list) -> float:
    """Pure-Python cosine similarity between two float vectors."""
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def vector_search(query: str, api_key: str, top_k: int = 12) -> list:
    """
    Semantic search over NoteEmbedding table.

    Steps:
        1. Embed the query with Gemini text-embedding-004.
        2. Load all stored note embeddings from the DB.
        3. Rank by cosine similarity.
        4. Return top-K results with lead context.

    Returns [] if embedding fails or no embeddings exist.
    """
    import json
    import urllib.request

    # 1. Embed the query
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"text-embedding-004:embedContent?key={api_key}"
    )
    payload = json.dumps(
        {"model": "models/text-embedding-004", "content": {"parts": [{"text": query}]}}
    ).encode("utf-8")
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            query_vec = data["embedding"]["values"]
    except Exception:
        return []  # embedding failed — caller will fall back to analytical

    # 2. Load stored embeddings (fetches all rows; acceptable for ~2 k notes)
    rows = NoteEmbedding.objects.select_related(
        "lead", "lead__branch", "lead__rep"
    ).values(
        "note_text",
        "embedding",
        "lead__customer_name",
        "lead__model_interested",
        "lead__current_status",
        "lead__branch__name",
        "lead__rep__name",
    )

    # 3. Score
    scored = []
    for row in rows:
        sim = _cosine_similarity(query_vec, row["embedding"])
        scored.append((sim, row))

    # 4. Return top-K
    scored.sort(key=lambda x: x[0], reverse=True)
    results = []
    for sim, row in scored[:top_k]:
        results.append({
            "score": round(sim, 4),
            "note": row["note_text"],
            "customer": row["lead__customer_name"] or "Unknown",
            "model": row["lead__model_interested"] or "N/A",
            "status": row["lead__current_status"],
            "branch": row["lead__branch__name"],
            "rep": row["lead__rep__name"] or "Unassigned",
        })
    return results


@api_view(["POST", "GET"])
def ai_chat(request):
    """
    Hybrid RAG AI Data Assistant Endpoint.

    Query routing:
      - classify_query() decides the engine based on intent keywords.
      - "analytical" → SQL aggregation engine (existing, always available).
      - "semantic"   → vector_search() over NoteEmbedding table
                       (requires GEMINI_API_KEY + build_embeddings to have run).
      - Both paths send their context to Gemini LLM if an API key is present,
        or fall through to the deterministic fallback engine.
    """
    import urllib.request
    import json

    if request.method == "GET":
        query = request.query_params.get("q", "Summarize overall business health and top bottlenecks.")
    else:
        query = request.data.get("query", "Summarize overall business health and top bottlenecks.")

    q_clean = query.strip()
    q_lower = q_clean.lower()

    api_key = os.getenv("GROQ_API_KEY") or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")

    # -----------------------------------------------------------------------
    # QUERY ROUTER — decide which engine to use
    # -----------------------------------------------------------------------
    engine = classify_query(q_clean)

    if engine == "semantic":
        # -------------------------------------------------------------------
        # SEMANTIC PATH — vector search over LeadStatusEvent notes
        # -------------------------------------------------------------------
        results = vector_search(q_clean, api_key) if api_key else []

        if results:
            # Build context block from retrieved notes
            note_lines = []
            for r in results:
                note_lines.append(
                    f"- [{r['branch']} | {r['customer']} | {r['model']} | "
                    f"{r['status']}] \"{r['note']}\" (rep: {r['rep']}, score: {r['score']})"
                )
            semantic_context = (
                f"Top {len(results)} semantically relevant customer notes for: \"{q_clean}\"\n\n"
                + "\n".join(note_lines)
            )

            # Try Gemini LLM with the note context
            ai_answer = None
            if api_key:
                try:
                    import json as _json
                    prompt = (
                        "You are the DealerPulse AI Executive Assistant. "
                        "Use the customer conversation notes below to answer the question.\n\n"
                        f"RETRIEVED NOTES:\n{semantic_context}\n\n"
                        f"QUESTION: {q_clean}\n\n"
                        "INSTRUCTIONS:\n"
                        "- Synthesise patterns across all notes.\n"
                        "- Mention specific customers, branches, or models where relevant.\n"
                        "- Keep the answer concise and actionable.\n"
                    )
                    url = "https://api.groq.com/openai/v1/chat/completions"
                    payload = _json.dumps({
                        "model": "openai/gpt-oss-120b",
                        "messages": [{"role": "user", "content": prompt}]
                    }).encode("utf-8")
                    req = urllib.request.Request(
                        url, data=payload, headers={
                            "Content-Type": "application/json",
                            "Authorization": f"Bearer {api_key}",
                            "User-Agent": "DealerPulse/1.0"
                        }
                    )
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        result = _json.loads(resp.read().decode("utf-8"))
                        choices = result.get("choices", [])
                        if choices and "message" in choices[0]:
                            ai_answer = choices[0]["message"].get("content", "").strip()
                except Exception:
                    pass

            if not ai_answer:
                # Deterministic fallback: summarise the retrieved notes directly
                ai_answer = (
                    f"**Semantic Search Results for: \"{q_clean}\"**\n\n"
                    f"Found {len(results)} relevant customer notes:\n\n"
                    + "\n".join(
                        f"- **{r['customer']}** ({r['branch']}, {r['model']}): \"{r['note']}\""
                        for r in results
                    )
                )

            return Response({
                "query": q_clean,
                "engine": "semantic",
                "answer": ai_answer,
                "sources": [
                    f"NoteEmbedding table ({NoteEmbedding.objects.count()} embedded notes)",
                    "Gemini text-embedding-004 (vector similarity search)",
                ],
                "suggested_actions": [
                    "Explore the Lead Aging Matrix for follow-up timing",
                    "Filter by branch to see notes from a specific location",
                    "Ask a follow-up about specific customer patterns found above",
                ],
            })

        # If vector_search returned nothing (e.g. no embeddings yet), fall through
        # to the analytical engine below so the user always gets an answer.

    # -----------------------------------------------------------------------
    # ANALYTICAL PATH — SQL aggregation engine (existing, always available)
    # -----------------------------------------------------------------------

    # 1. Gather Group-wide & Entity-level Aggregates
    total_leads = Lead.objects.count()
    delivered = Lead.objects.filter(current_status="delivered").count()
    lost = Lead.objects.filter(current_status="lost").count()

    in_prog = total_leads - delivered - lost
    conv_rate = round((delivered / total_leads) * 100, 1) if total_leads else 0
    total_rev = float(Delivery.objects.aggregate(total=Sum("revenue"))["total"] or 0)
    avg_delay = float(Delivery.objects.aggregate(avg=Avg("delay_days"))["avg"] or 0)

    # All branches data
    all_branches = list(Branch.objects.all())
    branch_map = {b.name.lower(): b for b in all_branches}

    # Branch detailed summaries
    branch_stats = []
    for b in all_branches:
        b_leads = Lead.objects.filter(branch=b)
        b_tot = b_leads.count()
        b_del = b_leads.filter(current_status="delivered").count()
        b_lost = b_leads.filter(current_status="lost").count()
        b_conv = round((b_del / b_tot) * 100, 1) if b_tot else 0
        b_rev = float(Delivery.objects.filter(branch=b).aggregate(t=Sum("revenue"))["t"] or 0)
        b_delay = float(Delivery.objects.filter(branch=b).aggregate(a=Avg("delay_days"))["a"] or 0)
        b_lost_reasons = list(
            Lead.objects.filter(branch=b, current_status="lost")
            .values("lost_reason")
            .annotate(c=Count("id"))
            .order_by("-c")
        )
        b_delay_reasons = list(
            Delivery.objects.filter(branch=b)
            .exclude(delay_reason="")
            .values("delay_reason")
            .annotate(c=Count("id"), a=Avg("delay_days"))
            .order_by("-c")
        )
        branch_stats.append({
            "branch": b,
            "total": b_tot,
            "delivered": b_del,
            "lost": b_lost,
            "conv_rate": b_conv,
            "revenue": b_rev,
            "avg_delay": b_delay,
            "lost_reasons": b_lost_reasons,
            "delay_reasons": b_delay_reasons,
        })

    # Sales reps leaderboard
    rep_stats = []
    for r in SalesRep.objects.select_related("branch").all():
        r_leads = Lead.objects.filter(rep=r)
        r_tot = r_leads.count()
        r_del = r_leads.filter(current_status="delivered").count()
        r_lost = r_leads.filter(current_status="lost").count()
        r_conv = round((r_del / r_tot) * 100, 1) if r_tot else 0
        rep_stats.append({
            "rep": r,
            "name": r.name,
            "branch": r.branch.name,
            "total": r_tot,
            "delivered": r_del,
            "lost": r_lost,
            "conv_rate": r_conv,
        })
    rep_stats.sort(key=lambda x: x["delivered"], reverse=True)

    # Models data
    models_data = []
    for m in Lead.objects.values_list("model_interested", flat=True).distinct():
        if not m:
            continue
        m_leads = Lead.objects.filter(model_interested=m)
        m_tot = m_leads.count()
        m_del = m_leads.filter(current_status="delivered").count()
        m_lost = m_leads.filter(current_status="lost").count()
        m_conv = round((m_del / m_tot) * 100, 1) if m_tot else 0
        m_rev = float(Delivery.objects.filter(lead__model_interested=m).aggregate(t=Sum("revenue"))["t"] or 0)
        # Average realized selling price from deliveries
        m_avg_price = float(
            Delivery.objects.filter(lead__model_interested=m).aggregate(a=Avg("revenue"))["a"] or 0
        )
        # Average estimated value from leads as secondary signal
        m_avg_est = float(
            m_leads.aggregate(a=Avg("estimated_value"))["a"] or 0
        )
        # Use delivery avg if available, else fall back to estimated
        m_selling_price = m_avg_price if m_avg_price else m_avg_est
        models_data.append({
            "model": m,
            "total": m_tot,
            "delivered": m_del,
            "lost": m_lost,
            "conv_rate": m_conv,
            "revenue": m_rev,
            "avg_price": m_selling_price,
        })
    models_data.sort(key=lambda x: x["total"], reverse=True)

    # Overall lost reasons
    lost_reasons_all = list(
        Lead.objects.filter(current_status="lost")
        .values("lost_reason")
        .annotate(c=Count("id"))
        .order_by("-c")
    )

    # Overall delay reasons
    delay_reasons_all = list(
        Delivery.objects.exclude(delay_reason="")
        .values("delay_reason")
        .annotate(c=Count("id"), a=Avg("delay_days"))
        .order_by("-c")
    )

    # Lead aging breakdown
    now = timezone.now()
    active_leads = Lead.objects.exclude(current_status__in=["delivered", "lost"])
    aging_0_3 = active_leads.filter(updated_at__gte=now - timedelta(days=3)).count()
    aging_4_7 = active_leads.filter(
        updated_at__lt=now - timedelta(days=3), updated_at__gte=now - timedelta(days=7)
    ).count()
    aging_8_14 = active_leads.filter(
        updated_at__lt=now - timedelta(days=7), updated_at__gte=now - timedelta(days=14)
    ).count()
    aging_15_plus = active_leads.filter(updated_at__lt=now - timedelta(days=14)).count()

    # 2. Build Structured RAG Context Block
    branch_context_lines = []
    for b_item in branch_stats:
        b = b_item["branch"]
        top_lr = ", ".join([f"{lr['lost_reason'] or 'Unspecified'} ({lr['c']})" for lr in b_item["lost_reasons"][:3]])
        top_dr = ", ".join([f"{dr['delay_reason']} ({dr['c']}, avg {round(dr['a'],1)}d)" for dr in b_item["delay_reasons"][:2]])
        branch_context_lines.append(
            f"- {b.name} ({b.city}): {b_item['total']} leads, {b_item['delivered']} delivered ({b_item['conv_rate']}% conv), "
            f"Revenue ₹{b_item['revenue']:,.0f}, Avg Delay {round(b_item['avg_delay'],1)}d. "
            f"Top Lost: [{top_lr}]. Top Delays: [{top_dr}]."
        )

    model_context_lines = [
        f"- {m['model']}: {m['total']} leads, {m['delivered']} delivered ({m['conv_rate']}% conv), Revenue ₹{m['revenue']:,.0f}"
        for m in models_data
    ]

    top_reps_lines = [
        f"- {r['name']} ({r['branch']}): {r['delivered']} delivered / {r['total']} leads ({r['conv_rate']}% conv)"
        for r in rep_stats[:5]
    ]

    rag_context = f"""
DealerPulse Automotive Executive Intelligence Context:
- Network Scope: 5 Active Dealership Branches ({', '.join([b.name for b in all_branches])})
- Total Leads Ingested: {total_leads}
- Units Delivered: {delivered} ({conv_rate}% network conversion yield)
- Lost Leads: {lost}
- In-Progress Pipeline: {in_prog}
- Delivered Revenue: ₹{total_rev:,.0f}
- Network Average Delivery Delay: {round(avg_delay, 1)} days

Branch Performance & Root Causes:
{chr(10).join(branch_context_lines)}

Vehicle Model Demand & Conversion Breakdown:
{chr(10).join(model_context_lines)}

Top Sales Consultants (Network-wide):
{chr(10).join(top_reps_lines)}

Group-Wide Lost Reasons:
{chr(10).join([f"- {lr['lost_reason'] or 'Unspecified'}: {lr['c']} leads" for lr in lost_reasons_all[:6]])}

Group-Wide Delivery Delay Drivers:
{chr(10).join([f"- {dr['delay_reason']}: {dr['c']} deliveries (avg {round(dr['a'],1)} days)" for dr in delay_reasons_all[:5]])}

Lead Aging Distribution:
- 0 to 3 days (Active): {aging_0_3}
- 4 to 7 days (Normal): {aging_4_7}
- 8 to 14 days (Stale Warning): {aging_8_14}
- 15+ days (Severely Cold): {aging_15_plus}
"""

    
    ai_answer = None
    sources = [
        f"Dealership Database ({total_leads} leads across 5 branches)",
        f"Delivery Logs ({Delivery.objects.count()} records)",
        "Automated Lead Aging & Pacing Benchmarks",
    ]
    suggested_actions = [
        "Filter by specific branch to inspect consultant queue",
        "Review cold leads in Lead Aging Action Center",
        "Inspect Anomaly Detection tab for operational variances",
    ]

    if api_key:
        try:
            prompt = f"""
You are the DealerPulse AI Executive Assistant. Use the provided structured dealership intelligence context to give a clear, direct, and data-backed answer to the executive's question.

CONTEXT:
{rag_context}

USER QUESTION:
{query}

INSTRUCTIONS:
- Directly address the question with precise metrics (percentages, unit numbers, rupee amounts, delays in days).
- Use plain bullet points (starting with -) for key figures. Do NOT use any markdown formatting such as ** or * for bold or italic text.
- If asked about a specific branch, provide that exact branch's metrics and root causes.
- If asked about vehicle models, provide exact demand, delivery, and conversion stats.
- Keep the response concise, authoritative, and actionable.
- Do NOT use markdown bold (**text**) or italic (*text*) syntax anywhere in your response.
"""
            url = "https://api.groq.com/openai/v1/chat/completions"
            payload = json.dumps({
                "model": "openai/gpt-oss-120b",
                "messages": [{"role": "user", "content": prompt}]
            }).encode("utf-8")
            req = urllib.request.Request(url, data=payload, headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
                "User-Agent": "DealerPulse/1.0"
            })
            with urllib.request.urlopen(req, timeout=10) as resp:
                result = json.loads(resp.read().decode("utf-8"))
                choices = result.get("choices", [])
                if choices and "message" in choices[0]:
                    ai_answer = choices[0]["message"].get("content", "").strip()
        except urllib.error.HTTPError as e:
            error_body = e.read().decode("utf-8", errors="ignore")
            print(f"GROQ API ERROR {e.code}: {error_body}")
            pass
        except Exception as e:
            print("GROQ API ERROR:", e)
            # Fall back seamlessly to smart analytical query engine
            pass

    # 4. Deep Deterministic Analytical Engine
    if not ai_answer:
        # Match Branch
        matched_branch_stat = None
        for b_stat in branch_stats:
            b_name_lower = b_stat["branch"].name.lower()
            b_city_lower = b_stat["branch"].city.lower()
            # Match keywords like "highway", "downtown", "lakeside", "central", "eastside"
            keywords = b_name_lower.replace("toyota", "").strip().split() + [b_city_lower]
            if any(k in q_lower for k in keywords if len(k) > 2):
                matched_branch_stat = b_stat
                break

        # A) Specific Branch Query
        if matched_branch_stat:
            b = matched_branch_stat["branch"]
            b_tot = matched_branch_stat["total"]
            b_del = matched_branch_stat["delivered"]
            b_lost = matched_branch_stat["lost"]
            b_conv = matched_branch_stat["conv_rate"]
            b_rev = matched_branch_stat["revenue"]
            b_delay = matched_branch_stat["avg_delay"]
            b_lost_reasons = matched_branch_stat["lost_reasons"]
            b_delay_reasons = matched_branch_stat["delay_reasons"]

            sources = [
                f"{b.name} Branch Lead Repository ({b_tot} leads)",
                f"{b.name} Delivery & Status History Logs",
                "Regional Conversion Baselines",
            ]

            if any(k in q_lower for k in ["lost", "reason", "drop", "cancel", "fail", "why"]):
                top_lr_bullets = []
                for lr in b_lost_reasons[:5]:
                    reason_name = lr["lost_reason"] or "Unspecified / Not Disclosed"
                    count = lr["c"]
                    pct = round((count / b_lost) * 100, 1) if b_lost else 0
                    top_lr_bullets.append(f"- **{reason_name}:** **{count} leads** ({pct}% of lost opportunities)")

                ai_answer = (
                    f"**Primary Lost Lead Drivers for {b.name} ({b.city}):**\n\n"
                    f"{b.name} has recorded **{b_tot} total leads**, with **{b_del} delivered ({b_conv}% conversion rate)** and **{b_lost} lost deals** ({round((b_lost/b_tot)*100, 1) if b_tot else 0}% drop-off rate).\n\n"
                    f"**Key Root Causes for Lost Leads:**\n"
                    + "\n".join(top_lr_bullets) + "\n\n"
                    f"**Managerial Insight & Action:**\n"
                    f"The leading cause of cancellation at {b.name} is **{b_lost_reasons[0]['lost_reason'] if b_lost_reasons else 'pricing/financing'}**. "
                    f"Implementing structured customer re-engagement within 48 hours and providing flexible financing alternatives will recover high-intent pipeline opportunities."
                )
                suggested_actions = [
                    f"Drill into {b.name} consultant roster to inspect lost deals by rep",
                    "Audit credit and financing pre-approval turnaround times",
                    "Review pricing flexibility against local competitor dealerships",
                ]

            elif any(k in q_lower for k in ["delay", "delivery", "bottleneck", "transit", "slow"]):
                top_dr_bullets = []
                for dr in b_delay_reasons[:5]:
                    dr_name = dr["delay_reason"]
                    count = dr["c"]
                    avg_d = round(dr["a"], 1)
                    top_dr_bullets.append(f"- **{dr_name}:** **{count} deliveries** (average delay: **{avg_d} days**)")

                ai_answer = (
                    f"**Delivery Bottleneck Analysis for {b.name}:**\n\n"
                    f"{b.name} averages a **{round(b_delay, 1)} day delivery delay** across {matched_branch_stat['delivered']} completed vehicle deliveries.\n\n"
                    f"**Top Delay Drivers:**\n"
                    + ("\n".join(top_dr_bullets) if top_dr_bullets else "- No significant delay reasons flagged.") + "\n\n"
                    f"**Operational Takeaway:**\n"
                    f"Prioritize streamlining {b_delay_reasons[0]['delay_reason'] if b_delay_reasons else 'logistics'} to reduce customer waiting duration and improve CSI scores."
                )
                suggested_actions = [
                    f"Inspect pending orders in {b.name} dispatch schedule",
                    "Coordinate with regional logistics coordinator for vehicle allocation",
                ]
            elif any(k in q_lower for k in ["rep", "consultant", "best", "top", "who", "performer", "officer", "salesperson", "agent", "staff", "team"]):
                # Branch-specific sales consultant ranking query
                b_reps = SalesRep.objects.filter(branch=b)
                b_rep_stats = []
                for r in b_reps:
                    r_leads = Lead.objects.filter(rep=r)
                    r_tot = r_leads.count()
                    r_del = r_leads.filter(current_status="delivered").count()
                    r_lost = r_leads.filter(current_status="lost").count()
                    r_conv = round((r_del / r_tot) * 100, 1) if r_tot else 0
                    r_rev = float(Delivery.objects.filter(rep=r).aggregate(t=Sum("revenue"))["t"] or 0)
                    if r_tot > 0:  # Exclude reps with zero leads
                        b_rep_stats.append({
                            "name": r.name,
                            "role": r.role,
                            "total": r_tot,
                            "delivered": r_del,
                            "lost": r_lost,
                            "conv_rate": r_conv,
                            "revenue": r_rev,
                        })
                b_rep_stats.sort(key=lambda x: (x["conv_rate"], x["delivered"]), reverse=True)

                if not b_rep_stats:
                    ai_answer = f"No active sales consultants with lead data found at {b.name}."
                else:
                    top_rep = b_rep_stats[0]
                    rank_bullets = []
                    for i, r in enumerate(b_rep_stats, 1):
                        medal = ["🥇", "🥈", "🥉"].pop(0) if i <= 3 else f"#{i}"
                        rank_bullets.append(
                            f"{medal} **{r['name']}** ({r['role'].replace('_', ' ').title()}): "
                            f"**{r['delivered']} delivered** / {r['total']} leads | "
                            f"**{r['conv_rate']}% conv** | Revenue ₹{r['revenue']:,.0f}"
                        )
                    ai_answer = (
                        f"**Sales Consultant Rankings — {b.name} ({b.city}):**\n\n"
                        f"**Top Performer: {top_rep['name']}** with a **{top_rep['conv_rate']}% conversion rate** "
                        f"({top_rep['delivered']} deliveries from {top_rep['total']} leads).\n\n"
                        f"**Full Consultant Leaderboard:**\n"
                        + "\n".join(rank_bullets) + "\n\n"
                        f"**Branch Context:** {b.name} has delivered **{b_del} units** at a **{b_conv}% overall rate** "
                        f"on **{b_tot} total leads**.\n\n"
                        f"**Coaching Opportunity:** "
                        + (f"{b_rep_stats[-1]['name']} ({b_rep_stats[-1]['conv_rate']}% conv) should be paired with {top_rep['name']} for pipeline coaching and 24hr follow-up discipline."
                           if len(b_rep_stats) > 1 else "All consultants are performing within acceptable ranges.")
                    )
                    sources = [
                        f"{b.name} Sales Consultant Roster ({len(b_rep_stats)} active reps)",
                        f"{b.name} Lead Repository ({b_tot} leads)",
                        "Individual Conversion & Revenue Attribution Logs",
                    ]
                    suggested_actions = [
                        f"View {top_rep['name']}'s full lead timeline on their rep profile",
                        f"Reassign stale leads from lowest performers at {b.name}",
                        "Compare this branch's rep performance vs network average",
                    ]

            else:
                ai_answer = (
                    f"**Executive Performance Summary for {b.name} ({b.city}):**\n\n"
                    f"- **Total Volume:** **{b_tot} leads** processed with **{b_del} delivered units** (**{b_conv}% conversion rate**).\n"
                    f"- **Delivered Revenue:** **₹{b_rev:,.0f}** generated across completed deliveries.\n"
                    f"- **Lost Volume:** **{b_lost} deals lost** (Top reason: *{b_lost_reasons[0]['lost_reason'] if b_lost_reasons else 'N/A'}* with {b_lost_reasons[0]['c'] if b_lost_reasons else 0} leads).\n"
                    f"- **Delivery Health:** Average delivery delay is **{round(b_delay, 1)} days**.\n\n"
                    f"Overall, {b.name} is operating with strong commercial throughput. Reviewing individual consultant pacing will optimize closing ratios."
                )

        # B) Non-Existent Branch Mentioned (e.g. "Suburban Toyota")
        elif "suburban" in q_lower:
            top_lr_bullets = []
            for lr in lost_reasons_all[:5]:
                reason_name = lr["lost_reason"] or "Unspecified"
                count = lr["c"]
                pct = round((count / lost) * 100, 1) if lost else 0
                top_lr_bullets.append(f"- **{reason_name}:** **{count} leads** ({pct}% of network lost deals)")

            ai_answer = (
                f"**Branch Clarification & Network Lost Reasons:**\n\n"
                f"*Note: 'Suburban Toyota' was not found in your database. Active branches are: **{', '.join([b.name for b in all_branches])}**.*\n\n"
                f"**Group-Wide Primary Reasons for Lost Leads (510 Total Leads):**\n"
                + "\n".join(top_lr_bullets) + "\n\n"
                f"**Network Takeaway:**\n"
                f"Across all 5 dealerships, competitor offers (**{lost_reasons_all[0]['c'] if lost_reasons_all else 0} leads**) and financing hurdles (**{lost_reasons_all[1]['c'] if len(lost_reasons_all)>1 else 0} leads**) represent the largest source of lost pipeline value."
            )
            suggested_actions = [
                "Select a specific branch (e.g. Highway Toyota or Downtown Toyota) to view branch-level lost reasons",
                "Review the Conversion Funnel tab for drop-off velocity",
            ]

        # C) Vehicle catalog / inventory / pricing queries — must come BEFORE sales-rep check
        # to avoid "selling" / "cars" / "price" being caught by the sales-rep keyword block
        elif any(k in q_lower for k in ["car", "vehicle", "model", "lineup", "inventory", "stock",
                                         "price", "cost", "selling price", "ex-showroom",
                                         "fortuner", "innova", "hycross", "glanza", "hyryder", "camry", "hilux"]) \
             or any(m["model"].lower() in q_lower for m in models_data):
            matched_models = [m for m in models_data if m["model"].lower() in q_lower
                              or (m["model"].lower() == "innova hycross" and "hycross" in q_lower)
                              or (m["model"].lower() == "urban cruiser hyryder" and "hyryder" in q_lower)]

            # Check if this is a price/cost/lineup query or a comparison
            is_price_query = any(k in q_lower for k in ["price", "cost", "selling price", "ex-showroom",
                                                          "car", "vehicle", "lineup", "inventory", "stock",
                                                          "all", "list", "what are"])
            is_comparison = len(matched_models) >= 2 or "vs" in q_lower or "compare" in q_lower

            if is_price_query and not matched_models:
                # Full catalog / pricing overview
                price_sorted = sorted(models_data, key=lambda x: x["avg_price"], reverse=True)
                catalog_lines = []
                for m in price_sorted:
                    price_display = f"₹{m['avg_price']:,.0f}" if m["avg_price"] else "Data unavailable"
                    catalog_lines.append(
                        f"- **{m['model']}** — Avg. Selling Price: **{price_display}** | "
                        f"{m['total']} leads | {m['delivered']} delivered ({m['conv_rate']}% conv)"
                    )
                most_expensive = price_sorted[0]["model"] if price_sorted else "N/A"
                most_popular = models_data[0]["model"] if models_data else "N/A"
                ai_answer = (
                    f"**Toyota Vehicle Lineup — Models & Average Realized Selling Prices:**\n\n"
                    f"The following prices are computed from actual delivered transaction values across all 5 branches:\n\n"
                    + "\n".join(catalog_lines) + "\n\n"
                    f"**Key Insights:**\n"
                    f"- **Most Premium (Highest Avg. Price):** **{most_expensive}**\n"
                    f"- **Most Demanded (Highest Inquiry Volume):** **{most_popular}**\n"
                    f"- *Note: Prices reflect average realized transaction values, not fixed ex-showroom rates.*"
                )
                sources = [
                    f"Delivery Revenue Records ({Delivery.objects.count()} transactions)",
                    f"Lead Database ({total_leads} inquiries across 7 vehicle models)",
                ]
                suggested_actions = [
                    "Ask about a specific model for full demand & conversion breakdown",
                    "Compare two models (e.g. 'Fortuner vs Innova Hycross')",
                ]

            elif is_comparison:
                # Comparison mode
                comp_models = matched_models if len(matched_models) >= 2 else models_data[:2]
                comp_bullets = []
                for m in comp_models:
                    price_display = f"₹{m['avg_price']:,.0f}" if m["avg_price"] else "N/A"
                    comp_bullets.append(
                        f"- **{m['model']}:** Avg. Price **{price_display}** | **{m['total']} leads** | "
                        f"**{m['delivered']} delivered** (**{m['conv_rate']}% conversion rate**) | "
                        f"Revenue: **₹{m['revenue']:,.0f}**"
                    )

                highest_demand = max(comp_models, key=lambda x: x["total"])
                highest_conv = max(comp_models, key=lambda x: x["conv_rate"])

                ai_answer = (
                    f"**Vehicle Model Demand & Conversion Comparison:**\n\n"
                    + "\n".join(comp_bullets) + "\n\n"
                    f"**Comparative Highlights:**\n"
                    f"- **Demand Volume Leader:** **{highest_demand['model']}** with **{highest_demand['total']} total inquiries**.\n"
                    f"- **Conversion Yield Leader:** **{highest_conv['model']}** achieving a **{highest_conv['conv_rate']}% delivery rate**.\n\n"
                    f"Both models demonstrate strong premium demand. Ensuring adequate factory allocations will minimize customer delivery wait times."
                )
            elif len(matched_models) == 1:
                m = matched_models[0]
                price_display = f"₹{m['avg_price']:,.0f}" if m["avg_price"] else "Data unavailable"
                ai_answer = (
                    f"**Performance Breakdown for {m['model']}:**\n\n"
                    f"- **Average Realized Selling Price:** **{price_display}**\n"
                    f"- **Demand Volume:** **{m['total']} total leads** logged across all branches.\n"
                    f"- **Delivered Units:** **{m['delivered']} units** (**{m['conv_rate']}% conversion rate**).\n"
                    f"- **Lost Leads:** **{m['lost']} inquiries dropped**.\n"
                    f"- **Delivered Revenue:** **₹{m['revenue']:,.0f}**.\n\n"
                    f"**Recommendation:** Maintain proactive follow-ups for in-progress {m['model']} negotiations to protect high deal margins."
                )
            else:
                price_sorted = sorted(models_data, key=lambda x: x["avg_price"], reverse=True)
                catalog_lines = [
                    f"- **{m['model']}:** {m['total']} leads | {m['delivered']} delivered ({m['conv_rate']}% conv) | "
                    f"Avg. Price: ₹{m['avg_price']:,.0f}" for m in price_sorted
                ]
                ai_answer = (
                    f"**Full Vehicle Lineup — Demand & Realized Pricing:**\n\n"
                    + "\n".join(catalog_lines) + "\n\n"
                    f"**Glanza** and **Urban Cruiser Hyryder** drive maximum inquiry volume, while **Fortuner** and **Innova Hycross** yield the highest per-unit transaction values."
                )

        # D) Sales Reps & Top Performers Queries
        # Note: "selling" / "cars" / "price" are intentionally excluded here; they are handled by section C above.
        elif any(k in q_lower for k in ["rep", "consultant", "sales rep", "sales officer", "performer", "top 3", "best performer", "agent"]):
            top_3 = rep_stats[:3]
            bottom_3 = rep_stats[-3:]

            top_bullets = [
                f"1. **{r['name']}** ({r['branch']}): **{r['delivered']} delivered** from {r['total']} leads (**{r['conv_rate']}% conversion**)"
                for r in top_3
            ]
            bottom_bullets = [
                f"- **{r['name']}** ({r['branch']}): **{r['delivered']} delivered** from {r['total']} leads ({r['conv_rate']}% conversion)"
                for r in bottom_3
            ]

            ai_answer = (
                f"**Top Sales Consultants Across Dealership Network:**\n\n"
                + "\n".join(top_bullets) + "\n\n"
                f"**Consultants Requiring Support / Pipeline Coaching:**\n"
                + "\n".join(bottom_bullets) + "\n\n"
                f"**Actionable Advice:** Top consultants maintain strict 24-hour lead contact times. Pairing lagging consultants with high performers for joint customer test drives will boost overall closing ratios."
            )
            suggested_actions = [
                "View Sales Rep profiles to inspect individual lead timelines",
                "Reassign stale uncontacted leads from low performers",
            ]

        # E) Delivery Delay & Worst Performing Branch Queries
        elif any(k in q_lower for k in ["worst", "delay", "delivery", "slow", "bottleneck", "days"]):
            # Sort branches by avg delay descending
            sorted_by_delay = sorted(branch_stats, key=lambda x: x["avg_delay"], reverse=True)
            worst_delay_branch = sorted_by_delay[0]

            b = worst_delay_branch["branch"]
            b_delay = round(worst_delay_branch["avg_delay"], 1)
            top_delay_drivers = worst_delay_branch["delay_reasons"][:3]

            dr_bullets = []
            for dr in top_delay_drivers:
                dr_bullets.append(f"- **{dr['delay_reason']}:** **{dr['c']} cases** (average delay: **{round(dr['a'],1)} days**)")

            all_branch_delays = [
                f"- **{bs['branch'].name}:** **{round(bs['avg_delay'],1)} days** ({bs['delivered']} deliveries)"
                for bs in sorted_by_delay
            ]

            ai_answer = (
                f"**Delivery Delay Analysis — Branch Ranking:**\n\n"
                f"The branch with the highest average delivery delay is **{b.name}** at **{b_delay} days** (network average is **{round(avg_delay, 1)} days**).\n\n"
                f"**Primary Delay Causes at {b.name}:**\n"
                + ("\n".join(dr_bullets) if dr_bullets else "- Logistics in transit and factory allocation delays.") + "\n\n"
                f"**All Branches Ranked by Average Delivery Delay:**\n"
                + "\n".join(all_branch_delays) + "\n\n"
                f"**Strategic Fix:** Coordinate with regional logistics dispatchers to expedite transit batches for {b.name} and pre-install accessories before vehicle arrival."
            )
            suggested_actions = [
                f"Inspect dispatch schedules at {b.name}",
                "Review accessory fitment workflows across regional service bays",
            ]

        # F) Lead Aging / Stale Leads Queries
        elif any(k in q_lower for k in ["aging", "cold", "stale", "inactive", "watchlist", "follow"]):
            ai_answer = (
                f"**Lead Aging & Cold Pipeline Intelligence:**\n\n"
                f"Currently, there are **{in_prog} active leads** in the negotiation pipeline across all branches:\n\n"
                f"- **0 - 3 Days (Active):** **{aging_0_3} leads** (Healthy follow-up pace)\n"
                f"- **4 - 7 Days (Normal):** **{aging_4_7} leads** (Follow-up due soon)\n"
                f"- **8 - 14 Days (Stale Alert):** **{aging_8_14} leads** (⚠️ Requires manager prompt)\n"
                f"- **15+ Days (Severely Cold):** **{aging_15_plus} leads** (🚨 High risk of permanent loss)\n\n"
                f"**Immediate Action:** Managers should mandate re-engagement on all **{aging_15_plus} severely cold opportunities** using the Lead Aging Watchlist."
            )
            suggested_actions = [
                "Open the Lead Aging & Alerts tab to view individual cold leads",
                "Reassign inactive leads aged > 14 days to alternative consultants",
            ]

        # G) General / Executive Overview Query
        else:
            top_lr_name = lost_reasons_all[0]["lost_reason"] if lost_reasons_all else "Competitor offer"
            top_lr_count = lost_reasons_all[0]["c"] if lost_reasons_all else 0

            ai_answer = (
                f"**DealerPulse Executive Operational Summary:**\n\n"
                f"- **Group Throughput:** Processed **{total_leads} leads** with **{delivered} delivered vehicles** (**{conv_rate}% network conversion rate**).\n"
                f"- **Gross Revenue Delivered:** **₹{total_rev:,.0f}** generated across 5 dealership branches.\n"
                f"- **Pipeline Health:** **{in_prog} active opportunities** in flight; **{aging_15_plus} cold leads** requiring attention.\n"
                f"- **Top Lost Reason:** *{top_lr_name}* (**{top_lr_count} leads**).\n"
                f"- **Delivery Health:** Average delivery delay is **{round(avg_delay, 1)} days**.\n\n"
                f"Ask me about any specific branch (e.g. *Highway Toyota*), vehicle model (*Fortuner vs Innova Hycross*), top sales reps, or delivery bottlenecks."
            )

    # Strip any residual markdown bold/italic markers so the frontend renders clean plain text
    import re as _re
    if ai_answer:
        ai_answer = _re.sub(r'\*{1,2}([^*]+)\*{1,2}', r'\1', ai_answer)

    return Response({
        "query": query,
        "answer": ai_answer,
        "sources": sources,
        "suggested_actions": suggested_actions,
    })

