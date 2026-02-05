from django.urls import path
from .views import initiate_premium_payment

from .views import (
    initiate_invoice_payment,
    phonepe_callback,
    invoice_payment_status
)

urlpatterns = [
    path("invoices/<int:invoice_id>/pay/", initiate_invoice_payment),
    path("invoices/<int:invoice_id>/status/", invoice_payment_status),
    path("phonepe/callback/", phonepe_callback),
]

urlpatterns = [
    path("premium/pay/", initiate_premium_payment),
    path("phonepe/callback/", phonepe_callback),
]