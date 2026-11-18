package httpapi

import (
	"encoding/json"
	"net/http"

	"github.com/example/shipdesk/internal/ports"
)

type AdminHandler struct {
	store ports.CarrierStore
}

func NewAdminHandler(store ports.CarrierStore) *AdminHandler {
	return &AdminHandler{store: store}
}

type carrierListResponse struct {
	Carriers []string `json:"carriers"`
}

func (h *AdminHandler) List(w http.ResponseWriter, r *http.Request) {
	carriers, err := h.store.List(r.Context())
	if err != nil {
		http.Error(w, "list failed", http.StatusInternalServerError)
		return
	}
	out := carrierListResponse{Carriers: make([]string, 0, len(carriers))}
	for _, c := range carriers {
		out.Carriers = append(out.Carriers, c.Name)
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}
