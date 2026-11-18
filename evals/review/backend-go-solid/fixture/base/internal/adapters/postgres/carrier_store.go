package postgres

import (
	"context"
	"database/sql"
	"fmt"

	"github.com/example/shipdesk/internal/domain"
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
