// Copyright 2027 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

package httpapi

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/zyvorai/zyvor-revati/backend/internal/auth"
	"github.com/zyvorai/zyvor-revati/backend/internal/config"
	"github.com/zyvorai/zyvor-revati/backend/internal/domain"
	"github.com/zyvorai/zyvor-revati/backend/internal/service"
	"github.com/zyvorai/zyvor-revati/backend/internal/store/memory"
)

func authTestServer(t *testing.T, cfg config.Config) (*Server, func(method, path, bearer, body string) int) {
	t.Helper()
	st := memory.New()
	now := time.Now().UTC()
	if err := st.PutTenant(context.Background(), domain.Tenant{ID: "t1", Name: "t1", Status: "active", CreatedAt: now, UpdatedAt: now}); err != nil {
		t.Fatal(err)
	}
	cfg.Tenant = "t1"
	srv := New(cfg, service.New(st, nil, nil, nil, "topic"), nil)
	h := srv.Handler()
	return srv, func(method, path, bearer, body string) int {
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if bearer != "" {
			req.Header.Set("Authorization", "Bearer "+bearer)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec.Code
	}
}

func TestDemoTokenInTheURLGrantsNothing(t *testing.T) {
	for _, demo := range []bool{true, false} {
		_, call := authTestServer(t, config.Config{Demo: demo, DemoUser: "demo", DemoPassword: "pw", JWTSecret: "test-secret"})
		for _, path := range []string{"/v1/dashboard?token=demo-token", "/v1/events?token=demo-token"} {
			if got := call(http.MethodGet, path, "", ""); got != http.StatusUnauthorized {
				t.Errorf("demo=%v %s: %d", demo, path, got)
			}
		}
		if got := call(http.MethodPost, "/v1/events?token=demo-token", "", `{"type":"x"}`); got != http.StatusUnauthorized {
			t.Errorf("demo=%v post: %d", demo, got)
		}
	}
}

func TestEmptyPasswordsNeverSignIn(t *testing.T) {
	_, call := authTestServer(t, config.Config{Demo: true, DemoUser: "demo", SuperAdminUser: "root", JWTSecret: "test-secret"})
	for _, body := range []string{`{"username":"demo","password":""}`, `{"username":"demo","password":"demo"}`, `{"username":"root","password":""}`} {
		if got := call(http.MethodPost, "/v1/auth/login", "", body); got != http.StatusUnauthorized {
			t.Errorf("%s: %d", body, got)
		}
	}
}

// forge signs an admin token the way anyone who knows key could.
func forge(key string) string {
	enc := base64.RawURLEncoding.EncodeToString
	payload := fmt.Sprintf(`{"sub":"x","tenant":"t1","role":%q,"exp":%d}`, auth.RoleAdmin, time.Now().Add(time.Hour).Unix())
	unsigned := enc([]byte(`{"alg":"HS256","typ":"JWT"}`)) + "." + enc([]byte(payload))
	mac := hmac.New(sha256.New, []byte(key))
	mac.Write([]byte(unsigned))
	return unsigned + "." + enc(mac.Sum(nil))
}

func TestTokensSignedWithAPublishedOrEmptyKeyAreRejected(t *testing.T) {
	_, control := authTestServer(t, config.Config{JWTSecret: "test-secret"})
	if got := control(http.MethodGet, "/v1/policies", forge("test-secret"), ""); got != http.StatusOK {
		t.Fatalf("control token: %d", got)
	}
	for _, configured := range []string{"", "change-me-in-production"} {
		_, call := authTestServer(t, config.Config{JWTSecret: configured})
		forged := forge(configured)
		if got := call(http.MethodGet, "/v1/policies", forged, ""); got != http.StatusUnauthorized {
			t.Errorf("key %q: %d", configured, got)
		}
	}
}
