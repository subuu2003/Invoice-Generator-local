from django.db import models
from django.conf import settings

class InvoicePayment(models.Model):
    STATUS_CHOICES = [
        ("INITIATED", "Initiated"),
        ("SUCCESS", "Success"),
        ("FAILED", "Failed"),
    ]

    invoice_id = models.IntegerField()  # 👈 loose coupling
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    transaction_id = models.CharField(max_length=100, unique=True)
    amount = models.PositiveIntegerField()  # paise
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="INITIATED")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.invoice_id} | {self.transaction_id} | {self.status}"
