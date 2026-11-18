# Exploration BUG-4
- Path: Reports > Monthly; Export CSV with the export request answered 503 by the runner: the page body empties, no alert.
- Selectors: link Monthly, button Export CSV, role alert (absent).
- Requests: GET /api/reports/monthly/export (forced 503).
