import json

from fastapi import APIRouter, HTTPException, Request

from app.payments.webhooks import handle_event, verify_signature
from app.shared.db import get_connection

router = APIRouter()


@router.post("/payments/webhook")
async def receive_webhook(request: Request):
    body = await request.body()
    if not verify_signature(body, request.headers.get("X-Signature", "")):
        raise HTTPException(status_code=400, detail="invalid signature")
    conn = get_connection()
    try:
        result = handle_event(conn.cursor(), json.loads(body))
        conn.commit()
    finally:
        conn.close()
    return result
