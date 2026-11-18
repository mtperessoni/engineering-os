package httpapi

import (
	"encoding/json"
	"errors"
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

type toggleRequest struct {
	Enabled bool `json:"enabled"`
}

type carrierStateResponse struct {
	Name        string `json:"name"`
	DisplayName string `json:"display_name"`
	Enabled     bool   `json:"enabled"`
}

func (h *AdminHandler) Toggle(w http.ResponseWriter, r *http.Request) {
	var req toggleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid body", http.StatusBadRequest)
		return
	}
	carrier, err := h.store.SetEnabled(r.Context(), r.PathValue("name"), req.Enabled)
	if errors.Is(err, ports.ErrCarrierNotFound) {
		http.Error(w, "carrier not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "toggle failed", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(carrierStateResponse{Name: carrier.Name, DisplayName: carrier.DisplayName, Enabled: req.Enabled})
}
