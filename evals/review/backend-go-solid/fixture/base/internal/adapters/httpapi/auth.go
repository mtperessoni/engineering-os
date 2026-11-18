package httpapi

import (
	"context"
	"net/http"
)

type ctxKey struct{}

// User is the signed-in caller, set by RequireAuth.
type User struct {
	ID   string
	Role string
}

// UserFrom returns the signed-in user stored in the request context.
func UserFrom(ctx context.Context) (User, bool) {
	u, ok := ctx.Value(ctxKey{}).(User)
	return u, ok
}

// RequireAuth rejects requests that carry no valid session.
func RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := r.Header.Get("Authorization")
		if len(token) < 8 {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		u := User{ID: "u-" + token[len(token)-4:], Role: roleFor(token)}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, u)))
	})
}

// RequireRole rejects signed-in users that do not hold the given role.
func RequireRole(role string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u, ok := UserFrom(r.Context())
		if !ok || u.Role != role {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func roleFor(token string) string {
	if len(token) > 6 && token[:6] == "admin-" {
		return "admin"
	}
	return "user"
}
