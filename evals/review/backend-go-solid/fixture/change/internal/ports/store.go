package ports

import (
	"context"
	"errors"

	"github.com/example/shipdesk/internal/domain"
)

// ErrCarrierNotFound is returned when no carrier has the given name.
var ErrCarrierNotFound = errors.New("carrier not found")

// CarrierStore persists the carriers the business works with.
type CarrierStore interface {
	List(ctx context.Context) ([]domain.Carrier, error)
	SetEnabled(ctx context.Context, name string, enabled bool) (domain.Carrier, error)
}
