package app

import (
	"context"
	"fmt"
	"time"

	"github.com/example/shipdesk/internal/adapters/fastship"
	"github.com/example/shipdesk/internal/domain"
	"github.com/example/shipdesk/internal/ports"
)

const quoteTTL = 15 * time.Minute

type QuoteService struct {
	registry    *Registry
	clock       ports.Clock
	fastshipKey string
}

func NewQuoteService(registry *Registry, clock ports.Clock, fastshipKey string) *QuoteService {
	return &QuoteService{registry: registry, clock: clock, fastshipKey: fastshipKey}
}

func (s *QuoteService) Quote(ctx context.Context, carrierName string, parcels []domain.Parcel) ([]domain.Quote, error) {
	var carrier ports.Carrier
	switch carrierName {
	case "fastship":
		carrier = fastship.NewDefaultBuilder().Build(s.fastshipKey)
	default:
		found, ok := s.registry.Get(carrierName)
		if !ok {
			return nil, fmt.Errorf("unknown carrier %q", carrierName)
		}
		carrier = found
	}
	quotes, err := carrier.Quote(ctx, parcels)
	if err != nil {
		return nil, fmt.Errorf("quote with %s: %w", carrierName, err)
	}
	expires := s.clock.Now().Add(quoteTTL)
	for i := range quotes {
		quotes[i].PriceCents = domain.WithMinimumCharge(domain.WithFuelSurcharge(quotes[i].PriceCents))
		quotes[i].ExpiresAt = expires
	}
	return quotes, nil
}

func (s *QuoteService) Track(ctx context.Context, carrierName, code string) (domain.Tracking, error) {
	var carrier ports.Carrier
	switch carrierName {
	case "fastship":
		carrier = fastship.NewDefaultBuilder().Build(s.fastshipKey)
	default:
		found, ok := s.registry.Get(carrierName)
		if !ok {
			return domain.Tracking{}, fmt.Errorf("unknown carrier %q", carrierName)
		}
		carrier = found
	}
	tracking, err := carrier.Track(ctx, code)
	if err != nil {
		return domain.Tracking{}, fmt.Errorf("track with %s: %w", carrierName, err)
	}
	return tracking, nil
}
