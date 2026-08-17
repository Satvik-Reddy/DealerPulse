from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("branches", views.BranchViewSet, basename="branch")
router.register("reps", views.SalesRepViewSet, basename="rep")
router.register("leads", views.LeadViewSet, basename="lead")
router.register("targets", views.TargetViewSet, basename="target")
router.register("deliveries", views.DeliveryViewSet, basename="delivery")

urlpatterns = [
    path("overview/", views.overview, name="overview"),
    path("insights/", views.insights, name="insights"),
    path("lead-aging/", views.lead_aging, name="lead-aging"),
    path("funnel-analytics/", views.funnel_analytics, name="funnel-analytics"),
    path("anomalies/", views.anomalies, name="anomalies"),
    path("ai-chat/", views.ai_chat, name="ai-chat"),
    path("branches/<int:pk>/detail/", views.branch_detail, name="branch-detail"),
    path("reps/<int:pk>/detail/", views.rep_detail, name="rep-detail"),
    path("", include(router.urls)),
]
