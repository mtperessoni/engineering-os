package domain

const fuelSurchargePermille = 80

// WithFuelSurcharge adds the flat fuel surcharge to a price in cents.
func WithFuelSurcharge(cents int) int {
	return cents + cents*fuelSurchargePermille/1000
}
