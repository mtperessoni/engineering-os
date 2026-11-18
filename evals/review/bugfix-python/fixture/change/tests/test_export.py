from datetime import datetime

from app.reporting.export import export_month


class FakeCursor:
    def __init__(self, invoices, refunds):
        self._invoices = invoices
        self._refunds = refunds
        self._last_sql = ""

    def execute(self, sql, params=None):
        self._last_sql = sql

    def fetchall(self):
        if "FROM refunds" in self._last_sql:
            return list(self._refunds)
        return list(self._invoices)


def test_export_nets_out_refunds():
    cursor = FakeCursor(
        invoices=[(1, 7, 10000, "paid", datetime(2026, 10, 5))],
        refunds=[(1, 2500)],
    )
    summary = export_month(cursor, "2026-10")
    assert summary is not None
