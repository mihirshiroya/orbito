package api

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"productivity/internal/httpx"
	"productivity/internal/reqctx"
)

type habitProgress struct {
	Last  string `json:"last"`
	Count int    `json:"count"`
}

type dailyHabit struct {
	ID      string `json:"id"`
	Group   string `json:"group"`
	Name    string `json:"name"`
	Checked bool   `json:"checked"`
	Count   int    `json:"count"`
}

type habitState struct {
	Day      string                   `json:"day"`
	Progress map[string]habitProgress `json:"progress"`
}

func habitList(raw json.RawMessage) []preferenceItem {
	var list []preferenceItem
	var legacy string
	if json.Unmarshal(raw, &legacy) == nil {
		for _, line := range strings.Split(legacy, "\n") {
			if name := strings.TrimSpace(line); name != "" {
				list = append(list, preferenceItem{Name: name})
			}
		}
	} else {
		json.Unmarshal(raw, &list)
	}
	return list
}

// Count a local calendar date once, including when a day is ended more than once.
func reviewHabits(fields map[string]json.RawMessage, day string, selected map[string]bool) ([]dailyHabit, map[string]any) {
	var previous habitState
	json.Unmarshal(fields["_habitReview"], &previous)
	next := habitState{Day: day, Progress: map[string]habitProgress{}}
	patch := map[string]any{"_habitReview": next}
	var rows []dailyHabit
	var promoted []preferenceItem
	for _, group := range []string{"habits", "build", "reduce"} {
		list := habitList(fields[group])
		kept := []preferenceItem{}
		occurrences := map[string]int{}
		for _, item := range list {
			occurrences[item.Name]++
			id := group + ":" + strconv.Itoa(occurrences[item.Name]) + ":" + item.Name
			progress := previous.Progress[id]
			if progress.Last != day && progress.Last != shiftDay(day, -1) {
				progress = habitProgress{}
			}
			if selected[id] && progress.Last != day {
				progress.Last = day
				progress.Count++
			}
			if progress.Count >= 21 && group != "habits" {
				if group == "build" {
					promoted = append(promoted, item)
				}
				continue
			}
			kept = append(kept, item)
			next.Progress[id] = progress
			rows = append(rows, dailyHabit{id, group, item.Name, progress.Last == day, progress.Count})
		}
		if len(kept) != len(list) {
			patch[group] = kept
		}
	}
	if len(promoted) > 0 {
		existing := habitList(fields["habits"])
		counts := map[string]int{}
		for _, item := range existing {
			counts[item.Name]++
		}
		for _, item := range promoted {
			counts[item.Name]++
			next.Progress["habits:"+strconv.Itoa(counts[item.Name])+":"+item.Name] = habitProgress{day, 21}
		}
		patch["habits"] = append(existing, promoted...)
	}
	return rows, patch
}

func (s *Server) saveHabitReview(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	user := reqctx.UserID(ctx)
	body := httpx.BodyFrom(r)
	day := body.Trim("day")
	var ids []string
	if day == "" || json.Unmarshal(body.Raw("checked"), &ids) != nil || ids == nil {
		httpx.Fail(w, 400, "Invalid habit review")
		return
	}
	selected := map[string]bool{}
	for _, id := range ids {
		selected[id] = true
	}
	stale := false
	err := s.inUserTx(ctx, user, func(tx pgx.Tx) error {
		var fields map[string]json.RawMessage
		if err := tx.QueryRow(ctx, `SELECT preferences FROM users WHERE id=$1 FOR UPDATE`, user).Scan(&fields); err != nil {
			return err
		}
		var state habitState
		if json.Unmarshal(fields["_habitReview"], &state) != nil || state.Day != day {
			stale = true
			return nil
		}
		_, patch := reviewHabits(fields, day, selected)
		_, err := tx.Exec(ctx, `UPDATE users SET preferences=preferences || $2::jsonb WHERE id=$1`, user, patch)
		return err
	})
	if err != nil {
		s.taskTxError(w, err)
		return
	}
	if stale {
		httpx.Fail(w, 409, "A newer day has ended")
		return
	}
	httpx.JSON(w, 200, httpx.M{"success": true})
}
