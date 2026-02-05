# api/serializers.py
from decimal import Decimal

from django.contrib.auth.models import User
from rest_framework import serializers

from .models import (
    Profile,
    Customer,
    Invoice,
    InvoiceItem,
    CustomerHistory,
    InvoiceHistory,
    Payment,
    Attachment,
    AuditLog,
    TaxGroup,
    InvoiceNumberSettings,
)

# Import module-level helper for recompute (avoid circular import pitfalls)
from . import models as models_module


# -------------------------
# TAX GROUP
# -------------------------
class TaxGroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxGroup
        fields = ["id", "name", "rate", "mode", "user", "created_at"]
        read_only_fields = ["id", "created_at", "user"]


# -------------------------
# PROFILE
# -------------------------
class ProfileSerializer(serializers.ModelSerializer):
    taxGroups = serializers.JSONField(source="tax_groups", required=False)

    class Meta:
        model = Profile
        fields = [
            "title",
            "fullName",
            # personal contact
            "email",
            "phone",
            # business
            "company",
            "businessEmail",
            "businessPhone",
            "website",
            # address / location
            "address",
            "city",
            "country",
            "countryCode",
            "state",
            "stateCode",
            "gstin",
            "dialCode",
            "logo",
            # custom tax slabs saved in profile
            "taxGroups",
        ]


# -------------------------
# INVOICE NUMBER SETTINGS
# -------------------------
class InvoiceNumberSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvoiceNumberSettings
        fields = [
            "auto_generate",
            "manual_mode",
            "prefix",
            "next_number",
        ]


# -------------------------
# REGISTER
# -------------------------
class RegisterSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(required=False)
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ["username", "password", "profile"]
        extra_kwargs = {"password": {"write_only": True}}

    def create(self, validated_data):
        profile_data = validated_data.pop("profile", {})
        user = User.objects.create_user(
            username=validated_data["username"],
            password=validated_data["password"],
        )
        if profile_data:
            Profile.objects.filter(user=user).update(**profile_data)
        return user


# -------------------------
# CUSTOMER
# -------------------------
class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = [
            "id",
            "user",
            "personName",
            "companyName",
            "email",
            "phone",
            "address",
            "gstin",
            "country",
            "countryCode",
            "state",
            "stateCode",
            "placeOfSupply",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ("user", "created_at", "updated_at")


# -------------------------
# INVOICE + ITEMS
# -------------------------
class InvoiceItemSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)
    quantity = serializers.IntegerField(required=False, default=0)
    price = serializers.DecimalField(
        required=False, max_digits=12, decimal_places=2, default="0.00"
    )

    class Meta:
        model = InvoiceItem
        fields = [
            "id",
            "name",
            "description",
            "quantity",
            "price",
            "hsn",
            "gst_pct",
            "cgst_pct",
            "sgst_pct",
            "igst_pct",
            "utgst_pct",
        ]


class InvoiceSerializer(serializers.ModelSerializer):
    # nested items
    items = InvoiceItemSerializer(many=True, required=False)

    # frontend sends customer_id
    customer_id = serializers.IntegerField(write_only=True, required=False)
    customer = serializers.PrimaryKeyRelatedField(
        queryset=Customer.objects.all(),
        required=False,
        allow_null=True,
    )

    # tax group
    tax_group = TaxGroupSerializer(read_only=True)
    tax_group_id = serializers.IntegerField(
        write_only=True, required=False, allow_null=True
    )

    # read-only payment aggregates
    paid_amount = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    outstanding_amount = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    status = serializers.CharField(read_only=True)

    class Meta:
        model = Invoice
        fields = [
            "id",
            "user",
            "customer",
            "customer_id",
            "invoice_number",
            "date_created",
            "due_date",
            # summary amounts
            "subtotal",
            "discount_amount",
            "shipping_amount",
            "cgst_amount",
            "sgst_amount",
            "igst_amount",
            "utgst_amount",
            "total_amount",
            # tax group
            "tax_group",
            "tax_group_id",
            # payment aggregates
            "paid",
            "paid_amount",
            "outstanding_amount",
            "status",
            # text fields
            "notes",
            "terms",
            # items
            "items",
        ]
        read_only_fields = (
            "user",
            "paid_amount",
            "outstanding_amount",
            "status",
        )

    def validate_invoice_number(self, value):
        """
        Ensure invoice_number is unique per user.
        """
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return value

        qs = Invoice.objects.filter(user=user, invoice_number=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)

        if qs.exists():
            raise serializers.ValidationError(
                "Invoice number already exists for this account."
            )
        return value

    def validate(self, data):
        """
        - Map customer_id -> customer
        - Map tax_group_id -> tax_group
        - Ensure customer exists
        - Ensure invoice_number is unique per user
        """
        request = self.context.get("request")
        user = getattr(request, "user", None)

        # --- customer ---
        cid = data.get("customer_id")
        if cid is None and getattr(self, "initial_data", None):
            cid = self.initial_data.get("customer_id")

        if cid is not None:
            try:
                data["customer"] = Customer.objects.get(pk=cid, user=user)
            except Customer.DoesNotExist:
                raise serializers.ValidationError({"customer_id": "Invalid customer id"})

        if not data.get("customer") and not getattr(self.instance, "customer", None):
            raise serializers.ValidationError({"customer": "This field is required."})

        # --- tax group (optional) ---
        tgid = data.get("tax_group_id")
        if tgid is None and getattr(self, "initial_data", None):
            tgid = self.initial_data.get("tax_group_id")

        if tgid is not None:
            try:
                data["tax_group"] = TaxGroup.objects.get(pk=tgid, user=user)
            except TaxGroup.DoesNotExist:
                raise serializers.ValidationError(
                    {"tax_group_id": "Invalid tax group id"}
                )

        # extra uniqueness check (in addition to Meta constraint)
        invoice_number = data.get("invoice_number") or getattr(
            self.instance, "invoice_number", None
        )

        if user and invoice_number:
            qs = Invoice.objects.filter(user=user, invoice_number=invoice_number)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)

            if qs.exists():
                raise serializers.ValidationError(
                    {
                        "invoice_number": [
                            "This invoice number already exists for you. "
                            "Please use a different one."
                        ]
                    }
                )

        return data

    def create(self, validated_data):
        """
        Create invoice + items.
        """
        user = validated_data.pop("user", None)

        items_data = validated_data.pop("items", [])
        validated_data.pop("customer_id", None)
        validated_data.pop("tax_group_id", None)

        # compute subtotal if not provided
        subtotal = validated_data.get("subtotal")
        if subtotal is None or Decimal(subtotal) <= Decimal("0.00"):
            total = Decimal("0.00")
            for item in items_data:
                qty = Decimal(item.get("quantity") or 0)
                price = Decimal(item.get("price") or 0)
                total += qty * price
            validated_data["subtotal"] = total

        # if total_amount missing, fallback to subtotal - discount + shipping + taxes
        total_amount = validated_data.get("total_amount")
        if total_amount is None or Decimal(total_amount) <= Decimal("0.00"):
            subtotal_val = Decimal(validated_data.get("subtotal") or 0)
            discount_val = Decimal(validated_data.get("discount_amount") or 0)
            shipping_val = Decimal(validated_data.get("shipping_amount") or 0)
            cgst_val = Decimal(validated_data.get("cgst_amount") or 0)
            sgst_val = Decimal(validated_data.get("sgst_amount") or 0)
            igst_val = Decimal(validated_data.get("igst_amount") or 0)
            utgst_val = Decimal(validated_data.get("utgst_amount") or 0)

            total_amount = (
                subtotal_val
                - discount_val
                + shipping_val
                + cgst_val
                + sgst_val
                + igst_val
                + utgst_val
            )
            validated_data["total_amount"] = total_amount

        invoice = Invoice.objects.create(user=user, **validated_data)

        for item in items_data:
            InvoiceItem.objects.create(
                invoice=invoice,
                name=item.get("name") or "",
                description=item.get("description", "") or "",
                quantity=item.get("quantity") or 0,
                price=item.get("price") or 0,
                hsn=item.get("hsn") or "",
                gst_pct=item.get("gst_pct") or 0,
                cgst_pct=item.get("cgst_pct") or 0,
                sgst_pct=item.get("sgst_pct") or 0,
                igst_pct=item.get("igst_pct") or 0,
                utgst_pct=item.get("utgst_pct") or 0,
            )

        # run recompute to make sure paid/outstanding reflect any existing payments (rare but safe)
        try:
            models_module._recompute_invoice_payment_state(invoice)
        except Exception:
            # don't block creation on recompute failure
            pass

        return invoice

    def update(self, instance, validated_data):
        items_data = validated_data.pop("items", None)

        customer_id = validated_data.pop("customer_id", None)
        if customer_id:
            try:
                instance.customer = Customer.objects.get(
                    pk=customer_id, user=instance.user
                )
            except Customer.DoesNotExist:
                raise serializers.ValidationError(
                    {"customer_id": "Invalid customer id"}
                )

        validated_data.pop("tax_group_id", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        # Save basic invoice fields first
        instance.save()

        if items_data is not None:
            existing_items = {it.id: it for it in instance.items.all()}
            incoming_ids = [it.get("id") for it in items_data if it.get("id")]

            for eid in list(existing_items.keys()):
                if eid not in incoming_ids:
                    InvoiceItem.objects.filter(pk=eid, invoice=instance).delete()

            for item in items_data:
                item_id = item.get("id", None)
                if item_id and item_id in existing_items:
                    obj = existing_items[item_id]
                    obj.name = item.get("name", obj.name)
                    obj.description = item.get("description", obj.description)
                    obj.quantity = item.get("quantity", obj.quantity)
                    obj.price = item.get("price", obj.price)
                    obj.hsn = item.get("hsn", obj.hsn)
                    obj.gst_pct = item.get("gst_pct", obj.gst_pct)
                    obj.cgst_pct = item.get("cgst_pct", obj.cgst_pct)
                    obj.sgst_pct = item.get("sgst_pct", obj.sgst_pct)
                    obj.igst_pct = item.get("igst_pct", obj.igst_pct)
                    obj.utgst_pct = item.get("utgst_pct", obj.utgst_pct)
                    obj.save()
                else:
                    InvoiceItem.objects.create(
                        invoice=instance,
                        name=item.get("name") or "",
                        description=item.get("description", "") or "",
                        quantity=item.get("quantity") or 0,
                        price=item.get("price") or 0,
                        hsn=item.get("hsn") or "",
                        gst_pct=item.get("gst_pct") or 0,
                        cgst_pct=item.get("cgst_pct") or 0,
                        sgst_pct=item.get("sgst_pct") or 0,
                        igst_pct=item.get("igst_pct") or 0,
                        utgst_pct=item.get("utgst_pct") or 0,
                    )

        # recompute subtotal from items
        subtotal = Decimal("0.00")
        for it in instance.items.all():
            subtotal += Decimal(it.quantity or 0) * Decimal(it.price or 0)
        instance.subtotal = subtotal

        # if total_amount missing, compute from components
        if not instance.total_amount or Decimal(instance.total_amount) <= Decimal("0.00"):
            discount_val = instance.discount_amount or Decimal("0.00")
            shipping_val = instance.shipping_amount or Decimal("0.00")
            cgst_val = instance.cgst_amount or Decimal("0.00")
            sgst_val = instance.sgst_amount or Decimal("0.00")
            igst_val = instance.igst_amount or Decimal("0.00")
            utgst_val = instance.utgst_amount or Decimal("0.00")
            instance.total_amount = (
                subtotal
                - discount_val
                + shipping_val
                + cgst_val
                + sgst_val
                + igst_val
                + utgst_val
            )

        instance.save(update_fields=["subtotal", "total_amount"])

        # Recompute payment aggregates now that totals may have changed
        try:
            models_module._recompute_invoice_payment_state(instance)
        except Exception:
            pass

        return instance


# -------------------------
# HISTORY / PAYMENT / ATTACHMENT / AUDIT
# -------------------------
class CustomerHistorySerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    customer = serializers.PrimaryKeyRelatedField(queryset=Customer.objects.all())

    class Meta:
        model = CustomerHistory
        fields = ["id", "customer", "user", "action_type", "payload", "created_at"]
        read_only_fields = ["id", "user", "created_at"]


class InvoiceHistorySerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    # <- PATCH: allow invoice to be omitted / null when creating history (e.g. during delete)
    invoice = serializers.PrimaryKeyRelatedField(
        queryset=Invoice.objects.all(), allow_null=True, required=False
    )

    class Meta:
        model = InvoiceHistory
        fields = ["id", "invoice", "user", "action_type", "payload", "created_at"]
        read_only_fields = ["id", "user", "created_at"]


class PaymentSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "invoice",
            "user",
            "amount",
            "method",
            "reference",
            "payment_date",
            "created_at",
        ]
        read_only_fields = ["id", "user", "created_at"]


class AttachmentSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    file = serializers.FileField(required=False)

    class Meta:
        model = Attachment
        fields = [
            "id",
            "user",
            "customer",
            "invoice",
            "filename",
            "file",
            "mime_type",
            "size",
            "created_at",
        ]
        read_only_fields = ["id", "user", "created_at", "size", "mime_type"]


class AuditLogSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "user", "ip_address", "event", "detail", "created_at"]
        read_only_fields = ["id", "user", "created_at"]