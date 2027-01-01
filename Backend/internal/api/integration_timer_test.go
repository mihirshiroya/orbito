package api

import (
	"bufio"
	"context"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestIntegrationGlobalTimer(t *testing.T) {
	h := newHarness(t)
	alice := h.register("timer-alice")
	h.expect(h.do("POST", "/api/tasks/day/start", alice, nil), http.StatusOK, "start day")
	bob := h.register("timer-bob")

	h.expect(h.do("GET", "/api/timer", "", nil), http.StatusUnauthorized, "timer without token")

	idle := h.expect(h.do("GET", "/api/timer", alice, nil), http.StatusOK, "idle timer")
	if str(idle.body, "status") != timerIdle || dig(idle.body, "taskId") != nil {
		t.Fatalf("expected idle timer: %s", idle.raw)
	}
	h.expect(h.do("POST", "/api/timer/start", alice, nil), http.StatusBadRequest, "resume with nothing paused")
	h.expect(h.do("POST", "/api/timer/toggle", alice, nil), http.StatusBadRequest, "toggle with nothing paused")

	ws := h.expect(h.do("POST", "/api/workspaces", alice, map[string]any{"name": "Focus"}), http.StatusCreated, "workspace")
	wsID := str(ws.body, "data", "workspace", "id")
	task := h.expect(h.do("POST", "/api/tasks", alice, map[string]any{"title": "Deep work", "workspaceId": wsID,
		"plannedDurationSeconds": "600"}), http.StatusCreated, "task")
	taskID := str(task.body, "id")

	h.expect(h.do("POST", "/api/timer/start", bob, map[string]any{"taskId": taskID}), http.StatusNotFound, "start foreign task")

	// The SSE stream must push a state event when another client starts the timer.
	events := openTimerStream(t, h, alice)
	if ev := events.next(t); ev != "state" {
		t.Fatalf("expected initial state event, got %q", ev)
	}

	running := h.expect(h.do("POST", "/api/timer/start", alice, map[string]any{"taskId": taskID}), http.StatusOK, "start")
	if str(running.body, "status") != timerRunning || str(running.body, "taskId") != taskID ||
		str(running.body, "sessionType") != "focus" || num(running.body, "plannedSeconds") != 600 ||
		dig(running.body, "sessionStartedAt") == nil {
		t.Fatalf("running timer: %s", running.raw)
	}
	if ev := events.next(t); ev != "state" {
		t.Fatalf("expected pushed state event after start, got %q", ev)
	}

	// Starting again must not open a second session.
	h.expect(h.do("POST", "/api/timer/start", alice, nil), http.StatusOK, "idempotent resume")
	if n := h.openSessions(t, taskID); n != 1 {
		t.Fatalf("expected exactly one open session, got %d", n)
	}

	// Elapsed time is derived from wall-clock timestamps, so a gap (e.g. sleep) is counted.
	h.backdateOpenSession(t, taskID, 120)
	afterSleep := h.expect(h.do("GET", "/api/timer", alice, nil), http.StatusOK, "after sleep")
	if s := num(afterSleep.body, "spentSeconds"); s < 120 {
		t.Fatalf("spent seconds should include the backdated gap, got %v", s)
	}
	if r := num(afterSleep.body, "remainingSeconds"); r > 480 {
		t.Fatalf("remaining should be <= 480, got %v", r)
	}

	paused := h.expect(h.do("POST", "/api/timer/toggle", alice, nil), http.StatusOK, "toggle pause")
	if str(paused.body, "status") != timerPaused || num(paused.body, "spentSeconds") < 120 {
		t.Fatalf("paused timer: %s", paused.raw)
	}
	h.expect(h.do("POST", "/api/timer/pause", alice, nil), http.StatusOK, "pause when already paused")

	resumed := h.expect(h.do("POST", "/api/timer/toggle", alice, nil), http.StatusOK, "toggle resume")
	if str(resumed.body, "status") != timerRunning || str(resumed.body, "taskId") != taskID {
		t.Fatalf("resumed timer: %s", resumed.raw)
	}

	// Reset discards only the running session; earlier committed time stays.
	h.backdateOpenSession(t, taskID, 60)
	reset := h.expect(h.do("POST", "/api/timer/reset", alice, nil), http.StatusOK, "reset")
	spent := num(reset.body, "spentSeconds")
	if str(reset.body, "status") != timerPaused || spent < 120 || spent >= 180 {
		t.Fatalf("reset timer: %s", reset.raw)
	}
	if n := h.openSessions(t, taskID); n != 0 {
		t.Fatalf("reset left %d open sessions", n)
	}

	// Past the plan the session reports overtime.
	h.expect(h.do("POST", "/api/timer/start", alice, nil), http.StatusOK, "resume for overtime")
	h.backdateOpenSession(t, taskID, 600)
	over := h.expect(h.do("GET", "/api/timer", alice, nil), http.StatusOK, "overtime")
	if str(over.body, "sessionType") != "overtime" || num(over.body, "remainingSeconds") != 0 {
		t.Fatalf("overtime timer: %s", over.raw)
	}

	if other := h.expect(h.do("GET", "/api/timer", bob, nil), http.StatusOK, "bob timer"); str(other.body, "status") != timerIdle {
		t.Fatalf("timer leaked across users: %s", other.raw)
	}
}

func (h *harness) openSessions(t *testing.T, taskID string) int {
	t.Helper()
	var n int
	if err := h.api.db.QueryRow(context.Background(),
		`SELECT count(*) FROM task_sessions WHERE "taskId" = $1 AND "endedAt" IS NULL`, taskID).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func (h *harness) backdateOpenSession(t *testing.T, taskID string, seconds int) {
	t.Helper()
	if _, err := h.api.db.Exec(context.Background(),
		`UPDATE task_sessions SET "startedAt" = "startedAt" - make_interval(secs => $2) WHERE "taskId" = $1 AND "endedAt" IS NULL`,
		taskID, seconds); err != nil {
		t.Fatal(err)
	}
}

type sseReader struct {
	names chan string
}

func openTimerStream(t *testing.T, h *harness, token string) *sseReader {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	req, _ := http.NewRequestWithContext(ctx, "GET", h.srv.URL+"/api/timer/events", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("open timer stream: %v", err)
	}
	if res.StatusCode != http.StatusOK || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/event-stream") {
		t.Fatalf("timer stream: status %d, content-type %q", res.StatusCode, res.Header.Get("Content-Type"))
	}
	r := &sseReader{names: make(chan string, 16)}
	go func() {
		defer res.Body.Close()
		scanner := bufio.NewScanner(res.Body)
		for scanner.Scan() {
			if name, ok := strings.CutPrefix(scanner.Text(), "event: "); ok {
				r.names <- name
			}
		}
	}()
	return r
}

func (r *sseReader) next(t *testing.T) string {
	t.Helper()
	select {
	case name := <-r.names:
		return name
	case <-time.After(5 * time.Second):
		t.Fatal("timed out waiting for timer event")
		return ""
	}
}

func TestIntegrationTimerConflicts(t *testing.T) {
	h := newHarness(t)
	token := h.register("timer-conflict")
	post := func(path string, body any) resp { return h.do("POST", "/api/"+path, token, body) }
	h.expect(post("tasks/day/start", nil), 200, "day")
	ws := h.expect(post("workspaces", map[string]any{"name": "Focus"}), 201, "workspace")
	create := func(title string) resp {
		return h.expect(post("tasks", map[string]any{"title": title, "workspaceId": str(ws.body, "data", "workspace", "id")}), 201, "task")
	}
	a, b := create("A"), create("B")
	results := make(chan resp, 2)
	for _, task := range []resp{a, b} {
		go func() {
			results <- post("tasks/"+str(task.body, "id")+"/start", map[string]any{"expectedSessionId": "", "expectedTimerTaskVersion": task.body["updatedAt"]})
		}()
	}
	one, two := <-results, <-results
	if one.status == 409 {
		one, two = two, one
	}
	h.expect(one, 200, "winner")
	h.expect(two, 409, "loser")
	read := func() resp { return h.expect(h.do("GET", "/api/timer", token, nil), 200, "timer") }
	running := read()
	id := str(running.body, "taskId")
	path := "tasks/" + id + "/"
	first := str(running.body, "sessionId")
	if first == "" {
		t.Fatal("missing session ID")
	}
	old := map[string]any{"expectedSessionId": first}
	h.expect(post("timer/pause", old), 200, "pause")
	h.expect(post(path+"start", map[string]any{"expectedSessionId": "", "expectedTimerTaskVersion": 0}), 409, "stale task")
	h.expect(post(path+"start", map[string]any{"expectedSessionId": ""}), 200, "restart")
	second := str(read().body, "sessionId")
	if second == "" || first == second {
		t.Fatal("expected new session")
	}
	for _, route := range []string{"timer/reset", "timer/toggle", "timer/pause", path + "hold", path + "sync", path + "complete", "tasks/day/end"} {
		h.expect(post(route, old), 409, route)
	}
	h.expect(h.do("PATCH", "/api/"+path+"move", token, map[string]any{"status": "ON_HOLD", "index": 0, "expectedSessionId": first}), 409, "move")
	h.expect(h.do("DELETE", "/api/tasks/"+id, token, old), 409, "stale task deletion")
	h.expect(h.do("DELETE", "/api/workspaces/"+str(ws.body, "data", "workspace", "id"), token, old), 409, "stale workspace deletion")
	h.backdateOpenSession(t, id, 300)
	h.expect(post(path+"sync", map[string]any{"expectedSessionId": second}), 200, "keep working")
	h.expect(post(path+"hold", map[string]any{"expectedSessionId": second, "expectedCommittedSeconds": 0}), 409, "obsolete timeout")
	now := read()
	if str(now.body, "sessionId") != second || num(now.body, "committedSeconds") < 300 || h.openSessions(t, id) != 1 {
		t.Fatal(now.raw)
	}
}

func TestTimerLeaseExpiry(t *testing.T) {
	h := newHarness(t)
	token := h.register("lease")
	post := func(route string, data any) resp { return h.do("POST", "/api/"+route, token, data) }
	h.expect(post("tasks/day/start", nil), 200, "day")
	ws := h.expect(post("workspaces", map[string]any{"name": "Focus"}), 201, "workspace")
	task := h.expect(post("tasks", map[string]any{"title": "Test", "workspaceId": str(ws.body, "data", "workspace", "id")}), 201, "task")
	id := str(task.body, "id")
	running := h.expect(post("timer/start", map[string]any{"taskId": id}), 200, "start")
	sid := str(running.body, "sessionId")
	ctx := context.Background()
	var minutes float64
	if err := h.api.db.QueryRow(ctx, `SELECT extract(epoch from ("leaseUntil"-"startedAt"))/60 FROM task_sessions WHERE id=$1`, sid).Scan(&minutes); err != nil || minutes < 19.9 || minutes > 20.1 {
		t.Fatal(minutes, err)
	}
	old := map[string]any{"expectedSessionId": sid}
	h.expect(post("timer/heartbeat", old), 200, "renew")
	if _, err := h.api.db.Exec(ctx, `UPDATE task_sessions SET "startedAt"=now()-interval '45 minutes',"leaseUntil"=now()-interval '25 minutes' WHERE id=$1`, sid); err != nil {
		t.Fatal(err)
	}
	h.expect(post("timer/heartbeat", old), 409, "late renewal")
	if err := h.api.expireDue(ctx); err != nil {
		t.Fatal(err)
	}
	var status string
	var spent, count int
	err := h.api.db.QueryRow(ctx, `SELECT status,"actualDurationSeconds",(SELECT count(*) FROM daily_activities WHERE "taskId"=$1 AND type='SESSION_COMPLETED') FROM tasks WHERE id=$1`, id).Scan(&status, &spent, &count)
	if err != nil || status != "ON_HOLD" || spent != 1200 || count != 1 {
		t.Fatal(status, spent, count, err)
	}
	h.expect(post("timer/start", map[string]any{"taskId": id}), 200, "restart")
	h.expect(post("timer/heartbeat", old), 409, "prior device")
	if h.openSessions(t, id) != 1 {
		t.Fatal("stale heartbeat changed new session")
	}
}
