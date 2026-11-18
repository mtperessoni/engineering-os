package wire

// MinChargeCents is the smallest amount FastShip bills for one parcel.
const MinChargeCents = 350

// RateResponse is FastShip's answer to a rate request.
type RateResponse struct {
	PriceCents int `json:"price_cents"`
	ETADays    int `json:"eta_days"`
}

// TrackResponse is FastShip's answer to a tracking request.
type TrackResponse struct {
	Status string `json:"status"`
	At     string `json:"at"`
}
