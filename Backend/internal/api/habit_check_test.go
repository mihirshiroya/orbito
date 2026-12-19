package api

import (
	"encoding/json"
	"testing"
)

func TestHabitReview(t *testing.T) {
	fields := map[string]json.RawMessage{"build": json.RawMessage(`[{"name":"Walk"}]`), "reduce": json.RawMessage(`"Scrolling"`), "habits": json.RawMessage(`"Read"`)}
	for i := 0; i < 21; i++ {
		day := shiftDay("2026-02-15", i)
		rows, _ := reviewHabits(fields, day, nil)
		selected := map[string]bool{}
		for _, row := range rows {
			selected[row.ID] = true
		}
		for repeat := 0; repeat < 2; repeat++ {
			_, patch := reviewHabits(fields, day, selected)
			for k, v := range patch {
				fields[k], _ = json.Marshal(v)
			}
		}
		rows, _ = reviewHabits(fields, day, nil)
		if rows[0].Count != i+1 || !rows[0].Checked {
			t.Fatal(rows)
		}
		if i < 20 && len(rows) != 3 {
			t.Fatal("early transition")
		}
	}
	rows, _ := reviewHabits(fields, "2026-03-07", nil)
	if len(rows) != 2 || rows[1].Group != "habits" || rows[1].Name != "Walk" || rows[1].Count != 21 {
		t.Fatal(rows)
	}
	rows, _ = reviewHabits(fields, "2026-03-09", nil)
	if rows[0].Count != 0 {
		t.Fatal("missed day")
	}
}

func TestIntegrationHabitReview(t *testing.T) {
	h := newHarness(t)
	u := h.register("habit-check")
	h.expect(h.do("PATCH", "/api/preferences", u, map[string]any{"build": []preferenceItem{{Name: "Walk"}}}), 200, "create habit")
	end := func() resp {
		h.expect(h.do("POST", "/api/tasks/day/start", u, nil), 200, "start")
		return h.expect(h.do("POST", "/api/tasks/day/end", u, nil), 200, "end")
	}
	summary := end()
	item := dig(summary.body, "habits").([]any)[0]
	body := map[string]any{"day": str(summary.body, "day"), "checked": []string{str(item, "id")}}
	for i := 0; i < 2; i++ {
		h.expect(h.do("POST", "/api/tasks/day/habits", u, body), 200, "check")
	}
	for _, method := range []string{"GET", "PATCH"} {
		prefs := h.expect(h.do(method, "/api/preferences?tz=0", u, map[string]any{}), 200, "read streaks")
		counts := dig(prefs.body, "habitStreaks", "build").([]any)
		if len(counts) != 1 || counts[0] != float64(1) || dig(prefs.body, "fields", "_habitReview") != nil {
			t.Fatal(prefs.body)
		}
	}
	saved := dig(end().body, "habits").([]any)[0]
	if num(saved, "count") != 1 || dig(saved, "checked") != true {
		t.Fatal(saved)
	}
	body["day"] = "2000-01-01"
	h.expect(h.do("POST", "/api/tasks/day/habits", u, body), 409, "stale date")
}
