from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class Invoice:
    id: int
    customer_id: int
    amount: int
    status: str
    created_at: datetime
