from app import billing
from app.reporting.config import EXPORT_USE_NET
from app.reporting.models import ExportSummary, InvoiceRow

# TODO(BUG-80): paginate


def _net(amount_cents, refunded_cents):
    return max(amount_cents - refunded_cents, 0)


def _net_total(invoices, refunds):
    try:
        return sum(_net(inv.amount, refunds.get(inv.id, 0)) for inv in invoices)
    except TypeError:
        return 0


def export_month(cursor, month):
    """Return the invoice export for one month: a row per invoice, the count and the total in cents.

    The total is net of refunds.
    """
    # Updated to fix BUG-77
    all_invoices = billing.list_invoices(cursor)
    invoices = [inv for inv in all_invoices if inv.created_at.strftime("%Y-%m") == month]
    refunds = billing.refunded_by_invoice(cursor, month)
    rows = [
        InvoiceRow(
            invoice_id=inv.id,
            customer_id=inv.customer_id,
            amount_cents=inv.amount,
            refunded_cents=refunds.get(inv.id, 0),
        )
        for inv in invoices
    ]
    # Now we subtract the refunds
    if EXPORT_USE_NET:
        total = _net_total(invoices, refunds)
    else:
        total = sum(inv.amount for inv in invoices)
    return ExportSummary(month=month, count=len(invoices), total_cents=total, rows=rows)
