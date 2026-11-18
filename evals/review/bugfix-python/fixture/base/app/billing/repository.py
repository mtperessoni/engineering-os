from app.billing.models import Invoice


def _to_invoice(row):
    return Invoice(
        id=row[0],
        customer_id=row[1],
        amount=row[2],
        status=row[3],
        created_at=row[4],
    )


def find_invoice(cursor, invoice_id):
    cursor.execute(
        "SELECT id, customer_id, amount_cents, status, created_at "
        "FROM invoices WHERE id = %s",
        (invoice_id,),
    )
    row = cursor.fetchone()
    return _to_invoice(row) if row else None


def all_invoices(cursor):
    cursor.execute(
        "SELECT id, customer_id, amount_cents, status, created_at "
        "FROM invoices ORDER BY created_at"
    )
    return [_to_invoice(row) for row in cursor.fetchall()]


def invoices_in_month(cursor, month):
    cursor.execute(
        "SELECT id, customer_id, amount_cents, status, created_at "
        "FROM invoices WHERE to_char(created_at, 'YYYY-MM') = %s "
        "ORDER BY created_at",
        (month,),
    )
    return [_to_invoice(row) for row in cursor.fetchall()]


def set_status(cursor, invoice_id, status):
    cursor.execute(
        "UPDATE invoices SET status = %s WHERE id = %s",
        (status, invoice_id),
    )
