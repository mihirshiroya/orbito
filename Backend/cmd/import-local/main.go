// Command import-local performs a one-time additive cutover, never replication.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"productivity/internal/config"
	"productivity/internal/database"
)

func main() {
	apply := flag.Bool("apply", false, "commit the import (default rolls back)")
	links := map[string]string{}
	flag.Func("link", "confirmed localUserID=neonUserID for matching emails (repeatable)", func(s string) error {
		a, b, ok := strings.Cut(s, "=")
		if !ok || a == "" || b == "" || links[a] != "" {
			return errors.New("expected a unique localID=neonID")
		}
		links[a] = b
		return nil
	})
	flag.Parse()
	if flag.NArg() != 0 {
		flag.Usage()
		os.Exit(2)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	if err := run(ctx, *apply, links); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(ctx context.Context, apply bool, links map[string]string) error {
	src := os.Getenv("LOCAL_DATABASE_URL")
	if src == "" {
		return errors.New("set LOCAL_DATABASE_URL to the source PostgreSQL database")
	}
	dst, err := config.NeonURL(os.Getenv("NEON_DATABASE_URL"))
	if err != nil {
		return err
	}
	src, _, _, err = database.ConnString(src)
	if err != nil {
		return errors.New("invalid source connection")
	}
	local, err := pgx.Connect(ctx, src)
	if err != nil {
		return errors.New("cannot connect to local PostgreSQL")
	}
	defer local.Close(context.Background())
	neon, err := pgx.Connect(ctx, dst)
	if err != nil {
		return errors.New("cannot connect to Neon; verify the direct URL and TLS")
	}
	defer neon.Close(context.Background())
	return migrate(ctx, local, neon, apply, links, os.Stdout)
}

// Parents precede their children. A matching ID with a different owner or
// parent must never silently attach local children to someone else's data.
var tables = []struct{ name, parents string }{
	{"users", ""}, {"workspaces", "userId"}, {"tasks", "userId workspaceId"},
	{"task_sessions", "userId taskId"}, {"daily_analytics", "userId analyticsDate"},
	{"daily_activities", "dailyAnalyticsId taskId"}, {"notes", "userId"},
	{"topics", "noteId"}, {"subtopics", "topicId"}, {"contents", "subtopicId"},
}

// Stream COPY between connections. Only the importing role sees the staging tables.
func stage(ctx context.Context, src, dst pgx.Tx, name string) error {
	const schema = `SELECT array_agg(attname::text ORDER BY attname COLLATE "C")
 FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped`
	var fields, other []string
	if err := src.QueryRow(ctx, schema, "public."+name).Scan(&fields); err != nil {
		return err
	}
	if err := dst.QueryRow(ctx, schema, "public."+name).Scan(&other); err != nil {
		return err
	}
	if !slices.Equal(fields, other) {
		return errors.New("schema mismatch; apply matching Orbito migrations first")
	}
	if _, err := dst.Exec(ctx, "CREATE TEMP TABLE incoming_"+name+" (LIKE public."+name+") ON COMMIT DROP"); err != nil {
		return err
	}
	cols, values := []string{}, []string{}
	for _, field := range fields {
		value := pgx.Identifier{field}.Sanitize()
		cols = append(cols, value)
		if name == "users" {
			// Never transfer reset/verification secrets or promote local accounts.
			switch field {
			case "passwordResetToken", "passwordResetExpires", "emailVerificationToken":
				value = "NULL"
			case "role":
				value = "'USER'"
			}
		}
		values = append(values, value)
	}
	projection := strings.Join(values, ",")
	r, w := io.Pipe()
	done := make(chan error, 1)
	go func() {
		_, err := src.Conn().PgConn().CopyTo(ctx, w, "COPY (SELECT "+projection+" FROM public."+name+") TO STDOUT")
		w.CloseWithError(err)
		done <- err
	}()
	_, err := dst.Conn().PgConn().CopyFrom(ctx, r, "COPY incoming_"+name+" ("+strings.Join(cols, ",")+") FROM STDIN")
	r.CloseWithError(err)
	return errors.Join(err, <-done)
}

func migrate(ctx context.Context, local, neon *pgx.Conn, apply bool, links map[string]string, out io.Writer) error {
	src, err := local.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return errors.New("cannot start source snapshot")
	}
	defer src.Rollback(context.Background())
	dst, err := neon.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.Serializable})
	if err != nil {
		return errors.New("cannot start destination transaction")
	}
	defer dst.Rollback(context.Background())
	for _, tx := range []pgx.Tx{src, dst} {
		if _, err := tx.Exec(ctx, "SET LOCAL DateStyle='ISO, YMD'; SET LOCAL TIME ZONE 'UTC'; SET LOCAL lock_timeout='5s'; SET LOCAL row_security=off"); err != nil {
			return errors.New("cannot initialize transaction")
		}
	}
	var active bool
	if err := src.QueryRow(ctx, `SELECT EXISTS(SELECT FROM public.task_sessions WHERE "endedAt" IS NULL) OR EXISTS(SELECT FROM public.tasks WHERE status='IN_PROGRESS')`).Scan(&active); err != nil {
		return errors.New("cannot inspect source timers")
	}
	if active {
		return errors.New("pause running local tasks before importing")
	}
	for _, t := range tables {
		if err := stage(ctx, src, dst, t.name); err != nil {
			return failure("stage "+t.name, err)
		}
	}
	if err := reconcile(ctx, dst, links); err != nil {
		return err
	}
	for _, t := range tables {
		name := t.name
		join := " FROM incoming_" + name + " i JOIN public." + name + " d USING(id)"
		for _, key := range strings.Fields(t.parents) {
			col := pgx.Identifier{key}.Sanitize()
			if err := reject(ctx, dst, "SELECT 1"+join+" WHERE i."+col+" IS DISTINCT FROM d."+col, name+": conflicting "+key); err != nil {
				return err
			}
		}
		var same, different int64
		if err := dst.QueryRow(ctx, "SELECT count(*) FILTER (WHERE to_jsonb(i)=to_jsonb(d)), count(*) FILTER (WHERE to_jsonb(i)<>to_jsonb(d))"+join).Scan(&same, &different); err != nil {
			return failure("compare "+name, err)
		}
		tag, err := dst.Exec(ctx, "INSERT INTO public."+name+" SELECT * FROM incoming_"+name+" ON CONFLICT (id) DO NOTHING")
		if err != nil {
			return failure("insert "+name, err)
		}
		fmt.Fprintf(out, "%s: new=%d identical=%d different_kept_in_neon=%d\n", name, tag.RowsAffected(), same, different)
	}
	if !apply {
		fmt.Fprintln(out, "Dry run. Rolling back all inserts.")
		return dst.Rollback(ctx)
	}
	if err := dst.Commit(ctx); err != nil {
		return failure("commit failed; verify with a dry run before retrying", err)
	}
	fmt.Fprintln(out, "Import committed.")
	return nil
}

// Avoid logging database errors containing URLs, account details or row contents.
func failure(step string, err error) error {
	var e *pgconn.PgError
	if errors.As(err, &e) {
		return fmt.Errorf("%s failed (SQLSTATE %s)", step, e.Code)
	}
	return fmt.Errorf("%s failed", step)
}
func reject(ctx context.Context, tx pgx.Tx, query, msg string) error {
	var found bool
	if err := tx.QueryRow(ctx, "SELECT EXISTS("+query+")").Scan(&found); err != nil {
		return failure(msg, err)
	}
	if found {
		return errors.New(msg)
	}
	return nil
}

func reconcile(ctx context.Context, tx pgx.Tx, links map[string]string) error {
	// Never infer ownership from email alone.
	if err := reject(ctx, tx, `SELECT FROM incoming_users i JOIN public.users d USING(id)
 WHERE lower(i.email)<>lower(d.email) OR i."googleId"<>d."googleId"`, "users: identity collision"); err != nil {
		return err
	}
	if err := reject(ctx, tx, `SELECT FROM incoming_users GROUP BY lower(email) HAVING count(*)>1`, "users: ambiguous local emails"); err != nil {
		return err
	}
	for local, neon := range links {
		tag, err := tx.Exec(ctx, `UPDATE incoming_users i SET id=d.id FROM public.users d
 WHERE i.id=$1 AND d.id=$2 AND lower(i.email)=lower(d.email)
 AND (i."googleId" IS NULL OR d."googleId" IS NULL OR i."googleId"=d."googleId")
 AND NOT EXISTS (SELECT FROM public.users WHERE id=$1)`, local, neon)
		if err != nil || tag.RowsAffected() != 1 {
			return errors.New("invalid account link; verify both IDs, email and Google identity")
		}
		for _, name := range []string{"workspaces", "tasks", "task_sessions", "daily_analytics", "notes"} {
			if _, err := tx.Exec(ctx, `UPDATE incoming_`+name+` SET "userId"=$2 WHERE "userId"=$1`, local, neon); err != nil {
				return failure("map "+name, err)
			}
		}
	}
	if err := reject(ctx, tx, `SELECT FROM incoming_users i JOIN public.users d
 ON (lower(i.email)=lower(d.email) OR i."googleId"=d."googleId") WHERE i.id<>d.id`,
		"users: matching email or Google identity with different IDs; verify ownership before using -link"); err != nil {
		return err
	}
	for _, check := range []string{
		`SELECT FROM incoming_tasks i JOIN incoming_workspaces w ON w.id=i."workspaceId" WHERE w."userId"<>i."userId"`,
		`SELECT FROM incoming_task_sessions s JOIN incoming_tasks t ON t.id=s."taskId" WHERE t."userId"<>s."userId"`,
		`SELECT FROM incoming_daily_activities a JOIN incoming_tasks t ON t.id=a."taskId" JOIN incoming_daily_analytics d ON d.id=a."dailyAnalyticsId" WHERE t."userId"<>d."userId"`,
		`SELECT FROM incoming_daily_analytics i JOIN public.daily_analytics d USING(id) WHERE (i."userId",i."analyticsDate")<>(d."userId",d."analyticsDate")`,
	} {
		if err := reject(ctx, tx, check, "inconsistent task or analytics ownership"); err != nil {
			return err
		}
	}
	// Keep existing daily totals, mapping child events to the canonical user/date.
	for _, q := range []string{
		`UPDATE incoming_daily_activities a SET "dailyAnalyticsId"=d.id
 FROM incoming_daily_analytics i JOIN public.daily_analytics d USING ("userId","analyticsDate")
 WHERE a."dailyAnalyticsId"=i.id AND i.id<>d.id`,
		`UPDATE incoming_daily_analytics i SET id=d.id FROM public.daily_analytics d
 WHERE i."userId"=d."userId" AND i."analyticsDate"=d."analyticsDate" AND i.id<>d.id`,
	} {
		if _, err := tx.Exec(ctx, q); err != nil {
			return failure("map analytics", err)
		}
	}
	return nil
}
