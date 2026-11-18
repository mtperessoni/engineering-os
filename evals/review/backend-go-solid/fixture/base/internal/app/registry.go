package app

import "github.com/example/shipdesk/internal/ports"

// Registry holds every carrier the service can use, by name.
type Registry struct {
	carriers map[string]ports.Carrier
}

func NewRegistry(carriers ...ports.Carrier) *Registry {
	r := &Registry{carriers: make(map[string]ports.Carrier, len(carriers))}
	for _, c := range carriers {
		r.carriers[c.Name()] = c
	}
	return r
}

func (r *Registry) Get(name string) (ports.Carrier, bool) {
	c, ok := r.carriers[name]
	return c, ok
}
