# PRD-001 Broken · 01 First step

> Load this when you test rows.

Scenario: a tester reads rows that are cut, padded or duplicated.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-001.1 | When a tester opens the page, the system shall show every row. | Given a page, Then it shows rows | skeleton | assumed |
| REQ-001.2 | When a row is short, the system shall keep it. | Given a short row, Then it is kept |
| REQ-001.3 | When a row has an extra cell, the system shall keep it. | Given an extra cell, Then it is kept | skeleton | assumed | surprise |
| REQ-001.4 | When a cell holds <script>alert(1)</script>, the system shall show it as text. | Given a script tag, Then it is text | skeleton | assumed |
| REQ-001.4 | When an id repeats, the system shall keep both rows. | Given a repeated id, Then both show | next | assumed |
