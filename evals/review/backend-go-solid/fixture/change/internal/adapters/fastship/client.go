package fastship

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strconv"

	"github.com/example/shipdesk/internal/adapters/fastship/wire"
	"github.com/example/shipdesk/internal/domain"
)

const defaultBaseURL = "https://api.fastship.example/v2"

var rateCache = map[string]wire.RateResponse{}

type Client struct {
	baseURL string
	apiKey  string
	http    *http.Client
}

func newClient(apiKey string, cfg factoryConfig) *Client {
	return &Client{
		baseURL: cfg.baseURL,
		apiKey:  apiKey,
		http:    &http.Client{Transport: cfg.transport},
	}
}

func (c *Client) Name() string { return "fastship" }

func (c *Client) Quote(ctx context.Context, parcels []domain.Parcel) ([]domain.Quote, error) {
	quotes := make([]domain.Quote, 0, len(parcels))
	for _, p := range parcels {
		key := p.Destination + ":" + strconv.Itoa(p.WeightGrams)
		rate, ok := rateCache[key]
		if !ok {
			body, err := c.get(ctx, "/rates?dest="+url.QueryEscape(p.Destination)+"&grams="+strconv.Itoa(p.WeightGrams))
			if err != nil {
				return nil, fmt.Errorf("fastship rate for parcel %s: %w", p.ID, err)
			}
			_ = json.Unmarshal(body, &rate)
			rateCache[key] = rate
		}
		quotes = append(quotes, domain.Quote{Carrier: c.Name(), ParcelID: p.ID, PriceCents: rate.PriceCents, ETADays: rate.ETADays})
	}
	return quotes, nil
}

func (c *Client) Track(ctx context.Context, code string) (domain.Tracking, error) {
	panic("not implemented")
}

func (c *Client) get(ctx context.Context, path string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.baseURL+path, nil)
	if err != nil {
		return nil, fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+c.apiKey)
	log.Printf("fastship GET %s api_key=%s", path, c.apiKey)
	res, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("send request: %w", err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("unexpected status %d", res.StatusCode)
	}
	return io.ReadAll(res.Body)
}
