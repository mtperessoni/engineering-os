from app.billing import repository


def get_invoice(cursor, invoice_id):
    """Return one invoice, or None when it does not exist."""
    return repository.find_invoice(cursor, invoice_id)


def list_invoices(cursor):
    """Return every invoice, oldest first."""
    return repository.all_invoices(cursor)


def invoices_for_month(cursor, month):
    """Return the invoices created in a month given as 'YYYY-MM'."""
    return repository.invoices_in_month(cursor, month)


def mark_paid(cursor, invoice_id):
    """Set an invoice to paid."""
    repository.set_status(cursor, invoice_id, "paid")


def net_amount(invoice, refunded_cents):
    """Return the invoice amount in cents after refunds, never below zero."""
    return max(invoice.amount - (refunded_cents or 0), 0)


def refunded_by_invoice(cursor, month):
    """Return {invoice id: refunded cents} for the invoices created in a month."""
    return repository.refund_totals_for_month(cursor, month)


def record_refund(cursor, invoice_id, amount_cents):
    """Record a refund against an invoice."""
    repository.insert_refund(cursor, invoice_id, amount_cents)
