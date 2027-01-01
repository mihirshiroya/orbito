-- +goose Up
-- Sessions already open at migration have no deadline until the first heartbeat.
ALTER TABLE task_sessions ADD COLUMN "leaseUntil" timestamp(3);
CREATE INDEX timer_lease_due ON task_sessions ("leaseUntil") WHERE "endedAt" IS NULL;

-- +goose StatementBegin
CREATE FUNCTION orbito_expire_timer(uid text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
  s task_sessions%ROWTYPE;
  t tasks%ROWTYPE;
  cutoff timestamp;
  seconds integer;
  daily text;
  stamp timestamp := clock_timestamp() AT TIME ZONE 'UTC';
BEGIN
  IF NOT EXISTS (SELECT FROM task_sessions WHERE "userId"=uid AND "endedAt" IS NULL AND "leaseUntil" <= stamp)
  THEN RETURN false; END IF;

  -- Same lock as both APIs. Recheck after any competing heartbeat or completion.
  PERFORM pg_advisory_xact_lock(hashtextextended(uid,0));
  SELECT * INTO s FROM task_sessions WHERE "userId"=uid AND "endedAt" IS NULL AND "leaseUntil" <= stamp FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO STRICT t FROM tasks WHERE id=s."taskId" AND "userId"=uid FOR UPDATE;
  cutoff := s."leaseUntil";
  seconds := greatest(0, floor(extract(epoch FROM cutoff-s."startedAt"))::int);
  UPDATE task_sessions SET "endedAt"=cutoff,"durationSeconds"=seconds,"updatedAt"=stamp WHERE id=s.id;
  UPDATE tasks SET status='ON_HOLD',"actualDurationSeconds"="actualDurationSeconds"+seconds,
    position=(SELECT coalesce(max(position)+1,0) FROM tasks WHERE "userId"=uid AND "workspaceId"=t."workspaceId" AND status='ON_HOLD'),
    "updatedAt"=stamp WHERE id=t.id;
  UPDATE tasks SET position=position-1,"updatedAt"=stamp
    WHERE "userId"=uid AND "workspaceId"=t."workspaceId" AND status='IN_PROGRESS' AND position>t.position;
  INSERT INTO daily_analytics(id,"userId","analyticsDate","createdTaskCount","completedTaskCount","totalSessions","totalFocusSeconds","createdAt","updatedAt")
    VALUES(gen_random_uuid()::text,uid,cutoff::date,0,0,1,seconds,stamp,stamp)
    ON CONFLICT ("userId","analyticsDate") DO UPDATE SET "totalSessions"=daily_analytics."totalSessions"+1,
    "totalFocusSeconds"=daily_analytics."totalFocusSeconds"+seconds,"updatedAt"=stamp RETURNING id INTO daily;
  INSERT INTO daily_activities(id,"dailyAnalyticsId","taskId",type,metadata,"createdAt") VALUES
    (gen_random_uuid()::text,daily,t.id,'SESSION_COMPLETED',jsonb_build_object('taskId',t.id,'seconds',seconds),cutoff),
    (gen_random_uuid()::text,daily,t.id,'STATUS_CHANGED',jsonb_build_object('taskId',t.id,'from',t.status,'to','ON_HOLD','reason','heartbeat_timeout'),cutoff);
  RETURN true;
END $$;
-- +goose StatementEnd

-- +goose Down
DROP FUNCTION orbito_expire_timer(text);
DROP INDEX timer_lease_due;
ALTER TABLE task_sessions DROP COLUMN "leaseUntil";
