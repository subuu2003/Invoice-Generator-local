# api/admin.py
from django.contrib import admin
from django.contrib.admin.sites import AlreadyRegistered
from .models import (
    Profile, Customer, Invoice, InvoiceItem,
    CustomerHistory, InvoiceHistory, Payment, Attachment, AuditLog, TaxGroup
)

# Helper to safely register admin classes (unregister existing if necessary)
def safe_register(model, admin_class):
    try:
        # If already registered, unregister first to avoid AlreadyRegistered
        try:
            admin.site.unregister(model)
        except Exception:
            pass
        admin.site.register(model, admin_class)
    except AlreadyRegistered:
        pass


# ---------------- ADMIN MODELS ----------------

class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "fullName", "company", "email")
    search_fields = ("user__username", "fullName", "company", "email")


class CustomerAdmin(admin.ModelAdmin):
    list_display = ("personName", "companyName", "user", "email", "phone", "created_at")
    search_fields = ("personName", "companyName", "email", "phone")
    list_filter = ("country", "state")


class InvoiceItemInline(admin.TabularInline):
    model = InvoiceItem
    extra = 0


class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("invoice_number", "user", "customer", "total_amount", "paid", "date_created", "due_date")
    search_fields = ("invoice_number", "customer__personName", "customer__companyName")
    list_filter = ("paid",)
    inlines = [InvoiceItemInline]


class PaymentAdmin(admin.ModelAdmin):
    list_display = ("invoice", "user", "amount", "method", "payment_date")
    search_fields = ("invoice__invoice_number", "reference")


class AttachmentAdmin(admin.ModelAdmin):
    list_display = ("filename", "user", "customer", "invoice", "size", "created_at")
    search_fields = ("filename",)


class CustomerHistoryAdmin(admin.ModelAdmin):
    list_display = ("customer", "user", "action_type", "created_at")
    readonly_fields = ("payload",)


class InvoiceHistoryAdmin(admin.ModelAdmin):
    list_display = ("invoice", "user", "action_type", "created_at")
    readonly_fields = ("payload",)


class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("event", "user", "ip_address", "created_at")
    readonly_fields = ("detail",)


# ---------------- NEW TAX GROUP ADMIN ----------------

class TaxGroupAdmin(admin.ModelAdmin):
    list_display = ("name", "rate", "mode", "user", "created_at")
    search_fields = ("name",)


# ---------------- REGISTER ----------------

safe_register(Profile, ProfileAdmin)
safe_register(Customer, CustomerAdmin)
safe_register(Invoice, InvoiceAdmin)
safe_register(Payment, PaymentAdmin)
safe_register(Attachment, AttachmentAdmin)
safe_register(CustomerHistory, CustomerHistoryAdmin)
safe_register(InvoiceHistory, InvoiceHistoryAdmin)
safe_register(AuditLog, AuditLogAdmin)
safe_register(TaxGroup, TaxGroupAdmin)
