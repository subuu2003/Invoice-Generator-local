# api/models.py
from decimal import Decimal

from django.db import models
from django.contrib.auth.models import User
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.utils import timezone
from django.db.models import Sum


# -------------------------
# Profile
# -------------------------
class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)

    # Personal
    title = models.CharField(max_length=20, blank=True)  # Mr/Ms/Dr etc.
    fullName = models.CharField(max_length=255, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=50, blank=True)

    # Business
    company = models.CharField(max_length=255, blank=True)  # businessName
    businessEmail = models.EmailField(blank=True)
    businessPhone = models.CharField(max_length=50, blank=True)
    website = models.CharField(max_length=255, blank=True)

    # Address
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=100, blank=True)
    countryCode = models.CharField(max_length=10, blank=True)
    state = models.CharField(max_length=100, blank=True)
    stateCode = models.CharField(max_length=10, blank=True)

    # GST & misc
    gstin = models.CharField(max_length=100, blank=True)
    dialCode = models.CharField(max_length=10, blank=True)

    # Branding logo
    logo = models.ImageField(upload_to="logos/", blank=True, null=True)

    # 🔹 saved custom tax slabs for this user (used by UI)
    tax_groups = models.JSONField(default=list, blank=True)

    def __str__(self):
        return self.user.username


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.create(user=instance)


@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    try:
        instance.profile.save()
    except Profile.DoesNotExist:
        Profile.objects.create(user=instance)


# -------------------------
# Core models
# -------------------------
class Customer(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)

    personName = models.CharField("Person name", max_length=255, default="Unknown")
    companyName = models.CharField(
        "Company name", max_length=255, blank=True, null=True
    )
    email = models.EmailField(blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    address = models.TextField(blank=True, null=True)

    gstin = models.CharField(max_length=100, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    countryCode = models.CharField(max_length=10, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    stateCode = models.CharField(max_length=10, blank=True, null=True)

    # place of supply used by invoice UI
    placeOfSupply = models.CharField(max_length=255, blank=True, null=True)

    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"{self.personName} ({self.companyName or '—'})"


class Invoice(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE)

    invoice_number = models.CharField(max_length=100)

    # IMPORTANT: frontend controls dates
    date_created = models.DateField(default=timezone.now)
    due_date = models.DateField()

    # ---------- SUMMARY AMOUNTS ----------
    # sum of all line items before tax/discount/shipping
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # absolute discount applied
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # shipping / handling
    shipping_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # aggregated tax amounts (optional but useful for reporting)
    cgst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    sgst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    igst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    utgst_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # total amount of invoice (items subtotal incl. taxes/charges)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    # legacy boolean – kept for compatibility, auto-managed from payments
    paid = models.BooleanField(default=False)

    # aggregated payment fields
    paid_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    outstanding_amount = models.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )

    # optional link to a TaxGroup row (for reporting)
    tax_group = models.ForeignKey(
        "TaxGroup",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invoices",
    )

    # notes + terms shown on invoice
    notes = models.TextField(blank=True)
    terms = models.TextField(blank=True)

    class Meta:
        ordering = ["-date_created"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "invoice_number"],
                name="unique_invoice_number_per_user",
            )
        ]

    def __str__(self):
        return f"Invoice {self.invoice_number} for {self.customer.personName}"

    @property
    def status(self):
        """
        Convenience status for frontend:
        - 'paid'      → paid_amount >= total_amount (and total_amount > 0)
        - 'partial'   → 0 < paid_amount < total_amount
        - 'pending'   → paid_amount == 0 and total_amount > 0
        - 'overdue'   → due_date < today and outstanding_amount > 0
        """
        try:
            total = float(self.total_amount or 0)
            paid = float(self.paid_amount or 0)
            outstanding = float(self.outstanding_amount or 0)
        except Exception:
            return "pending"

        today = timezone.localdate()
        # Overdue check has priority (if due_date exists)
        if getattr(self, "due_date", None) and self.due_date < today and outstanding > 0:
            return "overdue"

        if total <= 0:
            # no amount due — preserved as pending
            return "pending"
        if paid >= total:
            return "paid"
        if paid > 0:
            return "partial"
        return "pending"


class InvoiceItem(models.Model):
    invoice = models.ForeignKey(Invoice, related_name="items", on_delete=models.CASCADE)
    name = models.CharField(max_length=255, blank=True)
    description = models.CharField(max_length=255)
    quantity = models.PositiveIntegerField(default=1)
    price = models.DecimalField(max_digits=12, decimal_places=2)

    # GST-related fields so edit mode can restore exact tax
    hsn = models.CharField(max_length=100, blank=True)
    gst_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    cgst_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    sgst_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    igst_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    utgst_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    def __str__(self):
        return self.description


# -------------------------
# History / Audit / Payments / Attachments
# -------------------------
class CustomerHistory(models.Model):
    # Change from CASCADE to SET_NULL and allow null/blank
    customer = models.ForeignKey(
        Customer, 
        on_delete=models.SET_NULL,  # Changed from CASCADE
        null=True,                   # Add this
        blank=True,                  # Add this
        related_name="histories"
    )
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    action_type = models.CharField(max_length=100)
    payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["customer"]),
            models.Index(fields=["user"]),
            models.Index(fields=["action_type"]),
        ]

class InvoiceHistory(models.Model):
    # previously: invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE)
    invoice = models.ForeignKey(
    "Invoice",
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name="history",
)

    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    action_type = models.CharField(max_length=120)
    payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

class Payment(models.Model):
    invoice = models.ForeignKey(
        Invoice, on_delete=models.CASCADE, related_name="payments"
    )
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    method = models.CharField(max_length=50, blank=True, null=True)
    reference = models.CharField(max_length=200, blank=True, null=True)
    payment_date = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-payment_date"]
        indexes = [
            models.Index(fields=["invoice"]),
            models.Index(fields=["payment_date"]),
        ]


def _recompute_invoice_payment_state(invoice: Invoice):
    """
    Recalculate paid_amount, outstanding_amount and boolean paid
    whenever a Payment is added/updated/deleted or invoice totals change.
    This is the single source of truth for payment aggregates.
    """
    # Aggregate payments on DB side
    agg = invoice.payments.aggregate(total=Sum("amount"))
    paid_total = agg.get("total") or Decimal("0.00")

    total = invoice.total_amount or Decimal("0.00")

    # compute outstanding
    outstanding = total - paid_total
    if outstanding < Decimal("0.00"):
        # do not store negative outstanding
        outstanding = Decimal("0.00")

    # compute paid flag
    paid_flag = False
    if total > Decimal("0.00") and paid_total >= total:
        paid_flag = True
    elif total <= Decimal("0.00"):
        # zero total treats as not payable (kept false)
        paid_flag = False

    # Only update DB if values actually changed (minimize writes & avoid recursion)
    changed_fields = []
    if invoice.paid_amount != paid_total:
        invoice.paid_amount = paid_total
        changed_fields.append("paid_amount")
    if invoice.outstanding_amount != outstanding:
        invoice.outstanding_amount = outstanding
        changed_fields.append("outstanding_amount")
    if invoice.paid != paid_flag:
        invoice.paid = paid_flag
        changed_fields.append("paid")

    if changed_fields:
        invoice.save(update_fields=changed_fields)


@receiver(post_save, sender=Payment)
def payment_saved(sender, instance, **kwargs):
    try:
        _recompute_invoice_payment_state(instance.invoice)
    except Exception:
        # avoid interrupting payment save path — log in real app
        pass


@receiver(post_delete, sender=Payment)
def payment_deleted(sender, instance, **kwargs):
    try:
        _recompute_invoice_payment_state(instance.invoice)
    except Exception:
        pass


class Attachment(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    customer = models.ForeignKey(
        Customer,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )
    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="attachments",
    )
    filename = models.CharField(max_length=255, blank=True)
    file = models.FileField(upload_to="attachments/%Y/%m/%d/", blank=True, null=True)
    mime_type = models.CharField(max_length=100, blank=True, null=True)
    size = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        indexes = [
            models.Index(fields=["customer"]),
            models.Index(fields=["invoice"]),
        ]


class AuditLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    ip_address = models.CharField(max_length=45, blank=True, null=True)
    event = models.CharField(max_length=200)
    detail = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user"]),
            models.Index(fields=["event"]),
        ]


class TaxGroup(models.Model):
    MODE_CHOICES = [
        ("IGST", "IGST"),
        ("CGST/SGST", "CGST + SGST"),
        ("CUSTOM", "Custom"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    name = models.CharField(max_length=255)
    rate = models.DecimalField(max_digits=5, decimal_places=2)
    mode = models.CharField(max_length=20, choices=MODE_CHOICES, default="CGST/SGST")

    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]
        unique_together = ("user", "name")

    def __str__(self):
        return f"{self.name} ({self.rate}%)"


# ============================================
# HYBRID INVOICE NUMBER SETTINGS MODEL
# ============================================

class InvoiceNumberSettings(models.Model):
    """Stores invoice numbering preferences for each user"""
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    
    # Modes
    auto_generate = models.BooleanField(default=True)
    manual_mode = models.BooleanField(default=False)
    
    # Numbering configuration
    prefix = models.CharField(max_length=50, default="INV-")
    next_number = models.IntegerField(default=1)
    
    # Timestamp
    updated_at = models.DateTimeField(auto_now=True)
    
    def formatted_next(self, pad=6):
        """Returns the next invoice number formatted with prefix and padding"""
        return f"{self.prefix}{str(self.next_number).zfill(pad)}"
    
    def __str__(self):
        return f"{self.user.username} → {self.formatted_next()}"