package httpapi

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/example/shipdesk/internal/domain"
)

// Quoter is what the handlers need from the quoting use case.
type Quoter interface {
	Quote(ctx context.Context, carrier string, parcels []domain.Parcel) ([]domain.Quote, error)
	Track(ctx context.Context, carrier, code string) (domain.Tracking, error)
}

type Handler struct {
	quoter Quoter
}

func NewHandler(q Quoter) *Handler {
	return &Handler{quoter: q}
}

type quoteRequest struct {
	Carrier string `json:"carrier"`
	Parcels []struct {
		ID          string `json:"id"`
		WeightGrams int    `json:"weight_grams"`
		Destination string `json:"destination"`
	} `json:"parcels"`
}

type quoteResponse struct {
	Carrier    string `json:"carrier"`
	ParcelID   string `json:"parcel_id"`
	PriceCents int    `json:"price_cents"`
	ETADays    int    `json:"eta_days"`
}

func (h *Handler) Quote(w http.ResponseWriter, r *http.Request) {
	var req quoteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid body", http.StatusBadRequest)
		return
	}
	parcels := make([]domain.Parcel, 0, len(req.Parcels))
	for _, p := range req.Parcels {
		parcels = append(parcels, domain.Parcel{ID: p.ID, WeightGrams: p.WeightGrams, Destination: p.Destination})
	}
	quotes, err := h.quoter.Quote(r.Context(), req.Carrier, parcels)
	if err != nil {
		http.Error(w, "quote failed", http.StatusBadGateway)
		return
	}
	out := make([]quoteResponse, 0, len(quotes))
	for _, q := range quotes {
		out = append(out, quoteResponse{Carrier: q.Carrier, ParcelID: q.ParcelID, PriceCents: q.PriceCents, ETADays: q.ETADays})
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}
