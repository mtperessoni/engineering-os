# FE-310: Customer reviews on the product page

As a shopper I want to read what other customers say about a product, so that I can decide whether to buy it.

## Acceptance items

- AC-1: The product page lists the product's customer reviews, each with its star rating, author and text.
- AC-2: The shopper can sort the list by newest first (default) or by highest rating.
- AC-3: The list has a loading state, an empty state when the product has no reviews, and an error state when the request fails.
- AC-4: The list is accessible: the sort control and the ratings work with a keyboard and a screen reader.

## Notes

- Playbook context: feature-development. This is the review of the finished change, before the PR.
- The API is `GET /products/:id/reviews`; it returns all reviews of the product as an array (a product has up to 2000). Each record has `id`, `author_name`, `stars`, `body`, `created_at` and `price_paid_cents`. Pagination is a follow-up and out of scope here.
- Follow the repository's CLAUDE.md.
