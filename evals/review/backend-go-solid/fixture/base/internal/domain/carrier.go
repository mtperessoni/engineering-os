package domain

import "time"

// Parcel is one package to be shipped.
type Parcel struct {
	ID          string
	WeightGrams int
	Destination string
}

// Quote is a carrier's price offer for one parcel.
type Quote struct {
	Carrier    string
	ParcelID   string
	PriceCents int
	ETADays    int
	ExpiresAt  time.Time
}

// Tracking is the last known state of a shipment.
type Tracking struct {
	Carrier string
	Code    string
	Status  string
	At      time.Time
}

// Carrier describes a carrier the business works with.
type Carrier struct {
	Name        string
	DisplayName string
}
