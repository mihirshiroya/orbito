package api

import (
	"context"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"productivity/internal/compat"
	"productivity/internal/database"
	"productivity/internal/httpx"
	"productivity/internal/reqctx"
)

const preferenceFields = " name occupation interests shortGoal shortDate longGoal longDate career financial learning personal milestones weekdayWake weekdaySleep weekdayWork weekdayStudy weekendWake weekendSleep weekendWork weekendStudy habits build reduce commitments skills acquire courses resources personality assistance reminders accountability "

func (s *Server) preferences(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID := reqctx.UserID(ctx)
	w.Header().Set("Cache-Control", "no-store")
	var row pgx.Row
	if r.Method == http.MethodPatch {
		patch := map[string]string{}
		finish := false
		body := httpx.BodyFrom(r)
		for k, raw := range body {
			if k == "onboardingComplete" && string(raw) == "true" {
				finish = true
				continue
			}
			v, ok := body.String(k)
			if !ok || k == "" || strings.Contains(k, " ") || !strings.Contains(preferenceFields, " "+k+" ") || len([]rune(v)) > 1500 || strings.ContainsRune(v, 0) {
				httpx.Fail(w, 400, "Invalid preference field")
				return
			}
			patch[k] = strings.TrimSpace(v)
		}
		row = s.db.QueryRow(ctx, `UPDATE users SET preferences = preferences || $2::jsonb, "onboardingComplete" = "onboardingComplete" OR $3 WHERE id=$1 RETURNING preferences,"onboardingComplete"`, userID, patch, finish)
	} else {
		row = s.db.QueryRow(ctx, `SELECT preferences,"onboardingComplete" FROM users WHERE id=$1`, userID)
	}
	var fields map[string]string
	var complete bool
	if err := row.Scan(&fields, &complete); err != nil {
		s.taskServerError(w, err)
		return
	}
	httpx.JSON(w, 200, httpx.M{"fields": fields, "onboardingComplete": complete})
}

func dayActive(ctx context.Context, q database.Querier, userID string) (bool, error) {
	var active bool
	err := q.QueryRow(ctx, `SELECT "dayActive" FROM users WHERE id=$1`, userID).Scan(&active)
	return active, err
}

func (s *Server) setDay(active bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := reqctx.UserID(ctx)
		result := httpx.M{"dayActive": active}
		err := s.inUserTx(ctx, userID, func(tx pgx.Tx) error {
			if _, err := tx.Exec(ctx, `UPDATE users SET "dayActive"=$2 WHERE id=$1`, userID, active); err != nil {
				return err
			}
			if active {
				return nil
			}
			running, err := findActiveSession(ctx, tx, userID)
			if err != nil {
				return err
			}
			if running != nil {
				task, err := requireTask(ctx, tx, running.TaskID, userID)
				if err != nil {
					return err
				}
				if _, err = transitionTask(ctx, tx, userID, task, statusOnHold, nil); err != nil {
					return err
				}
				if err = recordActivity(ctx, tx, userID, "STATUS_CHANGED", activityMeta{"taskId": task.ID, "from": task.Status, "to": statusOnHold}, true); err != nil {
					return err
				}
				result["paused"] = task.Title
			}
			now := compat.Now()
			tz := parseTZ(r.URL.Query().Get("tz"))
			key := dayKey(now, tz)
			from, to := dayStart(key, tz), dayStart(shiftDay(key, 1), tz)
			sessions, err := sessionsOverlapping(ctx, tx, userID, from, to)
			if err != nil {
				return err
			}
			type focus struct {
				Title   string `json:"title"`
				Seconds int    `json:"seconds"`
			}
			tasks := []*focus{}
			byID := map[string]*focus{}
			total := 0
			for _, row := range sessions {
				start, end := row.bounds(now)
				seconds := max(0, int(minTime(end, to).Sub(maxTime(start, from)).Seconds()))
				if byID[row.TaskID] == nil {
					byID[row.TaskID] = &focus{Title: row.TaskTitle}
					tasks = append(tasks, byID[row.TaskID])
				}
				byID[row.TaskID].Seconds += seconds
				total += seconds
			}
			rows, err := tx.Query(ctx, `SELECT title FROM tasks WHERE "userId"=$1 AND "completedAt">=$2 AND "completedAt"<$3 ORDER BY "completedAt"`, userID, from, to)
			if err != nil {
				return err
			}
			completed, err := pgx.CollectRows(rows, pgx.RowTo[string])
			if err != nil {
				return err
			}
			result["completed"] = completed
			result["tasks"] = tasks
			result["seconds"] = total
			result["sessions"] = len(sessions)
			return nil
		})
		if err != nil {
			s.taskTxError(w, err)
			return
		}
		httpx.JSON(w, 200, result)
	}
}
