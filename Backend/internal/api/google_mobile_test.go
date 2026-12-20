package api

import (
	"context"
	"errors"
	"testing"
)

type nativeGoogleStub struct {
	GoogleClient
	profile GoogleProfile
}

func (g nativeGoogleStub) VerifyToken(_ context.Context, token string) (*GoogleProfile, error) {
	if token != "test.google.identity" {
		return nil, errors.New("invalid test identity")
	}
	return &g.profile, nil
}
func TestIntegrationGoogleNative(t *testing.T) {
	h := newHarness(t)
	owner := h.register("mobile-google")
	id := newID()
	email := id + "@example.com"
	h.api.googleClient = nativeGoogleStub{profile: GoogleProfile{Sub: id, Email: email}}
	body := map[string]any{"googleId": id, "googleEmail": email, "email": email}
	h.expect(h.do("POST", "/api/auth/google/link", owner, body), 400, "require proof")
	body["googleToken"] = "invalid.test.token"
	h.expect(h.do("POST", "/api/auth/google/link", owner, body), 403, "reject invalid proof")
	body["googleToken"] = "test.google.identity"
	h.expect(h.do("POST", "/api/auth/google/link", owner, body), 200, "link identity")
	login := h.expect(h.do("POST", "/api/auth/google/register-login", "", body), 200, "native sign in")
	access := str(login.body, "data", "tokens", "accessToken")
	if access == "" {
		t.Fatal("missing session")
	}
	h.expect(h.do("DELETE", "/api/auth/google/unlink", access, nil), 200, "unlink")
}
