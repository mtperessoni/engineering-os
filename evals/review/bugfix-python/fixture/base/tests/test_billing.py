from datetime import datetime

from app.billing import net_amount
from app.billing.models import Invoice


def _invoice(amount):
    return Invoice(id=1, customer_id=7, amount=amount, status="paid", created_at=datetime(2026, 10, 5))


def test_net_amount_subtracts_refund():
    assert net_amount(_invoice(10000), 2500) == 7500


def test_net_amount_treats_missing_refund_as_zero():
    assert net_amount(_invoice(10000), None) == 10000


def test_net_amount_never_below_zero():
    assert net_amount(_invoice(1000), 4000) == 0
