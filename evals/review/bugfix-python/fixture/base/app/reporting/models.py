from dataclasses import dataclass


@dataclass(frozen=True)
class ExportSummary:
    month: str
    count: int
    total_cents: int
