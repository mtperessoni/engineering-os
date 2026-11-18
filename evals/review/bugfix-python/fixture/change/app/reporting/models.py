from dataclasses import dataclass, field


@dataclass(frozen=True)
class InvoiceRow:
    invoice_id: int
    customer_id: int
    amount_cents: int
    refunded_cents: int


@dataclass(frozen=True)
class ExportSummary:
    month: str
    count: int
    total_cents: int
    rows: list = field(default_factory=list)
