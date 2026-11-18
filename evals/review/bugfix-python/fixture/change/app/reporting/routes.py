from dataclasses import asdict

from fastapi import APIRouter

from app.reporting.export import export_month
from app.shared.db import get_connection

router = APIRouter()


@router.get("/reports/invoices/export")
def export_invoices(month: str):
    conn = get_connection()
    try:
        summary = export_month(conn.cursor(), month)
    finally:
        try:
            conn.close()
        except:
            pass
    return asdict(summary)
