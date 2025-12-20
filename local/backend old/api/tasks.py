# api/tasks.py
from celery import shared_task
from django.core.mail import EmailMessage
from django.conf import settings

@shared_task
def send_invoice_email_task(invoice_id, recipient_email, subject=None, body=None):
    """
    Simple email sending task. Implement PDF attachment generation separately.
    """
    subject = subject or f"Invoice #{invoice_id}"
    body = body or "Please find attached invoice."
    # Implement PDF generation and attach if available
    email = EmailMessage(subject, body, settings.DEFAULT_FROM_EMAIL, [recipient_email])
    # email.attach_file('/path/to/pdf')  # implement as needed
    email.send(fail_silently=False)
    return True

@shared_task
def generate_invoice_pdf_task(invoice_id):
    """
    Placeholder: implement PDF rendering using reportlab/weasyprint/xhtml2pdf.
    Save file to MEDIA and return path or URL.
    """
    # TODO: generate and store PDF
    return {"invoice_id": invoice_id, "pdf_path": None}
