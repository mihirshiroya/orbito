package config

import (
	"strings"
	"testing"
)

func TestNeonMode(t *testing.T) {
	t.Setenv("DESKTOP_MODE", "false")
	t.Setenv("JWT_SECRET", "test")
	t.Setenv("JWT_REFRESH_SECRET", "test2")
	t.Setenv("DATABASE_URL", "postgres://localhost/local")
	t.Setenv("REDIS_URL", "redis://localhost")
	t.Setenv("AUTO_MIGRATE", "true")
	t.Setenv("NEON_DATABASE_URL", "")
	t.Setenv("ORBITO_DATABASE_MODE", "neon")
	if _, err := Load(); err == nil {
		t.Fatal("must not fall back to local")
	}
	t.Setenv("NEON_DATABASE_URL", "postgresql://example.neon.tech/orbito?sslmode=require&channel_binding=require")
	c, err := Load()
	if err != nil || c.AutoMigrate || c.RedisURL != "" || !strings.Contains(c.DatabaseURL, "example.neon.tech/orbito?channel_binding=require&sslmode=verify-full") {
		t.Fatalf("bad shared config: %v", err)
	}
	t.Setenv("ORBITO_DATABASE_MODE", "")
	c, err = Load()
	if err != nil || !c.AutoMigrate || c.RedisURL == "" || c.DatabaseURL != "postgres://localhost/local" {
		t.Fatal("unexpected default configuration")
	}
}

func TestRejectConnectionOverrides(t *testing.T) {
	for _, raw := range []string{"postgres://host.example/orbito", "postgres://host.neon.tech/orbito?host=localhost", "postgres://localhost,host.neon.tech/orbito", "postgres://host.neon.tech/orbito?service=other"} {
		if _, err := NeonURL(raw); err == nil {
			t.Error("accepted an unsafe destination")
		}
	}
}
