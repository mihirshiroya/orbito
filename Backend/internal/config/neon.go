package config

import (
	"errors"
	"net/url"
	"strings"
)

// NeonURL is shared by the import command and the web server. Never fall
// back to a local database if the shared database was requested.
func NeonURL(raw string) (string, error) {
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "postgresql" && u.Scheme != "postgres") ||
		strings.ContainsAny(u.Hostname(), ",/") || !strings.HasSuffix(strings.ToLower(u.Hostname()), ".neon.tech") || len(u.Path) < 2 {
		return "", errors.New("NEON_DATABASE_URL must point to a named Neon PostgreSQL database")
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil {
		return "", errors.New("invalid Neon connection options")
	}
	for key := range q {
		switch key {
		case "sslmode", "channel_binding", "connect_timeout", "application_name":
		default:
			return "", errors.New("use a standard Neon URL without connection overrides")
		}
	}
	q.Set("sslmode", "verify-full")
	u.RawQuery = q.Encode()
	return u.String(), nil
}
