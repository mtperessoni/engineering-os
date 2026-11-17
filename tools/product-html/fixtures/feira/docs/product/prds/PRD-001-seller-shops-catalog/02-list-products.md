# PRD-001 Seller shops and catalog · 02 List products

> Load this when you build or change product listing, photos, variations, stock or publishing. Read with ./README.md (non-goals, rows across steps, open questions).

Scenario: a seller adds a ceramic mug in two sizes and three colors, with photos and a quantity for each combination.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-001.4 | When a seller submits a product with title, description, category, price, weight, dimensions and at least one photo, the system shall publish it on the shop page. | Given a complete form, When it is submitted, Then the product appears on the shop page; Given no photo, Then it is rejected | skeleton | narration: "cadastram produtos com fotos, preço"; weight and dimensions assumed |
| REQ-001.5 | The system shall accept up to 8 photos per product, each JPEG or PNG up to 5 MB. | Given 8 valid photos, Then all are saved; Given a 9th, Then it is refused with the limit | skeleton | assumed |
| REQ-001.6 | If a photo is too large or of an unsupported type, then the system shall reject that photo with the reason and keep the other fields. | Given a 7 MB photo, When it is uploaded, Then the photo is rejected and the title and price remain | skeleton | assumed |
| REQ-001.7 | When a seller adds variations to a product, the system shall store each size and color combination with its own stock quantity. | Given sizes P, M and colors blue, red, When 6 combinations are saved, Then each shows its own quantity | skeleton | narration: "variações (tamanho, cor)" |
| REQ-001.8 | When a seller changes the stock of a product or variation, the system shall use the new quantity for the next purchase. | Given stock 5 is changed to 2, When a buyer adds 3, Then it is refused (see PRD-003) | skeleton | narration: "estoque" |
| REQ-001.9 | If the stock of a variation reaches zero, then the system shall mark it sold out and block adding it to a cart. | Given variation stock 0, When a buyer opens the product, Then it is marked sold out and cannot be added | skeleton | narration: "estoque"; the block is assumed |
| REQ-001.10 | When a seller unpublishes a product, the system shall remove it from search and from its page for buyers. | Given a published product, When it is unpublished, Then a search for its title does not list it | skeleton | assumed |
| REQ-001.11 | When a seller opens the product list, the system shall show each product's status, price and total stock. | Given 3 products, When the seller opens the list, Then 3 rows show status, price and stock | skeleton | assumed |
