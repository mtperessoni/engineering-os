package fastship

import (
	"net/http"

	"github.com/example/shipdesk/internal/ports"
)

type factoryConfig struct {
	baseURL   string
	retries   int
	transport http.RoundTripper
}

type Option func(*factoryConfig)

func WithBaseURL(u string) Option { return func(c *factoryConfig) { c.baseURL = u } }

func WithRetries(n int) Option { return func(c *factoryConfig) { c.retries = n } }

func WithTransport(t http.RoundTripper) Option { return func(c *factoryConfig) { c.transport = t } }

type CarrierFactoryBuilder[C ports.Carrier] struct {
	newCarrier func(apiKey string, cfg factoryConfig) C
	cfg        factoryConfig
}

func NewCarrierFactoryBuilder[C ports.Carrier](newCarrier func(string, factoryConfig) C, opts ...Option) *CarrierFactoryBuilder[C] {
	cfg := factoryConfig{baseURL: defaultBaseURL}
	for _, opt := range opts {
		opt(&cfg)
	}
	return &CarrierFactoryBuilder[C]{newCarrier: newCarrier, cfg: cfg}
}

func (b *CarrierFactoryBuilder[C]) Build(apiKey string) C {
	return b.newCarrier(apiKey, b.cfg)
}

func NewDefaultBuilder() *CarrierFactoryBuilder[*Client] {
	return NewCarrierFactoryBuilder(newClient)
}
