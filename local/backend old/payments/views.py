from django.shortcuts import render

# Create your views here.
import uuid, json, base64, hashlib, requests
from django.conf import settings
from django.http import JsonResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from .models import InvoicePayment
from api.models import Invoice 
from django.views.decorators.csrf import csrf_exempt
from rest_framework.permissions import AllowAny

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def initiate_invoice_payment(request, invoice_id):

    # 1️⃣ Fetch invoice securely
    try:
        invoice = Invoice.objects.get(
            id=invoice_id,
            user=request.user
        )
    except Invoice.DoesNotExist:
        return JsonResponse({"error": "Invoice not found"}, status=404)

    # 2️⃣ Amount from invoice (IN PAISE)
    amount = int(invoice.total_amount * 100)

    # 3️⃣ Prevent double payment
    if InvoicePayment.objects.filter(
        invoice_id=invoice_id,
        status="SUCCESS"
    ).exists():
        return JsonResponse({"error": "Invoice already paid"}, status=400)

    # 4️⃣ Create transaction
    txn_id = uuid.uuid4().hex

    payment = InvoicePayment.objects.create(
        invoice_id=invoice_id,
        user=request.user,
        transaction_id=txn_id,
        amount=amount,
    )

    # 5️⃣ PhonePe payload
    payload = {
        "merchantId": settings.PHONEPE_CLIENT_ID,
        "merchantTransactionId": txn_id,
        "merchantUserId": str(request.user.id),
        "amount": amount,
        "redirectUrl": "http://localhost:8000/payment/return/",
        "redirectMode": "POST",
        "callbackUrl": "http://localhost:8000/api/payments/phonepe/callback/",
        "paymentInstrument": {"type": "PAY_PAGE"},
    }

    payload_base64 = base64.b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).decode()

    checksum = hashlib.sha256(
        (payload_base64 + "/pg/v1/pay" + settings.PHONEPE_CLIENT_SECRET).encode()
    ).hexdigest() + "###" + settings.PHONEPE_CLIENT_VERSION

    response = requests.post(
        settings.PHONEPE_BASE_URL + "/pg/v1/pay",
        headers={
            "Content-Type": "application/json",
            "X-VERIFY": checksum
        },
        json={"request": payload_base64},
        timeout=15
    )

    return JsonResponse(response.json())


def verify_phonepe_payment(transaction_id):
    path = f"/pg/v1/status/{settings.PHONEPE_CLIENT_ID}/{transaction_id}"

    checksum = hashlib.sha256(
        (path + settings.PHONEPE_CLIENT_SECRET).encode()
    ).hexdigest() + "###" + settings.PHONEPE_CLIENT_VERSION

    headers = {
        "X-VERIFY": checksum,
        "X-MERCHANT-ID": settings.PHONEPE_CLIENT_ID,
    }

    response = requests.get(
        settings.PHONEPE_BASE_URL + path,
        headers=headers,
        timeout=15
    )

    return response.json()


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def phonepe_callback(request):

    txn_id = request.data.get("merchantTransactionId")

    if not txn_id:
        return JsonResponse({"error": "No transaction id"}, status=400)

    try:
        payment = InvoicePayment.objects.get(transaction_id=txn_id)
    except InvoicePayment.DoesNotExist:
        return JsonResponse({"error": "Payment not found"}, status=404)

    # 🔐 VERIFY WITH PHONEPE
    result = verify_phonepe_payment(txn_id)

    if result.get("code") == "PAYMENT_SUCCESS":
        payment.status = "SUCCESS"

        # Update invoice
        invoice = Invoice.objects.get(id=payment.invoice_id)
        invoice.status = "PAID"
        invoice.save()

    else:
        payment.status = "FAILED"

    payment.save()

    return JsonResponse({"status": "processed"})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def invoice_payment_status(request, invoice_id):

    payment = InvoicePayment.objects.filter(
        invoice_id=invoice_id,
        user=request.user
    ).order_by("-created_at").first()

    if not payment:
        return JsonResponse({"status": "NO_PAYMENT"})

    return JsonResponse({
        "payment_status": payment.status
    })

"""PREMIUM PAYMENT - TEST PURPOSE ONLY"""

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def initiate_premium_payment(request):
    """
    TEST PURPOSE ONLY
    Fixed premium amount
    """
    PREMIUM_AMOUNT = 199 * 100  # ₹199 test (paise)

    txn_id = uuid.uuid4().hex

    # store as invoice_id = 0 (special marker)
    InvoicePayment.objects.create(
        invoice_id=0,   # 👈 premium marker
        user=request.user,
        transaction_id=txn_id,
        amount=PREMIUM_AMOUNT,
    )

    payload = {
        "merchantId": settings.PHONEPE_CLIENT_ID,
        "merchantTransactionId": txn_id,
        "merchantUserId": str(request.user.id),
        "amount": PREMIUM_AMOUNT,
        "redirectUrl": "http://localhost:5173/premium/return",
        "redirectMode": "POST",
        "callbackUrl": "http://localhost:8000/api/payments/phonepe/callback/",
        "paymentInstrument": {"type": "PAY_PAGE"},
    }

    payload_base64 = base64.b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).decode()

    checksum = hashlib.sha256(
        (payload_base64 + "/pg/v1/pay" + settings.PHONEPE_CLIENT_SECRET).encode()
    ).hexdigest() + "###" + settings.PHONEPE_CLIENT_VERSION

    response = requests.post(
        settings.PHONEPE_BASE_URL + "/pg/v1/pay",
        headers={
            "Content-Type": "application/json",
            "X-VERIFY": checksum
        },
        json={"request": payload_base64},
        timeout=15
    )

    return JsonResponse(response.json())
