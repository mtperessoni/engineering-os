from app import billing
from app.reporting.models import ExportSummary


def export_month(cursor, month):
    """Return the invoice export for one month: the invoice count and the total in cents."""
    invoices = billing.invoices_for_month(cursor, month)
    total = sum(inv.amount for inv in invoices)
    return ExportSummary(month=month, count=len(invoices), total_cents=total)
