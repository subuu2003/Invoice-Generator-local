# api/tests.py
from django.test import TestCase
from django.contrib.auth.models import User
from .models import Customer, Invoice, InvoiceItem

class CoreModelTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="testuser", password="pass1234")
        self.client.login(username="testuser", password="pass1234")

    def test_create_customer_and_invoice_with_items(self):
        c = Customer.objects.create(user=self.user, personName="T1")
        invoice = Invoice.objects.create(user=self.user, customer=c, invoice_number="INV-1", due_date="2099-01-01")
        InvoiceItem.objects.create(invoice=invoice, description="A", quantity=2, price="100.00")
        InvoiceItem.objects.create(invoice=invoice, description="B", quantity=1, price="50.00")
        total = sum([i.quantity * i.price for i in invoice.items.all()])
        self.assertEqual(invoice.items.count(), 2)
        # recalc total (if using utils or signals)
        invoice.total_amount = total
        invoice.save()
        self.assertEqual(float(invoice.total_amount), 250.0)
