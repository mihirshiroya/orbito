package api

import (
	"net/http"
	"testing"
)

func TestIntegrationPreferencesAndDay(t *testing.T) {
	h := newHarness(t)
	user := h.register("daily")
	other := h.register("otherdaily")
	read := func(token string) resp {
		return h.expect(h.do("GET", "/api/preferences", token, nil), 200, "get preferences")
	}
	if dig(read(user).body, "onboardingComplete") != false {
		t.Fatal("new account should see onboarding")
	}
	first := h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{"occupation": "Student", "onboardingComplete": true}), 200, "onboard")
	h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{"personality": "Friendly"}), 200, "edit")
	again := h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{
		"onboardingComplete": true, "reminderMinutes": "10",
		"courses":   []preferenceItem{{Name: "Go", Resources: []string{"Go tour"}}},
		"shortGoal": []preferenceItem{{Name: "Practice", Date: "2027-01-02"}, {Name: "Read"}},
	}), 200, "lists")
	if dig(first.body, "firstCompletion") != true || dig(again.body, "firstCompletion") != false {
		t.Fatal("tour should only run once")
	}
	h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{"reminderMinutes": "0"}), 400, "bad interval")
	h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{"longGoal": []preferenceItem{{Name: "Plan", Date: "bad"}}}), 400, "bad date")
	prefs := read(user)
	if len(dig(prefs.body, "fields", "shortGoal").([]any)) != 2 || str(prefs.body, "fields", "reminderMinutes") != "10" {
		t.Fatal("lost preferences")
	}
	if dig(prefs.body, "onboardingComplete") != true || str(prefs.body, "fields", "occupation") != "Student" || str(read(other).body, "fields", "occupation") != "" {
		t.Fatal("preferences did not persist privately")
	}
	h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{"dayActive": "true"}), 400, "invalid preference")
	ws := h.expect(h.do("POST", "/api/workspaces", user, map[string]any{"name": "Test"}), 201, "workspace")
	task := h.expect(h.do("POST", "/api/tasks", user, map[string]any{"title": "Study", "workspaceId": str(ws.body, "data", "workspace", "id")}), 201, "task")
	start := "/api/tasks/" + str(task.body, "id") + "/start"
	h.expect(h.do("POST", start, user, nil), http.StatusConflict, "inactive")
	h.expect(h.do("POST", "/api/tasks/day/start", user, nil), 200, "activate")
	h.expect(h.do("POST", start, user, nil), 200, "running")
	result := h.expect(h.do("POST", "/api/tasks/day/end", user, nil), 200, "end")
	if str(result.body, "paused") != "Study" || num(result.body, "sessions") != 1 {
		t.Fatalf("unexpected summary %s", result.raw)
	}
	tasks := h.expect(h.do("GET", "/api/tasks", user, nil), 200, "check day")
	if dig(tasks.body, "dayActive") != false || dig(tasks.body, "activeSession") != nil {
		t.Fatal("day still running")
	}
	h.expect(h.do("POST", "/api/timer/start", user, nil), http.StatusConflict, "resume disabled")
}

func TestIntegrationGoalsAndSkills(t *testing.T) {
	h := newHarness(t)
	user := h.register("preference-progress")
	for _, key := range []string{"shortGoal", "longGoal", "career", "financial", "learning", "personal"} {
		h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{
			key: []preferenceItem{{Name: "Goal", Date: "2028-02-29", Completed: true}, {Name: "Other"}},
		}), 200, "complete goal")
	}
	for _, key := range []string{"skills", "courses", "acquire"} {
		h.expect(h.do("PATCH", "/api/preferences", user, map[string]any{
			key: []map[string]any{{"name": "Writing", "progress": 42, "resources": []string{"Book"}}, {"name": "Design", "progress": 0}},
		}), 200, "record skill")
	}
	prefs := h.expect(h.do("GET", "/api/preferences", user, nil), 200, "read preferences")
	for _, key := range []string{"shortGoal", "longGoal", "career", "financial", "learning", "personal"} {
		goals := dig(prefs.body, "fields", key).([]any)
		if str(goals[0], "date") != "2028-02-29" || dig(goals[0], "completed") != true || dig(goals[1], "completed") == true {
			t.Fatal(goals)
		}
	}
	for _, key := range []string{"skills", "acquire", "courses"} {
		skills := dig(prefs.body, "fields", key).([]any)
		if num(skills[0], "progress") != 42 || dig(skills[1], "progress") == nil || num(skills[1], "progress") != 0 {
			t.Fatal(skills)
		}
	}
	for _, invalid := range []map[string]any{
		{"career": []map[string]any{{"name": "Goal", "date": "2026-02-29"}}},
		{"build": []map[string]any{{"name": "Walk", "completed": true}}},
		{"career": []map[string]any{{"name": "Goal", "progress": 90}}},
		{"skills": []map[string]any{{"name": "Draw", "progress": 101}}},
		{"courses": []map[string]any{{"name": "Draw", "progress": -1}}},
		{"acquire": []map[string]any{{"name": "Draw", "progress": 4.4}}},
	} {
		h.expect(h.do("PATCH", "/api/preferences", user, invalid), 400, "invalid item")
	}
}

func TestIntegrationPreferenceConflict(t *testing.T) {
	h := newHarness(t)
	user := h.register("conflict")
	patch := func(body map[string]any, status int) resp {
		return h.expect(h.do("PATCH", "/api/preferences", user, body), status, "conditional preference edit")
	}
	patch(map[string]any{"occupation": "Designer", "_expected": map[string]any{"occupation": nil}}, 200)
	patch(map[string]any{"personality": "Friendly"}, 200)
	patch(map[string]any{"occupation": "Student", "_expected": map[string]any{"occupation": "Designer"}}, 200)
	patch(map[string]any{"occupation": "Writer", "personality": "Strict", "_expected": map[string]any{"occupation": "Designer"}}, 409)
	patch(map[string]any{"_expected": map[string]any{"_habitReview": nil}}, 400)
	got := h.expect(h.do("GET", "/api/preferences", user, nil), 200, "read")
	if str(got.body, "fields", "occupation") != "Student" || str(got.body, "fields", "personality") != "Friendly" {
		t.Fatal("stale edit was partially applied")
	}
}
