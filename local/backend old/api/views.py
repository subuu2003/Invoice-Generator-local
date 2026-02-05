# api/views.py
from decimal import Decimal

from django.core.exceptions import FieldError

from rest_framework import viewsets, generics, permissions, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from django.db import models as dj_models, IntegrityError
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.db.models import Sum

from django.contrib.auth.models import User

from .models import (
    Customer,
    Invoice,
    InvoiceItem,
    CustomerHistory,
    InvoiceHistory,
    Payment,
    Attachment,
    AuditLog,
    Profile,
    TaxGroup,
    InvoiceNumberSettings,
)
# import the recompute helper
from . import models as models_module

from .serializers import (
    CustomerSerializer,
    InvoiceSerializer,
    InvoiceItemSerializer,
    RegisterSerializer,
    CustomerHistorySerializer,
    InvoiceHistorySerializer,
    PaymentSerializer,
    AttachmentSerializer,
    AuditLogSerializer,
    ProfileSerializer,
    TaxGroupSerializer,
    InvoiceNumberSettingsSerializer,
)


# ------------------------------
# Custom Enhanced Pagination
# ------------------------------
class EnhancedPageNumberPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response({
            'count': self.page.paginator.count,
            'total_pages': self.page.paginator.num_pages,
            'current_page': self.page.number,
            'page_size': self.get_page_size(self.request),
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data
        })

    def get_page_size(self, request):
        if self.page_size_query_param:
            try:
                page_size = int(request.query_params.get(self.page_size_query_param, self.page_size))
                if page_size > 0:
                    return min(page_size, self.max_page_size)
            except (ValueError, TypeError):
                pass
        return self.page_size


# ------------------------------
# Registration
# ------------------------------
class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer


# ------------------------------
# PROFILE
# ------------------------------
class MyProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_object(self):
        profile = getattr(self.request.user, "profile", None)
        if not profile:
            profile = Profile.objects.create(user=self.request.user)
        return profile

    def perform_update(self, serializer):
        profile = serializer.save()
        
        # Handle logo removal if requested
        remove_logo = self.request.data.get('removeLogo') == 'true'
        if remove_logo and profile.logo:
            # Delete the file from storage
            profile.logo.delete(save=False)
            # Set logo field to null/empty
            profile.logo = None
            profile.save()


# ------------------------------
# TAX GROUP CRUD
# ------------------------------
class TaxGroupViewSet(viewsets.ModelViewSet):
    serializer_class = TaxGroupSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        return TaxGroup.objects.filter(user=self.request.user).order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


# ------------------------------
# INVOICE NUMBER SETTINGS API
# ------------------------------
class InvoiceNumberSettingsView(generics.RetrieveUpdateAPIView):
    serializer_class = InvoiceNumberSettingsSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        obj, _ = InvoiceNumberSettings.objects.get_or_create(
            user=self.request.user
        )
        return obj

    def perform_update(self, serializer):
        serializer.save()


# ------------------------------
# CUSTOMERS with Enhanced Pagination
# ------------------------------
class CustomerViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        user = self.request.user
        qs = Customer.objects.filter(user=user)

        # ----- SEARCH -----
        search = self.request.query_params.get("search") or self.request.query_params.get("q")
        if search:
            search = search.strip()
            if search:
                qs = qs.filter(
                    dj_models.Q(personName__icontains=search)
                    | dj_models.Q(companyName__icontains=search)
                    | dj_models.Q(email__icontains=search)
                    | dj_models.Q(phone__icontains=search)
                    | dj_models.Q(gstin__icontains=search)
                    | dj_models.Q(country__icontains=search)
                    | dj_models.Q(state__icontains=search)
                    | dj_models.Q(address__icontains=search)
                )

        # ----- ORDERING -----
        default_ordering = "-updated_at"
        ordering_param = self.request.query_params.get("ordering")

        allowed_fields = {
            "personName",
            "companyName",
            "email",
            "phone",
            "gstin",
            "country",
            "state",
            "created_at",
            "updated_at",
        }

        if ordering_param:
            order_by = []
            for raw in ordering_param.split(","):
                raw = raw.strip()
                if not raw:
                    continue
                prefix = "-" if raw.startswith("-") else ""
                field = raw.lstrip("+-")
                if field in allowed_fields:
                    order_by.append(prefix + field)

            if order_by:
                try:
                    qs = qs.order_by(*order_by)
                except FieldError:
                    qs = qs.order_by(default_ordering)
            else:
                qs = qs.order_by(default_ordering)
        else:
            qs = qs.order_by(default_ordering)

        return qs

    def perform_create(self, serializer):
        instance = serializer.save(user=self.request.user)
        CustomerHistory.objects.create(
            customer=instance,
            user=self.request.user,
            action_type="created",
            payload={"personName": instance.personName},
        )

    def perform_update(self, serializer):
        old = Customer.objects.get(pk=serializer.instance.pk)
        instance = serializer.save()

        changes = {}
        for f in [
            "personName","companyName","email","phone",
            "address","gstin","country","countryCode",
            "state","stateCode"
        ]:
            ov, nv = getattr(old, f), getattr(instance, f)
            if ov != nv:
                changes[f] = {"old": ov, "new": nv}

        if changes:
            CustomerHistory.objects.create(
                customer=instance,
                user=self.request.user,
                action_type="updated",
                payload=changes,
            )

        def perform_destroy(self, instance):
        # Create history record BEFORE deletion
            CustomerHistory.objects.create(
                customer=instance,  # Still exists at this point
                user=self.request.user,
                action_type="deleted",
                payload={
                    "personName": instance.personName,
                    "companyName": instance.companyName,
                    "email": instance.email,
                    "id": instance.id,  # Store the ID in payload
                },
            )
        
        # Now delete the customer
        instance.delete()        


# ------------------------------
# INVOICES with Enhanced Pagination
# ------------------------------
class InvoiceViewSet(viewsets.ModelViewSet):
    serializer_class = InvoiceSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        user = self.request.user

        qs = (
            Invoice.objects.filter(user=user)
            .select_related("customer")
            .prefetch_related("items")
        )

        # ----- FILTER BY CUSTOMER -----
        customer_id = self.request.query_params.get("customer") or self.request.query_params.get("customer_id")
        if customer_id:
            qs = qs.filter(customer_id=customer_id)

        # ----- FILTER BY STATUS -----
        status_param = (self.request.query_params.get("status") or "").lower()
        if status_param in {"paid", "pending", "partial", "unpaid", "overdue"}:
            if status_param == "paid":
                qs = qs.filter(paid=True)
            elif status_param in {"pending", "unpaid"}:
                qs = qs.filter(paid=False)
            elif status_param == "partial":
                qs = qs.filter(
                    paid_amount__gt=0,
                    outstanding_amount__gt=0,
                )
            elif status_param == "overdue":
                from django.utils import timezone
                today = timezone.localdate()
                qs = qs.filter(due_date__lt=today, outstanding_amount__gt=0)

        # ----- SEARCH -----
        search = self.request.query_params.get("search") or self.request.query_params.get("q")
        if search:
            search = search.strip()
            if search:
                qs = qs.filter(
                    dj_models.Q(invoice_number__icontains=search)
                    | dj_models.Q(customer__personName__icontains=search)
                    | dj_models.Q(customer__companyName__icontains=search)
                    | dj_models.Q(customer__email__icontains=search)
                )

        # ----- ORDERING -----
        default_ordering = "-date_created"
        ordering_param = self.request.query_params.get("ordering")

        allowed_fields = {
            "invoice_number",
            "date_created",
            "due_date",
            "total_amount",
            "paid",
            "paid_amount",
            "outstanding_amount",
        }

        if ordering_param:
            order_by = []
            for raw in ordering_param.split(","):
                raw = raw.strip()
                if not raw:
                    continue
                prefix = "-" if raw.startswith("-") else ""
                field = raw.lstrip("+-")
                if field in allowed_fields:
                    order_by.append(prefix + field)

            if order_by:
                try:
                    qs = qs.order_by(*order_by)
                except FieldError:
                    qs = qs.order_by(default_ordering)
            else:
                qs = qs.order_by(default_ordering)
        else:
            qs = qs.order_by(default_ordering)

        return qs

    def perform_create(self, serializer):
        user = self.request.user
        data = serializer.validated_data
        
        # Get or create invoice number settings for this user
        settings, _ = InvoiceNumberSettings.objects.get_or_create(user=user)
        
        # -------------------------------
        # AUTO-GENERATE MODE
        # -------------------------------
        if settings.auto_generate and not settings.manual_mode:
            num_str = str(settings.next_number)
            invoice_number = f"{settings.prefix}{num_str}"
            
            # Set the invoice number and advance counter
            data["invoice_number"] = invoice_number
            settings.next_number += 1
            settings.save()
        
        # -------------------------------
        # HYBRID MANUAL MODE
        # -------------------------------
        else:
            raw = data.get("invoice_number", "")
            
            import re
            m = re.match(r"^([A-Za-z\-]*)(\d+)$", raw)
            
            # Always save what user typed
            data["invoice_number"] = raw
            
            if m:
                prefix = m.group(1)
                num = int(m.group(2))
                
                # 🔹 HYBRID RULE:
                # If user entered a BIGGER number → move counter forward
                if num >= settings.next_number:
                    settings.prefix = prefix or settings.prefix
                    settings.next_number = num + 1
                    settings.save()
        
        # Save the invoice
        invoice = serializer.save(user=user)
        
        # Create history entries
        InvoiceHistory.objects.create(
            invoice=invoice,
            user=user,
            action_type="created",
            payload={
                "invoice_number": invoice.invoice_number,
                "total_amount": str(invoice.total_amount),
            },
        )

        CustomerHistory.objects.create(
            customer=invoice.customer,
            user=user,
            action_type="invoice_created",
            payload={
                "invoice_id": invoice.id,
                "invoice_number": invoice.invoice_number,
                "total_amount": str(invoice.total_amount),
            },
        )
        
        return invoice

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            self.perform_create(serializer)
        except IntegrityError as e:
            if "unique_invoice_number_per_user" in str(e):
                return Response(
                    {"invoice_number": ["This invoice number already exists."]},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raise

        return Response(serializer.data, status=status.HTTP_201_CREATED)

    # api/views.py (InvoiceViewSet)
    def destroy(self, request, *args, **kwargs):
        """
        SAFE DELETE:
        - Snapshot invoice id/number
        - Create InvoiceHistory with invoice=None (so no FK required)
        - Optionally create CustomerHistory (best-effort)
        - Then call super().destroy() to delete the invoice
        """
        invoice = self.get_object()

        invoice_id = getattr(invoice, "id", None)
        invoice_number = getattr(invoice, "invoice_number", None)
        cust = getattr(invoice, "customer", None)

        # create invoice history WITHOUT setting invoice FK (invoice=None)
        try:
            InvoiceHistory.objects.create(
                invoice=None,
                user=request.user,
                action_type="deleted",
                payload={
                    "invoice_id": invoice_id,
                    "invoice_number": invoice_number,
                },
            )
        except Exception as e:
            import logging
            logging.getLogger(__name__).warning(
                "Failed to create invoice deletion history (non-fatal): %s", e
            )

        # create a customer-side history entry too (best effort)
        try:
            if cust:
                CustomerHistory.objects.create(
                    customer=cust,
                    user=request.user,
                    action_type="invoice_deleted",
                    payload={"invoice_id": invoice_id, "invoice_number": invoice_number},
                )
        except Exception:
            pass

        # finally delete the invoice (this will remove the invoice row)
        return super().destroy(request, *args, **kwargs)


# ------------------------------
# HISTORY VIEWS with Enhanced Pagination
# ------------------------------
class CustomerHistoryViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerHistorySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        qs = CustomerHistory.objects.filter(
            customer__user=self.request.user
        )

        customer_id = self.request.query_params.get("customer") or self.request.query_params.get("customer_id")
        if customer_id:
            qs = qs.filter(customer_id=customer_id)

        return qs.order_by("-created_at")


class InvoiceHistoryViewSet(viewsets.ModelViewSet):
    serializer_class = InvoiceHistorySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        qs = InvoiceHistory.objects.filter(
            invoice__user=self.request.user
        )

        invoice_id = self.request.query_params.get("invoice") or self.request.query_params.get("invoice_id")
        if invoice_id:
            qs = qs.filter(invoice_id=invoice_id)

        return qs.order_by("-created_at")


# ------------------------------
# PAYMENTS with Enhanced Pagination
# ------------------------------
class PaymentViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    # Accept multipart/form-data uploads (and JSON as fallback)
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Payment.objects.filter(
            invoice__user=self.request.user
        ).order_by("-payment_date")

    def perform_create(self, serializer):
        # Save payment (user is attached here)
        payment = serializer.save(user=self.request.user)
        invoice = payment.invoice

        # Recompute aggregates centrally (model signal also runs)
        try:
            models_module._recompute_invoice_payment_state(invoice)
        except Exception:
            # fallback aggregate update if helper not available
            try:
                total_paid = invoice.payments.aggregate(total=Sum("amount"))["total"] or 0
                invoice.paid_amount = total_paid
                total = invoice.total_amount or 0
                outstanding = total - total_paid
                if outstanding < 0:
                    outstanding = 0
                invoice.outstanding_amount = outstanding
                invoice.paid = outstanding <= 0
                invoice.save(update_fields=["paid_amount", "outstanding_amount", "paid"])
            except Exception:
                pass

        # If there's an uploaded file in the request, create Attachment record
        f = None
        try:
            f = self.request.FILES.get("attachment")
        except Exception:
            f = None

        if f:
            try:
                Attachment.objects.create(
                    user=self.request.user,
                    invoice=invoice,
                    filename=f.name,
                    file=f,
                    size=getattr(f, "size", None),
                )
            except Exception:
                # non-fatal: log in real app
                pass

        InvoiceHistory.objects.create(
            invoice=invoice,
            user=self.request.user,
            action_type="payment_received",
            payload={"amount": str(payment.amount), "reference": payment.reference},
        )


# ------------------------------
# ATTACHMENTS with Enhanced Pagination
# ------------------------------
class AttachmentViewSet(viewsets.ModelViewSet):
    serializer_class = AttachmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        return Attachment.objects.filter(
            dj_models.Q(customer__user=self.request.user)
            | dj_models.Q(invoice__user=self.request.user)
        ).order_by("-created_at")

    def perform_create(self, serializer):
        obj = serializer.save(user=self.request.user)
        if obj.file:
            obj.filename = obj.file.name
            obj.size = obj.file.size
            obj.save()


# ------------------------------
# AUDIT LOG with Enhanced Pagination
# ------------------------------
class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        return AuditLog.objects.filter(user=self.request.user).order_by("-created_at")


# ------------------------------
# Customer Detail with Paginated Invoices
# ------------------------------
class CustomerDetailWithInvoicesView(generics.RetrieveAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CustomerSerializer

    def get_queryset(self):
        return Customer.objects.filter(user=self.request.user)

    def get(self, request, *args, **kwargs):
        # Get customer
        customer = self.get_object()

        # Build the invoices queryset filtered to this customer
        invoice_qs = Invoice.objects.filter(user=request.user, customer=customer).select_related("customer").prefetch_related("items")

        # Apply pagination using the same paginator as InvoiceViewSet
        paginator = EnhancedPageNumberPagination()
        page = paginator.paginate_queryset(invoice_qs, request)
        if page is not None:
            invoice_serializer = InvoiceSerializer(page, many=True, context={'request': request})
            paginated_invoices = paginator.get_paginated_response(invoice_serializer.data)
            invoices_data = paginated_invoices.data
        else:
            invoice_serializer = InvoiceSerializer(invoice_qs, many=True, context={'request': request})
            invoices_data = invoice_serializer.data

        # Serialize customer
        customer_serializer = self.get_serializer(customer)

        response_data = {
            'customer': customer_serializer.data,
            'invoices': invoices_data
        }

        return Response(response_data)