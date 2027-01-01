package api

import (
	"context"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
	"productivity/internal/httpx"
	"productivity/internal/reqctx"
)

// Expiry commits separately, even if the following stale action conflicts.
func (s *Server) expireTimer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := reqctx.UserID(r.Context())
		if _, err := s.db.Exec(r.Context(), "SELECT orbito_expire_timer($1)", id); err != nil {
			s.taskServerError(w, err)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// A heartbeat proves connectivity only. It never answers a focus check-in.
func (s *Server) heartbeat(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	uid := reqctx.UserID(ctx)
	id := httpx.BodyFrom(r).Trim("expectedSessionId")
	if id == "" {
		httpx.Error(w, 400, "Session required")
		return
	}
	err := s.inUserTx(ctx, uid, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE task_sessions SET "leaseUntil"=(clock_timestamp() AT TIME ZONE 'UTC') + interval '20 minutes'
 WHERE id=$1 AND "userId"=$2 AND "endedAt" IS NULL AND ("leaseUntil" IS NULL OR "leaseUntil">clock_timestamp() AT TIME ZONE 'UTC')`, id, uid)
		if err != nil {
			return err
		}
		if tag.RowsAffected() != 1 {
			return timerConflict()
		}
		return nil
	})
	if err != nil {
		s.taskTxError(w, err)
		return
	}
	httpx.JSON(w, 200, httpx.M{"ok": true})
}

// Each row is processed in its own transaction to avoid holding multiple user locks.
func (s *Server) RunTimerExpiry(ctx context.Context) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		if err := s.expireDue(ctx); err != nil && ctx.Err() == nil {
			s.log.Warn("timer expiry failed", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}
func (s *Server) expireDue(ctx context.Context) error {
	rows, err := s.db.Query(ctx, `SELECT "userId" FROM task_sessions WHERE "endedAt" IS NULL AND "leaseUntil"<=clock_timestamp() AT TIME ZONE 'UTC' ORDER BY "leaseUntil" LIMIT 500`)
	if err != nil {
		return err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return err
	}
	for _, id := range ids {
		if _, err := s.db.Exec(ctx, "SELECT orbito_expire_timer($1)", id); err != nil {
			return err
		}
		s.timers.notify(id)
	}
	return nil
}
