# SHOP-91 Cart total too low when a discounted item has a quantity above 1

Ticket text, word for word:

> A customer put 3 mugs (12.00 each, 10 % off this week) and 1 notebook (5.00) in the cart. The cart total showed 15.80. It should be 37.40. Without the discount the total is right.

- STEP-1: add 3 × MUG (unit price 12.00, discount 10 %) to the cart.
- STEP-2: add 1 × NOTEBOOK (unit price 5.00, no discount).
- STEP-3: open the cart.
- OBS-1: the cart total reads 15.80; expected 37.40.
