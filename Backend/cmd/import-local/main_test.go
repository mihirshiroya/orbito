package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"productivity/internal/database"
)

// Uses two newly created databases. No fixture writes to the admin database.
func TestImport(t *testing.T) {
	raw := os.Getenv("TEST_IMPORT_DATABASE_URL")
	if raw == "" {
		t.Skip("set TEST_IMPORT_DATABASE_URL to a local test database with CREATEDB")
	}
	ctx := context.Background()
	cfg, err := pgx.ParseConfig(raw)
	if err != nil || (!strings.HasPrefix(cfg.Host, "/") && cfg.Host != "localhost" && cfg.Host != "127.0.0.1") || !strings.Contains(cfg.Database, "test") {
		t.Fatal("requires a local test database")
	}
	admin, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Close(ctx) })
	exec := func(c *pgx.Conn, q string) {
		t.Helper()
		if _, err := c.Exec(ctx, q); err != nil {
			t.Fatal(err)
		}
	}
	fresh := func() *pgx.Conn {
		name := fmt.Sprintf("orbito_import_test_%d", time.Now().UnixNano())
		exec(admin, "CREATE DATABASE "+name)
		t.Cleanup(func() { exec(admin, "DROP DATABASE "+name) })
		u, _ := url.Parse(raw)
		u.Path = "/" + name
		if err := database.Migrate(ctx, u.String(), slog.New(slog.DiscardHandler)); err != nil {
			t.Fatal(err)
		}
		c, err := pgx.Connect(ctx, u.String())
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close(ctx) })
		return c
	}
	a, b := fresh(), fresh()
	exec(a, `INSERT INTO users(id,email,"firstName","lastName","updatedAt","passwordResetToken",role) VALUES
 ('local','a@example.org','Local','Test',now(),null,'USER'),
 ('new','b@example.org','New','Test',now(),'never-copy','ADMIN');
 INSERT INTO workspaces(id,"userId",name,"updatedAt") VALUES ('w','local','Project',now());
 INSERT INTO tasks(id,"userId","workspaceId",title,description,status,priority,position,"updatedAt")
 VALUES ('t','local','w','Task','','TODO','LOW',0,now());
 INSERT INTO daily_analytics(id,"userId","analyticsDate","updatedAt") VALUES ('day','local','2026-03-02',now());
 INSERT INTO daily_activities(id,"dailyAnalyticsId","taskId",type) VALUES ('event','day','t','TASK_CREATED');
 INSERT INTO notes(id,"userId",title,"updatedAt") VALUES ('note','local','Local',now());
 INSERT INTO topics(id,"noteId",title,"updatedAt") VALUES ('topic','note','Topic',now());`)
	exec(b, `INSERT INTO users(id,email,"firstName","lastName","updatedAt") VALUES ('remote','a@example.org','Remote','Test',now());
 INSERT INTO daily_analytics(id,"userId","analyticsDate","createdTaskCount","updatedAt") VALUES ('existing','remote','2026-03-02',8,now());
 INSERT INTO notes(id,"userId",title,"updatedAt") VALUES ('note','remote','Keep me',now());`)
	check := func(c *pgx.Conn, q string) {
		t.Helper()
		var ok bool
		if err := c.QueryRow(ctx, q).Scan(&ok); err != nil || !ok {
			t.Fatalf("%s: %v", q, err)
		}
	}
	if err := migrate(ctx, a, b, true, nil, io.Discard); err == nil || !strings.Contains(err.Error(), "-link") {
		t.Fatalf("expected identity conflict: %v", err)
	}
	links := map[string]string{"local": "remote"}
	for _, apply := range []bool{false, true, true} {
		if err := migrate(ctx, a, b, apply, links, io.Discard); err != nil {
			t.Fatal(err)
		}
		if !apply {
			check(b, "select count(*)=1 from users")
			check(b, "select count(*)=0 from tasks")
			continue
		}
		check(b, `select "userId"='remote' from tasks where id='t'`)
		check(b, `select "firstName"='Remote' from users where id='remote'`)
		check(b, `select "passwordResetToken" is null and role='USER' from users where id='new'`)
		check(b, `select title='Keep me' from notes where id='note'`)
		check(b, `select count(*)=1 from topics where "noteId"='note'`)
		check(b, `select "dailyAnalyticsId"='existing' from daily_activities where id='event'`)
		check(b, `select "createdTaskCount"=8 from daily_analytics where id='existing'`)
	}
	check(a, `select "userId"='local' from tasks where id='t'`)
	exec(a, `INSERT INTO workspaces(id,"userId",name,"updatedAt") VALUES ('extra','new','Extra',now());
 UPDATE notes SET "userId"='new' WHERE id='note'`)
	if err := migrate(ctx, a, b, true, links, io.Discard); err == nil || !strings.Contains(err.Error(), "notes: conflicting") {
		t.Fatalf("expected owner collision: %v", err)
	}
	check(b, "select count(*)=0 from workspaces where id='extra'")
	exec(a, `UPDATE tasks SET status='IN_PROGRESS'`)
	if err := migrate(ctx, a, b, true, links, io.Discard); err == nil || !strings.Contains(err.Error(), "pause") {
		t.Fatal("expected timer guard")
	}
}
