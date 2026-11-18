import hashlib
import hmac

from app import billing
from app.payments import repository
from app.shared.config import PAYMENT_WEBHOOK_SECRET


def verify_signature(body, signature):
    expected = hmac.new(PAYMENT_WEBHOOK_SECRET.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def handle_event(cursor, event):
    """Apply a verified provider event to our records."""
    if event["type"] == "payment.succeeded":
        return _on_payment_succeeded(cursor, event)
    if event["type"] == "refund.created":
        return _on_refund_created(cursor, event)
    return {"status": "ignored"}


def _on_payment_succeeded(cursor, event):
    if repository.event_seen(cursor, event["id"]):
        return {"status": "duplicate"}
    billing.mark_paid(cursor, event["data"]["invoice_id"])
    repository.remember_event(cursor, event["id"])
    return {"status": "ok"}


def _on_refund_created(cursor, event):
    data = event["data"]
    billing.record_refund(cursor, data["invoice_id"], data.get("amount_cents"))
    return {"status": "ok"}
