package mail

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"testing"
)

func TestSendPasswordResetWithoutSMTP(t *testing.T) {
	var output bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&output, nil))
	config := Config{ClientURL: "http://127.0.0.1:3000"}
	ctx := context.Background()

	if err := New(config, logger).SendPasswordReset(ctx, "user@example.com", "User", "test+token"); !errors.Is(err, ErrNotConfigured) {
		t.Fatalf("expected email configuration error, got %v", err)
	}
	if output.Len() != 0 {
		t.Fatal("reset link was logged with development logging disabled")
	}

	config.LogLinks = true
	if err := New(config, logger).SendPasswordReset(ctx, "user@example.com", "User", "test+token"); err != nil {
		t.Fatalf("expected development link delivery to succeed, got %v", err)
	}
	var entry struct {
		Kind string `json:"kind"`
		URL  string `json:"url"`
	}
	if err := json.Unmarshal(output.Bytes(), &entry); err != nil {
		t.Fatalf("expected a JSON log entry, got %v", err)
	}
	if entry.Kind != "reset-password" || entry.URL != "http://127.0.0.1:3000/reset-password?token=test%2Btoken" {
		t.Fatal("expected the development log to contain the usable reset URL")
	}
}
