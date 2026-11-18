package main

import (
	"database/sql"
	"log"
	"net/http"
	"os"
	"time"

	_ "github.com/lib/pq"

	"github.com/example/shipdesk/internal/adapters/httpapi"
	"github.com/example/shipdesk/internal/adapters/postgres"
	"github.com/example/shipdesk/internal/adapters/swiftpost"
	"github.com/example/shipdesk/internal/app"
)

type systemClock struct{}

func (systemClock) Now() time.Time { return time.Now() }

func main() {
	db, err := sql.Open("postgres", os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatalf("open database: %v", err)
	}
	defer db.Close()

	store := postgres.NewCarrierStore(db)
	registry := app.NewRegistry(
		swiftpost.NewClient(os.Getenv("SWIFTPOST_URL")),
	)
	quotes := app.NewQuoteService(registry, systemClock{}, os.Getenv("FASTSHIP_API_KEY"))

	handler := httpapi.NewHandler(quotes)
	admin := httpapi.NewAdminHandler(store)

	mux := http.NewServeMux()
	mux.Handle("POST /v1/quotes", httpapi.RequireAuth(http.HandlerFunc(handler.Quote)))
	mux.Handle("GET /v1/admin/carriers", httpapi.RequireAuth(httpapi.RequireRole("admin", http.HandlerFunc(admin.List))))
	mux.Handle("PUT /v1/admin/carriers/{name}/enabled", httpapi.RequireAuth(http.HandlerFunc(admin.Toggle)))

	srv := &http.Server{Addr: ":8080", Handler: mux}
	log.Printf("listening on %s", srv.Addr)
	log.Fatal(srv.ListenAndServe())
}
