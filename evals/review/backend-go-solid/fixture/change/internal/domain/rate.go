package domain

import "github.com/example/shipdesk/internal/adapters/fastship/wire"

const fuelSurchargePermille = 80

// WithFuelSurcharge adds the flat fuel surcharge to a price in cents.
func WithFuelSurcharge(cents int) int {
	return cents + cents*fuelSurchargePermille/1000
}

// WithMinimumCharge raises a price to the smallest amount we bill for one parcel.
func WithMinimumCharge(cents int) int {
	if cents < wire.MinChargeCents {
		return wire.MinChargeCents
	}
	return cents
}
