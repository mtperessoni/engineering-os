# PRD-002 Product discovery

> Load this when you work on how a buyer finds a product (search, category, filters) and sees its page.

status: in-review
owner: owner · approver: owner (not yet) · reviewed: 2026-11-17 · vision: ../../vision.md · TRD: none yet (../../trds/TRD-002-product-discovery/README.md)

## Problem and evidence

A buyer who cannot find a product by what it is, what it costs or which group it belongs to leaves before buying. Evidence: the owner's narration of 2026-11-17 (search by text and category, filters, product page); no usage data (`assumed` that search is the main way in).

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Buyer (signed in or not) | searches, picks a category, sets a price range, opens a product | a list of matching products and a page to decide on |

Journey: 1. Search by text or category 2. Narrow by filters 3. Open the product page

## Goals and metrics

| Goal | Metric (a number, a threshold or an observable state) |
|---|---|
| Search feels immediate | first page of results in under 2 seconds for 95 % of searches on a catalog of up to 10,000 products (assumed) |
| A buyer reaches a product page quickly | a product page opens in at most 3 clicks from the home page (assumed) |

## Non-goals

| Not doing | Why |
|---|---|
| Personalized recommendations | no data exists at launch; not narrated |
| Filter by rating in the first release | it needs reviews, a planned context; the row exists with phase `next` |
| Search by seller location or delivery time | not narrated; freight is per shop |

## Requirements

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-002.1 | When a buyer enters text in the search box, the system shall list published products whose title, description or shop name match it, most relevant first. | Given a published "caneca azul", When the buyer searches "caneca", Then it is listed; an unpublished one is not | skeleton | narration: "buscam por texto" |
| REQ-002.2 | When a buyer chooses a category, the system shall list the published products in it. | Given 3 products in "Cerâmica", When the buyer picks it, Then exactly those 3 are listed | skeleton | narration: "por categoria" |
| REQ-002.3 | When a buyer sets a price range, the system shall keep only products with a price inside it. | Given products at R$ 20 and R$ 80, When the range is 10 to 50, Then only R$ 20 is listed | skeleton | narration: "filtram por preço" |
| REQ-002.4 | When a buyer combines text, category and price range, the system shall list only products that match all of them. | Given the 3 filters set, Then every result matches each filter | skeleton | assumed |
| REQ-002.5 | If a search matches no product, then the system shall say so and offer to clear the filters. | Given a search for "zzzz", Then the page says nothing matched and offers "clear filters" | skeleton | assumed |
| REQ-002.6 | When a buyer opens a product, the system shall show its photos, price, description, variations with their availability, and the shop name linked to the shop page. | Given a published product, When it is opened, Then each of those items is visible | skeleton | narration: "veem a página do produto" |
| REQ-002.7 | When a buyer picks a size and a color on the product page, the system shall show whether that combination is available. | Given blue-M has stock 0, When it is picked, Then it shows sold out | skeleton | assumed |
| REQ-002.8 | When a search returns more than 24 products, the system shall show them 24 per page. | Given 50 matches, Then page 1 shows 24 and a link leads to page 2 | skeleton | assumed |
| REQ-002.9 | Where reviews exist, when a buyer sets a minimum rating, the system shall keep only products whose average rating is at least that value. | Given products rated 3.5 and 4.6, When the minimum is 4, Then only 4.6 is listed | next | narration: "filtram por ... avaliação" |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | In what order are results listed? | REQ-002.1 | owner | 2026-11-24 | Text relevance first, then most recently published |

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-17 | Discovery is its own PRD, apart from the catalog | different actor (buyer) and trigger; can be built in parallel |
| 2026-11-17 | The rating filter is kept as a `next` row | it depends on reviews, which are planned, not in the first release |

## Risks and assumptions

- All numbers in the goals are `assumed`; there is no traffic data.

## Dependencies

- PRD-001: published products, categories, prices, variations and stock.
- Planned reviews PRD: the rating that REQ-002.9 reads.
