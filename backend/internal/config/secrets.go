// Copyright 2026 Zyvor AI Labs
// SPDX-License-Identifier: LicenseRef-Zyvor-Production-2.0

package config

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// publishedJWTSecrets are signing keys that appear in this repository. Anyone
// can forge a token with one, so they count as unset.
var publishedJWTSecrets = map[string]bool{
	"change-me-in-production":                         true,
	"local-demo-only":                                 true,
	"__REVATI_JWT_SECRET__":                           true,
	"CHANGE_ME":                                       true,
	"replace-with-a-long-random-secret":               true,
	"replace-with-at-least-24-random-chars":           true,
	"replace-from-live-deploy-or-export-settings-env": true,
}

// PublishedJWTSecret reports whether s is a signing key from this repository.
func PublishedJWTSecret(s string) bool { return publishedJWTSecrets[strings.TrimSpace(s)] }

// GeneratedSecret describes a value ResolveSecrets had to fill in.
type GeneratedSecret struct {
	Name  string // environment variable that sets it
	Value string
	File  string // where it is kept; empty if it lasts for this process only
	New   bool
}

// RandomSecret returns 48 hexadecimal characters from the system CSPRNG.
func RandomSecret() string {
	b := make([]byte, 24)
	_, _ = rand.Read(b) // never returns an error
	return hex.EncodeToString(b)
}

// StateDir is where generated secrets are kept: REVATI_STATE_DIR, else a
// zyvor-revati folder in the user's configuration directory.
func StateDir() (string, error) {
	if d := os.Getenv("REVATI_STATE_DIR"); d != "" {
		return d, nil
	}
	base, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, "zyvor-revati"), nil
}

// ResolveSecrets fills the token signing key and, in demo mode, the demo
// password when they are unset. Configured values are left alone. A generated
// value is kept in dir; if that fails it is still random, and the error says
// why it will change on restart.
func ResolveSecrets(c *Config, dir string) ([]GeneratedSecret, error) {
	var out []GeneratedSecret
	var errs []error
	fill := func(value *string, env, name string) {
		g := GeneratedSecret{Name: env, New: true}
		file := filepath.Join(dir, name)
		kept, created, err := keepSecret(file)
		if err != nil {
			errs = append(errs, err)
			g.Value = RandomSecret()
		} else {
			g.Value, g.File, g.New = kept, file, created
		}
		*value = g.Value
		out = append(out, g)
	}
	if c.JWTSecret == "" || PublishedJWTSecret(c.JWTSecret) {
		fill(&c.JWTSecret, "REVATI_JWT_SECRET", "jwt-secret")
	}
	if c.Demo && c.DemoPassword == "" {
		fill(&c.DemoPassword, "REVATI_DEMO_PASSWORD", "demo-password")
	}
	return out, errors.Join(errs...)
}

func keepSecret(file string) (value string, created bool, err error) {
	if !filepath.IsAbs(file) {
		return "", false, fmt.Errorf("state directory is not an absolute path: %q", filepath.Dir(file))
	}
	if err := os.MkdirAll(filepath.Dir(file), 0o700); err != nil {
		return "", false, err
	}
	f, err := os.OpenFile(file, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	switch {
	case err == nil:
		value = RandomSecret()
		_, werr := f.WriteString(value + "\n")
		if err := errors.Join(werr, f.Close()); err != nil {
			_ = os.Remove(file)
			return "", false, err
		}
		return value, true, nil
	case !errors.Is(err, fs.ErrExist):
		return "", false, err
	}
	b, err := os.ReadFile(file)
	if err != nil {
		return "", false, err
	}
	if value = strings.TrimSpace(string(b)); value == "" {
		return "", false, fmt.Errorf("%s is empty; delete it to generate a new value", file)
	}
	return value, false, nil
}
