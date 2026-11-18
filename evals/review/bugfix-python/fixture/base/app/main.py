from fastapi import FastAPI

from app.payments import router as payments_router
from app.reporting import router as reporting_router

app = FastAPI(title="Invoicing")
app.include_router(reporting_router)
app.include_router(payments_router)
