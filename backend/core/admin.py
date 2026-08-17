from django.contrib import admin
from .models import Branch, SalesRep, Lead, LeadStatusEvent, Target, Delivery

admin.site.register(Branch)
admin.site.register(SalesRep)
admin.site.register(Lead)
admin.site.register(LeadStatusEvent)
admin.site.register(Target)
admin.site.register(Delivery)
