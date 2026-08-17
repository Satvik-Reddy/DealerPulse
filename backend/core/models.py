from django.db import models


class Branch(models.Model):
    external_id = models.CharField(max_length=64, unique=True)
    name = models.CharField(max_length=120)
    city = models.CharField(max_length=120)

    def __str__(self):
        return f"{self.name} ({self.city})"


class SalesRep(models.Model):
    ROLE_CHOICES = [
        ("branch_manager", "Branch Manager"),
        ("sales_officer", "Sales Officer"),
    ]
    external_id = models.CharField(max_length=64, unique=True)
    name = models.CharField(max_length=120)
    role = models.CharField(max_length=32, choices=ROLE_CHOICES)
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, related_name="reps")
    joined_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"{self.name} ({self.branch.name})"


class Lead(models.Model):
    STATUS_CHOICES = [
        ("new", "New"),
        ("contacted", "Contacted"),
        ("test_drive", "Test Drive"),
        ("negotiation", "Negotiation"),
        ("order", "Order"),
        ("order_placed", "Order Placed"),
        ("delivered", "Delivered"),
        ("lost", "Lost"),
    ]
    external_id = models.CharField(max_length=64, unique=True)
    customer_name = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=32, blank=True)
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, related_name="leads")
    rep = models.ForeignKey(
        SalesRep, on_delete=models.SET_NULL, null=True, blank=True, related_name="leads"
    )
    source = models.CharField(max_length=64, blank=True)
    model_interested = models.CharField(max_length=120, blank=True)
    current_status = models.CharField(max_length=32, choices=STATUS_CHOICES, default="new")
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()
    expected_close_date = models.DateField(null=True, blank=True)
    lost_reason = models.CharField(max_length=255, blank=True)
    estimated_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["branch", "current_status"]),
            models.Index(fields=["rep", "current_status"]),
            models.Index(fields=["created_at"]),
            models.Index(fields=["updated_at"]),
        ]

    def __str__(self):
        return f"Lead {self.external_id} [{self.customer_name or 'N/A'}] - {self.current_status}"


class LeadStatusEvent(models.Model):
    """One row per entry in a lead's status_history array."""
    lead = models.ForeignKey(Lead, on_delete=models.CASCADE, related_name="status_history")
    status = models.CharField(max_length=32, choices=Lead.STATUS_CHOICES)
    timestamp = models.DateTimeField()
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["timestamp"]
        indexes = [models.Index(fields=["lead", "timestamp"])]

    def __str__(self):
        return f"{self.lead.external_id} -> {self.status} @ {self.timestamp}"


class Target(models.Model):
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, related_name="targets")
    month = models.DateField(help_text="First day of the target month, e.g. 2025-06-01")
    unit_target = models.PositiveIntegerField()
    revenue_target = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        unique_together = ("branch", "month")
        ordering = ["month"]

    def __str__(self):
        return f"{self.branch.name} target {self.month:%Y-%m}"


class Delivery(models.Model):
    lead = models.OneToOneField(Lead, on_delete=models.CASCADE, related_name="delivery")
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, related_name="deliveries")
    rep = models.ForeignKey(SalesRep, on_delete=models.SET_NULL, null=True, related_name="deliveries")
    order_date = models.DateField(null=True, blank=True)
    delivered_date = models.DateField(null=True, blank=True)
    promised_date = models.DateField(null=True, blank=True)
    delay_days = models.IntegerField(default=0)
    delay_reason = models.CharField(max_length=255, blank=True)
    revenue = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    def __str__(self):
        return f"Delivery for {self.lead.external_id}"


class NoteEmbedding(models.Model):
    """
    Stores a Gemini text-embedding-004 vector for a single LeadStatusEvent note.

    Populated by: python manage.py build_embeddings
    Used by:      vector_search() in views.py (Hybrid RAG engine)

    When no GEMINI_API_KEY is present this table stays empty and the system
    transparently falls back to the analytical SQL engine for all queries.
    """
    event = models.OneToOneField(
        LeadStatusEvent, on_delete=models.CASCADE, related_name="embedding"
    )
    lead = models.ForeignKey(
        Lead, on_delete=models.CASCADE, related_name="note_embeddings"
    )
    note_text = models.TextField()   # denormalised for fast context retrieval
    embedding = models.JSONField()   # list[float] — 768-dim from text-embedding-004
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["lead"])]

    def __str__(self):
        return f"Embedding for event {self.event_id} (lead {self.lead.external_id})"
