// Copyright 2027 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

package service

import (
	"testing"

	"github.com/zyvorai/zyvor-revati/backend/internal/domain"
)

func TestStoredPublishedSecretsDoNotOverrideTheEnvironment(t *testing.T) {
	env := domain.TenantSettings{DemoPassword: "generated", JWTSecret: "generated-key"}
	got := coalesce(env, domain.TenantSettings{DemoPassword: "demo", JWTSecret: "change-me-in-production"})
	if got.DemoPassword != "generated" || got.JWTSecret != "generated-key" {
		t.Fatalf("%q %q", got.DemoPassword, got.JWTSecret)
	}
	got = coalesce(env, domain.TenantSettings{DemoPassword: "chosen", JWTSecret: "chosen-key"})
	if got.DemoPassword != "chosen" || got.JWTSecret != "chosen-key" {
		t.Fatalf("configured values changed: %q %q", got.DemoPassword, got.JWTSecret)
	}
}
