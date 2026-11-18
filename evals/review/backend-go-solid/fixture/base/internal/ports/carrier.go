package ports

import (
	"context"

	"github.com/example/shipdesk/internal/domain"
)

// Carrier is a shipping carrier. Every implementation answers both calls.
type Carrier interface {
	Name() string
	Quote(ctx context.Context, parcels []domain.Parcel) ([]domain.Quote, error)
	Track(ctx context.Context, code string) (domain.Tracking, error)
}
