package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"productivity/internal/compat"
	"productivity/internal/database"
	"productivity/internal/httpx"
	"productivity/internal/reqctx"
)

const preferenceFields = " name occupation interests shortGoal shortDate longGoal longDate career financial learning personal milestones weekdayWake weekdaySleep weekdayWork weekdayStudy weekendWake weekendSleep weekendWork weekendStudy habits build reduce commitments skills acquire courses resources personality assistance reminders accountability reminderMinutes "

// Old clients stored free text. New clients can replace one list at a time.
type preferenceItem struct {
	Name      string   `json:"name"`
	Date      string   `json:"date,omitempty"`
	Completed bool     `json:"completed,omitempty"`
	Progress  *int     `json:"progress,omitempty"`
	Resources []string `json:"resources,omitempty"`
}

func preferenceList(key string, raw []byte) ([]preferenceItem, bool) {
	const lists = " interests shortGoal longGoal career financial learning personal habits build reduce commitments skills acquire courses resources "
	var items []preferenceItem
	if !strings.Contains(lists, " "+key+" ") || strings.Contains(key, " ") || json.Unmarshal(raw, &items) != nil || items == nil || (key != "habits" && len(items) > 100) {
		return nil, false
	}
	goal := strings.Contains(" shortGoal longGoal career financial learning personal ", " "+key+" ")
	skill := key == "skills" || key == "acquire" || key == "courses"
	for i := range items {
		item := &items[i]
		item.Name = strings.TrimSpace(item.Name)
		if item.Name == "" || len([]rune(item.Name)) > 1500 || strings.ContainsRune(item.Name, 0) || len(item.Resources) > 100 {
			return nil, false
		}
		if !goal && (item.Completed || item.Date != "") {
			return nil, false
		}
		if item.Date != "" {
			if _, err := time.Parse(time.DateOnly, item.Date); err != nil {
				return nil, false
			}
		}
		if item.Progress != nil && (!skill || *item.Progress < 0 || *item.Progress > 100) {
			return nil, false
		}
		if len(item.Resources) > 0 && !skill {
			return nil, false
		}
		for _, r := range item.Resources {
			if strings.TrimSpace(r) == "" || len([]rune(r)) > 1500 || strings.ContainsRune(r, 0) {
				return nil, false
			}
		}
	}
	return items, true
}

func (s *Server) preferences(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID := reqctx.UserID(ctx)
	w.Header().Set("Cache-Control", "no-store")
	var row pgx.Row
	if r.Method == http.MethodPatch {
		patch := map[string]any{}
		finish := false
		body := httpx.BodyFrom(r)
		// Older clients omit the precondition and retain the original PATCH semantics.
		expected := map[string]json.RawMessage{}
		for k, raw := range body {
			if k == "_expected" {
				if json.Unmarshal(raw, &expected) != nil || expected == nil {
					httpx.Fail(w, 400, "Invalid preference precondition")
					return
				}
				continue
			}
			if k == "onboardingComplete" && string(raw) == "true" {
				finish = true
				continue
			}
			v, ok := body.String(k)
			if !ok {
				items, valid := preferenceList(k, raw)
				if !valid {
					httpx.Fail(w, 400, "Invalid preference list")
					return
				}
				patch[k] = items
				continue
			}
			if k == "reminderMinutes" && v != "5" && v != "10" && v != "15" && v != "30" {
				httpx.Fail(w, 400, "Invalid reminder interval")
				return
			}
			if k == "" || strings.Contains(k, " ") || !strings.Contains(preferenceFields, " "+k+" ") || len([]rune(v)) > 1500 || strings.ContainsRune(v, 0) {
				httpx.Fail(w, 400, "Invalid preference field")
				return
			}
			patch[k] = strings.TrimSpace(v)
		}
		for key := range expected {
			if _, ok := patch[key]; !ok {
				httpx.Fail(w, 400, "Expected values must refer to changed preferences")
				return
			}
		}
		// Lock before reading the old flag so only one completion can launch the tour.
		row = s.db.QueryRow(ctx, `WITH prior AS (
    SELECT id, preferences, "onboardingComplete" AS done FROM users WHERE id=$1 FOR UPDATE
  ) UPDATE users u SET preferences=u.preferences || $2::jsonb,
    "onboardingComplete"=prior.done OR $3
    FROM prior WHERE u.id=prior.id AND NOT EXISTS (
      SELECT 1 FROM jsonb_each($4::jsonb) AS e
      WHERE coalesce(prior.preferences->e.key, 'null'::jsonb) IS DISTINCT FROM e.value
    )
    RETURNING u.preferences,u."onboardingComplete",($3 AND NOT prior.done)`, userID, patch, finish, expected)
	} else {
		row = s.db.QueryRow(ctx, `SELECT preferences,"onboardingComplete",false FROM users WHERE id=$1`, userID)
	}
	var fields map[string]json.RawMessage
	var complete, firstCompletion bool
	if err := row.Scan(&fields, &complete, &firstCompletion); err != nil {
		if err == pgx.ErrNoRows && r.Method == http.MethodPatch {
			httpx.Fail(w, http.StatusConflict, "Preferences changed on another device. Reopen preferences and try again.")
			return
		}
		s.taskServerError(w, err)
		return
	}
	// Use the same local-day and duplicate-name rules as the daily check-in.
	// Reading preferences must never advance the review day or write a check-in.
	day := dayKey(compat.Now(), parseTZ(r.URL.Query().Get("tz")))
	habits, _ := reviewHabits(fields, day, nil)
	streaks := map[string][]int{}
	for _, habit := range habits {
		streaks[habit.Group] = append(streaks[habit.Group], habit.Count)
	}
	delete(fields, "_habitReview")
	httpx.JSON(w, 200, httpx.M{"conditionalUpdates": true, "fields": fields, "habitStreaks": streaks, "onboardingComplete": complete, "firstCompletion": firstCompletion})
}

func readDay(ctx context.Context, q database.Querier, userID string) (bool, int, error) {
	var active bool
	var version int
	err := q.QueryRow(ctx, `SELECT "dayActive","dayVersion" FROM users WHERE id=$1`, userID).Scan(&active, &version)
	return active, version, err
}

func dayActive(ctx context.Context, q database.Querier, userID string) (bool, error) {
	active, _, err := readDay(ctx, q, userID)
	return active, err
}

func (s *Server) setDay(active bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := reqctx.UserID(ctx)
		result := httpx.M{"dayActive": active}
		err := s.inUserTx(ctx, userID, func(tx pgx.Tx) error {
			var version int
			if err := tx.QueryRow(ctx, `UPDATE users SET "dayActive"=$2,
 "dayVersion"="dayVersion"+("dayActive"<>$2)::int WHERE id=$1 RETURNING "dayVersion"`, userID, active).Scan(&version); err != nil {
				return err
			}
			result["dayVersion"] = version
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
			var fields map[string]json.RawMessage
			if err := tx.QueryRow(ctx, `SELECT preferences FROM users WHERE id=$1`, userID).Scan(&fields); err != nil {
				return err
			}
			habits, patch := reviewHabits(fields, key, nil)
			if _, err := tx.Exec(ctx, `UPDATE users SET preferences=preferences || $2::jsonb WHERE id=$1`, userID, patch); err != nil {
				return err
			}
			result["habits"] = habits
			result["day"] = key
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
