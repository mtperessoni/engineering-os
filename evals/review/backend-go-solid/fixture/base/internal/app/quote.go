package app

import (
	"context"
	"fmt"

	"github.com/example/shipdesk/internal/domain"
)

type QuoteService struct {
	registry *Registry
}

func NewQuoteService(registry *Registry) *QuoteService {
	return &QuoteService{registry: registry}
}

func (s *QuoteService) Quote(ctx context.Context, carrierName string, parcels []domain.Parcel) ([]domain.Quote, error) {
	carrier, ok := s.registry.Get(carrierName)
	if !ok {
		return nil, fmt.Errorf("unknown carrier %q", carrierName)
	}
	quotes, err := carrier.Quote(ctx, parcels)
	if err != nil {
		return nil, fmt.Errorf("quote with %s: %w", carrierName, err)
	}
	for i := range quotes {
		quotes[i].PriceCents = domain.WithFuelSurcharge(quotes[i].PriceCents)
	}
	return quotes, nil
}

func (s *QuoteService) Track(ctx context.Context, carrierName, code string) (domain.Tracking, error) {
	carrier, ok := s.registry.Get(carrierName)
	if !ok {
		return domain.Tracking{}, fmt.Errorf("unknown carrier %q", carrierName)
	}
	tracking, err := carrier.Track(ctx, code)
	if err != nil {
		return domain.Tracking{}, fmt.Errorf("track with %s: %w", carrierName, err)
	}
	return tracking, nil
}
