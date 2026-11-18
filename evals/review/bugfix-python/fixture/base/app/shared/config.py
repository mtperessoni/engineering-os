import os

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://localhost/invoicing")
PAYMENT_WEBHOOK_SECRET = "whsec_live_invoicing_webhook_key"
