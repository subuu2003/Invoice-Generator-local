# api/signals.py
from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Invoice, Payment, InvoiceHistory, CustomerHistory, _recompute_invoice_payment_state
import logging

logger = logging.getLogger(__name__)

@receiver(post_save, sender=Invoice)
def invoice_post_save(sender, instance, created, **kwargs):
    """
    Record when invoice is created or updated and mirror into the related customer's history.
    Build a rich payload including items, subtotal, total, shipping, discount, gst breakdown where possible.
    Avoid duplicate 'created' events if already present.
    """
    try:
        # fetch fresh related items (ensure we have up-to-date items)
        items_qs = instance.items.all()
        items = []
        subtotal = 0
        for it in items_qs:
            q = (it.quantity or 0)
            p = float(it.price or 0)
            line = {
                "id": it.id,
                "description": it.description,
                "quantity": q,
                "price": str(it.price),
                "line_total": f"{(q * p):.2f}"
            }
            subtotal += q * p
            items.append(line)

        # Basic payload
        payload = {
            "invoice_id": instance.id,
            "invoice_number": instance.invoice_number,
            "date_created": instance.date_created.isoformat() if getattr(instance, "date_created", None) else None,
            "due_date": instance.due_date.isoformat() if getattr(instance, "due_date", None) else None,
            "items": items,
            "subtotal": f"{subtotal:.2f}",
            "total_amount": str(instance.total_amount),
            "paid": bool(instance.paid),
        }

        # Include optional fields if present
        for maybe in ("shipping", "shipping_amount", "discount", "discount_amount", "gst", "cgst", "sgst", "igst", "utgst"):
            if hasattr(instance, maybe):
                val = getattr(instance, maybe)
                if val is not None and val != "":
                    payload[maybe] = str(val)

        if created:
            # guard: don't duplicate 'created' invoice history if it already exists
            exists = InvoiceHistory.objects.filter(invoice=instance, action_type="created").exists()
            if not exists:
                InvoiceHistory.objects.create(
                    invoice=instance,
                    user=instance.user,
                    action_type="created",
                    payload=payload
                )

            # Mirror to customer history
            try:
                c_exists = CustomerHistory.objects.filter(customer=instance.customer, action_type="invoice_created", payload__invoice_id=instance.id).exists()
            except Exception:
                c_exists = CustomerHistory.objects.filter(customer=instance.customer, action_type="invoice_created").filter(created_at__gte=instance.date_created).exists()

            if not c_exists:
                CustomerHistory.objects.create(
                    customer=instance.customer,
                    user=instance.user,
                    action_type="invoice_created",
                    payload=payload
                )
        else:
            # updated
            InvoiceHistory.objects.create(
                invoice=instance,
                user=instance.user,
                action_type="updated",
                payload=payload
            )
            CustomerHistory.objects.create(
                customer=instance.customer,
                user=instance.user,
                action_type="invoice_updated",
                payload=payload
            )

        # When invoice is saved we should ensure payment aggregates align (if totals changed).
        # Use recompute helper; safe because helper avoids unnecessary writes.
        try:
            _recompute_invoice_payment_state(instance)
        except Exception:
            logger.exception("Failed to recompute invoice payment state in invoice_post_save")

    except Exception:
        logger.exception("Failed to create InvoiceHistory / CustomerHistory in invoice_post_save")


@receiver(post_save, sender=Payment)
def payment_post_save(sender, instance, created, **kwargs):
    """
    Record payment events, update invoice history, and add to customer history.
    The _recompute_invoice_payment_state is executed by models' payment_saved receiver; here we only create history.
    """
    if not created:
        return
    try:
        invoice = instance.invoice
        payload = {
            "invoice_id": invoice.id,
            "amount": str(instance.amount),
            "method": instance.method,
            "reference": instance.reference,
            "payment_date": instance.payment_date.isoformat() if instance.payment_date else None
        }

        InvoiceHistory.objects.create(
            invoice=invoice,
            user=instance.user,
            action_type="payment_received",
            payload=payload
        )

        if getattr(invoice, "customer", None) is not None:
            CustomerHistory.objects.create(
                customer=invoice.customer,
                user=instance.user,
                action_type="payment_received",
                payload=payload
            )
    except Exception:
        logger.exception("Failed to create InvoiceHistory / CustomerHistory in payment_post_save")
