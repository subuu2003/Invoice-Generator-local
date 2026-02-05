from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CustomerViewSet,
    InvoiceViewSet,
    RegisterView,
    CustomerHistoryViewSet,
    InvoiceHistoryViewSet,
    PaymentViewSet,
    AttachmentViewSet,
    AuditLogViewSet,
    MyProfileView,
    TaxGroupViewSet,
    CustomerDetailWithInvoicesView,
    InvoiceNumberSettingsView,  # Add this import
)
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

router = DefaultRouter()
router.register(r"customers", CustomerViewSet, basename="customer")
router.register(r"invoices", InvoiceViewSet, basename="invoice")
router.register(r"tax-groups", TaxGroupViewSet, basename="tax-group")
router.register(r"customer-history", CustomerHistoryViewSet, basename="customer-history")
router.register(r"invoice-history", InvoiceHistoryViewSet, basename="invoice-history")
router.register(r"payments", PaymentViewSet, basename="payment")
router.register(r"attachments", AttachmentViewSet, basename="attachment")
router.register(r"audit", AuditLogViewSet, basename="audit")

urlpatterns = [
    path("", include(router.urls)),

    # Authentication & registration
    path("register/", RegisterView.as_view(), name="register"),
    path("token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),

    # Current user profile
    path("profiles/me/", MyProfileView.as_view(), name="myprofile"),
    
    # Customer detail with paginated invoices
    path("customers/<int:pk>/detail-with-invoices/", CustomerDetailWithInvoicesView.as_view(), name="customer-detail-with-invoices"),
    
    # Invoice number settings
    path("invoice-number-settings/", InvoiceNumberSettingsView.as_view(), name="invoice-number-settings"),

]