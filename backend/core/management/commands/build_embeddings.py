"""
build_embeddings — Hybrid RAG infrastructure command.

Embeds every LeadStatusEvent note using Gemini text-embedding-004 and
stores the resulting vector in NoteEmbedding.  Safe to re-run; already-
embedded events are skipped automatically.

Usage:
    python manage.py build_embeddings              # embed all pending notes
    python manage.py build_embeddings --batch 50   # override batch size
    python manage.py build_embeddings --force      # re-embed everything

Requires:
    GEMINI_API_KEY or GOOGLE_API_KEY environment variable.
    If absent the command exits cleanly (no-op) — the system will fall back
    to the analytical SQL engine for all queries.
"""

import json
import os
import time
import urllib.error
import urllib.request

from django.core.management.base import BaseCommand

from core.models import LeadStatusEvent, NoteEmbedding


def _embed_batch(texts, api_key):
    """
    Call Gemini batchEmbedContents and return one embedding per text.
    Returns None on any network / API error (caller will retry or skip).
    """
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"text-embedding-004:batchEmbedContents?key={api_key}"
    )
    requests_payload = [
        {"model": "models/text-embedding-004", "content": {"parts": [{"text": t}]}}
        for t in texts
    ]
    payload = json.dumps({"requests": requests_payload}).encode("utf-8")
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return [item["values"] for item in data.get("embeddings", [])]
    except (urllib.error.URLError, KeyError, json.JSONDecodeError):
        return None


class Command(BaseCommand):
    help = (
        "Embed all LeadStatusEvent notes with Gemini text-embedding-004 "
        "and store them in the NoteEmbedding table (Hybrid RAG infra)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--batch",
            type=int,
            default=100,
            help="Number of notes to embed per API call (default: 100).",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Re-embed notes that already have embeddings.",
        )

    def handle(self, *args, **options):
        api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if not api_key:
            self.stdout.write(
                self.style.WARNING(
                    "No GEMINI_API_KEY found — skipping embedding build.\n"
                    "Set GEMINI_API_KEY to activate the Vector RAG engine.\n"
                    "All queries will continue to use the Analytical SQL engine."
                )
            )
            return

        batch_size = options["batch"]
        force = options["force"]

        # Determine which events still need embedding
        if force:
            events = LeadStatusEvent.objects.filter(note__gt="").select_related("lead")
            NoteEmbedding.objects.all().delete()
            self.stdout.write("--force: deleted existing embeddings.")
        else:
            already_embedded = set(
                NoteEmbedding.objects.values_list("event_id", flat=True)
            )
            events = (
                LeadStatusEvent.objects.filter(note__gt="")
                .exclude(id__in=already_embedded)
                .select_related("lead")
            )

        total = events.count()
        if total == 0:
            self.stdout.write(self.style.SUCCESS("All notes already embedded. Nothing to do."))
            return

        self.stdout.write(f"Embedding {total} notes in batches of {batch_size}...")

        events_list = list(events)
        embedded = 0
        failed = 0
        batch_num = 0

        for start in range(0, len(events_list), batch_size):
            batch = events_list[start: start + batch_size]
            texts = [e.note for e in batch]
            batch_num += 1

            vectors = _embed_batch(texts, api_key)
            if vectors is None:
                self.stderr.write(
                    f"  Batch {batch_num}: API error — skipping {len(batch)} notes."
                )
                failed += len(batch)
                time.sleep(1)
                continue

            to_create = []
            for event, vec in zip(batch, vectors):
                to_create.append(
                    NoteEmbedding(
                        event=event,
                        lead=event.lead,
                        note_text=event.note,
                        embedding=vec,
                    )
                )

            NoteEmbedding.objects.bulk_create(to_create, ignore_conflicts=True)
            embedded += len(to_create)
            self.stdout.write(
                f"  Batch {batch_num}: embedded {len(to_create)} notes "
                f"(total {embedded}/{total})"
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"\nDone. Embedded {embedded} notes across {batch_num} batches."
                + (f" {failed} notes failed and were skipped." if failed else "")
            )
        )
