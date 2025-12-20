# api/utils.py
from decimal import Decimal
from django.core.exceptions import ValidationError

def calculate_invoice_total(invoice):
    """
    Sum all invoice items (quantity * price). Returns Decimal.
    """
    total = Decimal("0.00")
    for it in invoice.items.all():
        # ensure Decimal arithmetic
        total += (Decimal(it.quantity) * Decimal(it.price))
    return total

# file validators
def validate_file_size(file_obj, max_mb=10):
    max_bytes = max_mb * 1024 * 1024
    if getattr(file_obj, "size", 0) > max_bytes:
        raise ValidationError(f"File size must be <= {max_mb} MB")

ALLOWED_MIME_TYPES = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "application/zip",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    # add as needed
]

def validate_mime_type(mime):
    if mime and mime not in ALLOWED_MIME_TYPES:
        raise ValidationError("Unsupported file type.")
