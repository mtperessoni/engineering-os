package postgres

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/example/shipdesk/internal/domain"
	"github.com/example/shipdesk/internal/ports"
)

type CarrierStore struct {
	db *sql.DB
}

func NewCarrierStore(db *sql.DB) *CarrierStore {
	return &CarrierStore{db: db}
}

func (s *CarrierStore) List(ctx context.Context) ([]domain.Carrier, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT code, display_name FROM carriers ORDER BY code`)
	if err != nil {
		return nil, fmt.Errorf("list carriers: %w", err)
	}
	defer rows.Close()
	var out []domain.Carrier
	for rows.Next() {
		var c domain.Carrier
		if err := rows.Scan(&c.Name, &c.DisplayName); err != nil {
			return nil, fmt.Errorf("scan carrier: %w", err)
		}
		out = append(out, c)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("list carriers: %w", err)
	}
	return out, nil
}

func (s *CarrierStore) SetEnabled(ctx context.Context, name string, enabled bool) (domain.Carrier, error) {
	var c domain.Carrier
	err := s.db.QueryRowContext(ctx,
		`UPDATE carriers SET enabled = $2 WHERE code = $1 RETURNING code, display_name`,
		name, enabled,
	).Scan(&c.Name, &c.DisplayName)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Carrier{}, ports.ErrCarrierNotFound
	}
	if err != nil {
		return domain.Carrier{}, fmt.Errorf("set carrier %s enabled: %w", name, err)
	}
	return c, nil
}
