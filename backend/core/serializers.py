from rest_framework import serializers
from .models import Branch, SalesRep, Lead, LeadStatusEvent, Target, Delivery


class BranchSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        fields = ["id", "external_id", "name", "city"]


class SalesRepSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = SalesRep
        fields = ["id", "external_id", "name", "role", "branch", "branch_name", "joined_date"]


class LeadStatusEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeadStatusEvent
        fields = ["status", "timestamp", "note"]


class LeadSerializer(serializers.ModelSerializer):
    status_history = LeadStatusEventSerializer(many=True, read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    rep_name = serializers.CharField(source="rep.name", read_only=True, default=None)

    class Meta:
        model = Lead
        fields = [
            "id", "external_id", "customer_name", "phone", "branch", "branch_name", "rep", "rep_name",
            "source", "model_interested", "current_status", "created_at",
            "updated_at", "expected_close_date", "lost_reason", "estimated_value", "status_history",
        ]


class TargetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Target
        fields = ["id", "branch", "month", "unit_target", "revenue_target"]


class DeliverySerializer(serializers.ModelSerializer):
    class Meta:
        model = Delivery
        fields = [
            "id", "lead", "branch", "rep", "order_date", "delivered_date",
            "promised_date", "delay_days", "delay_reason", "revenue",
        ]
