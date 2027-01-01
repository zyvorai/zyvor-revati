// Copyright 2027 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestDemoIsOptInAndNothingHasADefaultSecret(t *testing.T) {
	for _, k := range []string{"REVATI_DEMO", "REVATI_DEMO_PASSWORD", "REVATI_JWT_SECRET"} {
		t.Setenv(k, "")
	}
	c := Load()
	if c.Demo || c.DemoPassword != "" || c.JWTSecret != "" {
		t.Fatalf("demo=%v password=%q jwt=%q", c.Demo, c.DemoPassword, c.JWTSecret)
	}
}

func TestResolveSecretsGeneratesOnceAndKeeps(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "state")
	a, b := Config{Demo: true}, Config{Demo: true}
	got, err := ResolveSecrets(&a, dir)
	if err != nil || len(got) != 2 || !got[0].New || !got[1].New {
		t.Fatalf("first: %+v %v", got, err)
	}
	got, err = ResolveSecrets(&b, dir)
	if err != nil || got[0].New || got[1].New {
		t.Fatalf("second: %+v %v", got, err)
	}
	if len(a.JWTSecret) != 48 || a.JWTSecret == a.DemoPassword || a.JWTSecret != b.JWTSecret || a.DemoPassword != b.DemoPassword {
		t.Fatalf("not generated and kept: %+v %+v", a, b)
	}
	st, err := os.Stat(got[0].File)
	if err != nil || st.Mode().Perm() != 0o600 {
		t.Fatalf("file: %v %v", st, err)
	}
}

func TestResolveSecretsKeepsConfiguredAndReplacesPublished(t *testing.T) {
	c := Config{Demo: true, DemoPassword: "demo", JWTSecret: "my-own-key"}
	got, err := ResolveSecrets(&c, filepath.Join(t.TempDir(), "s"))
	if err != nil || len(got) != 0 || c.DemoPassword != "demo" || c.JWTSecret != "my-own-key" {
		t.Fatalf("%+v %+v %v", c, got, err)
	}
	for secret := range publishedJWTSecrets {
		c := Config{JWTSecret: secret}
		if _, err := ResolveSecrets(&c, t.TempDir()); err != nil || c.JWTSecret == secret || c.DemoPassword != "" {
			t.Fatalf("%q: %+v %v", secret, c, err)
		}
	}
}

func TestResolveSecretsUnwritableStateStaysRandom(t *testing.T) {
	blocker := filepath.Join(t.TempDir(), "file")
	if err := os.WriteFile(blocker, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	c := Config{Demo: true}
	got, err := ResolveSecrets(&c, blocker)
	if err == nil || got[0].File != "" || len(c.JWTSecret) != 48 || len(c.DemoPassword) != 48 {
		t.Fatalf("%+v %+v %v", c, got, err)
	}
}
