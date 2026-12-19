//go:build mobileintegration

package api

import (
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

// Run the actual native client's transport against the production handlers.
// Every suite owns its own server and limiter, using the existing test mailer.
func TestMobileClient(t *testing.T) {
	database, err := url.Parse(os.Getenv("TEST_DATABASE_URL"))
	if err != nil || (database.Hostname() != "127.0.0.1" && database.Hostname() != "localhost" && database.Hostname() != "::1") || database.Query().Has("host") {
		t.Fatal("set TEST_DATABASE_URL to a disposable local PostgreSQL database")
	}
	for _, name := range []string{"local-api", "session", "board", "notes", "conflict"} {
		t.Run(name, func(t *testing.T) {
			h := newHarness(t)
			endpoint, err := url.Parse(h.srv.URL)
			if err != nil {
				t.Fatal(err)
			}
			cmd := exec.Command("node", "--test", "scripts/"+name+".test.mjs")
			cmd.Dir = filepath.Join("..", "..", "..", "apps", "mobile")
			cmd.Env = []string{"PATH=" + os.Getenv("PATH"), "TEST_API_PORT=" + endpoint.Port()}
			if out, err := cmd.CombinedOutput(); err != nil {
				t.Fatalf("%v\n%s", err, out)
			}
		})
	}
}
