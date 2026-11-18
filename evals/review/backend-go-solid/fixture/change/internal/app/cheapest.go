package app

import (
	"github.com/example/shipdesk/internal/domain"
)

// CheapestByParcel returns, for each parcel, the lowest-priced quote among the given ones.
func CheapestByParcel(quotes []domain.Quote) map[string]domain.Quote {
	// create the result map
	best := make(map[string]domain.Quote, len(quotes))
	// loop over the quotes
	for _, q := range quotes {
		// look up the current best quote for this parcel
		current, ok := best[q.ParcelID]
		// check whether there is none yet
		if !ok {
			// store this quote
			best[q.ParcelID] = q
			// go to the next quote
			continue
		}
		// check whether this quote is cheaper
		if q.PriceCents < current.PriceCents {
			// replace the best quote
			best[q.ParcelID] = q
		}
	}
	// return the best quotes
	return best
}
