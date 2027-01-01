package api

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"productivity/internal/httpx"
)

// Compare the caller's observed timer under the same lock as the write.
// Empty ID means idle. Omitted fields support clients predating the guard.
type timerExpectation struct {
	dayVersion  *int
	session     *string
	checkpoint  *int
	taskVersion *int64
	taskID      string
}

type expectationKey struct{}

func timerConflict() error {
	return reject(http.StatusConflict, "Timer changed on another device. Refresh before trying again.")
}

func withTimerExpectation(r *http.Request) (*http.Request, error) {
	b := httpx.BodyFrom(r)
	var e timerExpectation
	for key, field := range map[string]any{"expectedDayVersion": &e.dayVersion, "expectedSessionId": &e.session, "expectedCommittedSeconds": &e.checkpoint, "expectedTimerTaskVersion": &e.taskVersion} {
		if b.Has(key) && (b.IsNull(key) || json.Unmarshal(b.Raw(key), field) != nil) {
			return nil, reject(400, "Invalid timer expectation")
		}
	}
	if e.dayVersion == nil && e.session == nil && e.taskVersion == nil && e.checkpoint == nil {
		return r, nil
	}

	e.taskID = b.Trim("taskId")
	return r.WithContext(context.WithValue(r.Context(), expectationKey{}, e)), nil
}

func checkTimer(ctx context.Context, tx pgx.Tx, userID string) error {
	e, ok := ctx.Value(expectationKey{}).(timerExpectation)
	if !ok {
		return nil
	}
	if e.dayVersion != nil {
		_, version, err := readDay(ctx, tx, userID)
		if err != nil {
			return err
		}
		if version != *e.dayVersion {
			return reject(409, "Day changed on another device. Refresh before trying again.")
		}
	}
	if e.session != nil || e.checkpoint != nil {
		current, err := findActiveSession(ctx, tx, userID)
		if err != nil {
			return err
		}
		var id string
		var seconds int
		if current != nil {
			id = current.ID
			if current.DurationSeconds != nil {
				seconds = *current.DurationSeconds
			}
		}
		if (e.session != nil && *e.session != id) || (e.checkpoint != nil && *e.checkpoint != seconds) {
			return timerConflict()
		}
	}
	if e.taskVersion != nil {
		taskID := chi.URLParamFromCtx(ctx, "taskId")
		if taskID == "" {
			taskID = e.taskID
		}
		task, err := findOwnedTask(ctx, tx, taskID, userID)
		if err != nil {
			return err
		}
		if task == nil || ms(task.UpdatedAt) != *e.taskVersion {
			return timerConflict()
		}
	}
	return nil
}

// Legacy global controls also need to pin the session across their own
// initial read and subsequent transaction. Never replace a client's version.
func observedTimer(ctx context.Context, id string) context.Context {
	e, _ := ctx.Value(expectationKey{}).(timerExpectation)
	if e.session == nil {
		e.session = &id
	}
	return context.WithValue(ctx, expectationKey{}, e)
}
