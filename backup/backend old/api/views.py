from django.core.exceptions import FieldError

from rest_framework import viewsets, generics, permissions, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from django.db import models as dj_models, IntegrityError
from rest_framework.parsers import MultiPartParser, FormParser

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
)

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
# CUSTOMERS with Enhanced Pagination
# ------------------------------
class CustomerViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        """
        - Only the logged-in user's customers
        - Optional search: ?search=<text> or ?q=<text>
        - Optional ordering: ?ordering=personName, -companyName, etc.
          If invalid field is passed, we fall back safely to -updated_at.
        """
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

        # fields you allow from the frontend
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
                    # if something still goes wrong, fall back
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


# ------------------------------
# INVOICES with Enhanced Pagination
# ------------------------------
class InvoiceViewSet(viewsets.ModelViewSet):
    serializer_class = InvoiceSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        """
        - Only invoices for the logged-in user
        - Optional filter: ?customer=<id>
        - Optional search: ?search=<text> or ?q=<text>
          (invoice number + customer name/company/email)
        - Optional status: ?status=paid|pending|partial|unpaid
        - Optional ordering: ?ordering=invoice_number,-date_created,total_amount,...
        """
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
        if status_param in {"paid", "pending", "partial", "unpaid"}:
            if status_param == "paid":
                qs = qs.filter(paid=True)
            elif status_param in {"pending", "unpaid"}:
                qs = qs.filter(paid=False)
            elif status_param == "partial":
                qs = qs.filter(
                    paid_amount__gt=0,
                    outstanding_amount__gt=0,
                )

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
        instance = serializer.save(user=self.request.user)

        InvoiceHistory.objects.create(
            invoice=instance,
            user=self.request.user,
            action_type="created",
            payload={
                "invoice_number": instance.invoice_number,
                "total_amount": str(instance.total_amount),
            },
        )

        CustomerHistory.objects.create(
            customer=instance.customer,
            user=self.request.user,
            action_type="invoice_created",
            payload={
                "invoice_id": instance.id,
                "invoice_number": instance.invoice_number,
                "total_amount": str(instance.total_amount),
            },
        )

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

    def destroy(self, request, *args, **kwargs):
        invoice = self.get_object()

        InvoiceHistory.objects.create(
            invoice=invoice,
            user=request.user,
            action_type="deleted",
            payload={"invoice_number": invoice.invoice_number},
        )

        CustomerHistory.objects.create(
            customer=invoice.customer,
            user=request.user,
            action_type="invoice_deleted",
            payload={"invoice_number": invoice.invoice_number},
        )

        return super().destroy(request, *args, **kwargs)


# ------------------------------
# HISTORY VIEWS with Enhanced Pagination
# ------------------------------
class CustomerHistoryViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerHistorySerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnhancedPageNumberPagination

    def get_queryset(self):
        """
        - Only history for the logged-in user's customers
        - Optional filter: ?customer=<id>
        This matches frontend listCustomerHistory() which calls
        /customer-history/?customer=<id>.
        """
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
        """
        - Only history for invoices belonging to the logged-in user
        - Optional filter: ?invoice=<id>
        This matches frontend listInvoiceHistory() which calls
        /invoice-history/?invoice=<id>.
        """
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

    def get_queryset(self):
        return Payment.objects.filter(
            invoice__user=self.request.user
        ).order_by("-payment_date")

    def perform_create(self, serializer):
        payment = serializer.save(user=self.request.user)
        invoice = payment.invoice

        total_paid = sum(p.amount for p in invoice.payments.all())
        invoice.paid = total_paid >= invoice.total_amount
        invoice.save(update_fields=["paid"])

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
        
        # Get paginated invoices for this customer
        invoice_view = InvoiceViewSet()
        invoice_view.request = request
        invoice_view.format_kwarg = self.format_kwarg
        
        # Set up the queryset for this customer
        request.query_params._mutable = True
        request.query_params['customer'] = customer.id
        request.query_params._mutable = False
        
        # Get paginated response
        invoice_queryset = invoice_view.filter_queryset(invoice_view.get_queryset())
        page = invoice_view.paginate_queryset(invoice_queryset)
        
        if page is not None:
            invoice_serializer = InvoiceSerializer(page, many=True, context={'request': request})
            paginated_invoices = invoice_view.get_paginated_response(invoice_serializer.data)
        else:
            invoice_serializer = InvoiceSerializer(invoice_queryset, many=True, context={'request': request})
            paginated_invoices = Response(invoice_serializer.data)
        
        # Serialize customer
        customer_serializer = self.get_serializer(customer)
        
        response_data = {
            'customer': customer_serializer.data,
            'invoices': paginated_invoices.data if isinstance(paginated_invoices, Response) else paginated_invoices.data
        }
        
        return Response(response_data)