package swiftpost

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/example/shipdesk/internal/domain"
)

type Client struct {
	baseURL string
	http    *http.Client
}

func NewClient(baseURL string) *Client {
	return &Client{baseURL: baseURL, http: &http.Client{Timeout: 5 * time.Second}}
}

func (c *Client) Name() string { return "swiftpost" }

type quoteRequest struct {
	Items []quoteItem `json:"items"`
}

type quoteItem struct {
	Ref         string `json:"ref"`
	Grams       int    `json:"grams"`
	Destination string `json:"destination"`
}

type quoteResponse struct {
	Offers []struct {
		Ref   string `json:"ref"`
		Cents int    `json:"cents"`
		Days  int    `json:"days"`
	} `json:"offers"`
}

// Quote prices all parcels with a single batch request.
func (c *Client) Quote(ctx context.Context, parcels []domain.Parcel) ([]domain.Quote, error) {
	req := quoteRequest{Items: make([]quoteItem, 0, len(parcels))}
	for _, p := range parcels {
		req.Items = append(req.Items, quoteItem{Ref: p.ID, Grams: p.WeightGrams, Destination: p.Destination})
	}
	var resp quoteResponse
	if err := c.post(ctx, "/quotes", req, &resp); err != nil {
		return nil, fmt.Errorf("swiftpost quote: %w", err)
	}
	quotes := make([]domain.Quote, 0, len(resp.Offers))
	for _, o := range resp.Offers {
		quotes = append(quotes, domain.Quote{Carrier: c.Name(), ParcelID: o.Ref, PriceCents: o.Cents, ETADays: o.Days})
	}
	return quotes, nil
}

type trackResponse struct {
	Status string    `json:"status"`
	At     time.Time `json:"at"`
}

func (c *Client) Track(ctx context.Context, code string) (domain.Tracking, error) {
	var resp trackResponse
	if err := c.post(ctx, "/track", map[string]string{"code": code}, &resp); err != nil {
		return domain.Tracking{}, fmt.Errorf("swiftpost track %s: %w", code, err)
	}
	return domain.Tracking{Carrier: c.Name(), Code: code, Status: resp.Status, At: resp.At}, nil
}

func (c *Client) post(ctx context.Context, path string, in, out any) error {
	body, err := json.Marshal(in)
	if err != nil {
		return fmt.Errorf("encode request: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+path, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("send request: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("unexpected status %d", res.StatusCode)
	}
	if err := json.NewDecoder(res.Body).Decode(out); err != nil {
		return fmt.Errorf("decode response: %w", err)
	}
	return nil
}
