ALTER TABLE circles ADD COLUMN IF NOT EXISTS due_day integer NOT NULL DEFAULT 1;
ALTER TABLE circles DROP CONSTRAINT IF EXISTS circles_due_day_check;
ALTER TABLE circles ADD CONSTRAINT circles_due_day_check CHECK (due_day BETWEEN 0 AND 28);

ALTER TABLE circle_members ADD COLUMN IF NOT EXISTS user_uid text;
CREATE UNIQUE INDEX IF NOT EXISTS circle_members_group_user_idx ON circle_members (group_id, user_uid) WHERE user_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS circle_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  due_date date NOT NULL,
  payout_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, due_date)
);
CREATE INDEX IF NOT EXISTS circle_cycles_group_due_idx ON circle_cycles (group_id, due_date);

ALTER TABLE contributions ADD COLUMN IF NOT EXISTS cycle_id uuid REFERENCES circle_cycles(id);
ALTER TABLE contributions ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE contributions ADD COLUMN IF NOT EXISTS confirmed_by_uid text;
ALTER TABLE contributions ADD COLUMN IF NOT EXISTS client_request_id text;
CREATE UNIQUE INDEX IF NOT EXISTS contributions_idempotency_idx ON contributions (created_by, client_request_id) WHERE client_request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS circle_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES circle_members(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_by text NOT NULL,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by_uid text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS circle_invites_member_idx ON circle_invites (member_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS circle_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  actor_uid text NOT NULL,
  member_id uuid REFERENCES circle_members(id) ON DELETE SET NULL,
  contribution_id uuid REFERENCES contributions(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS circle_audit_events_group_created_idx ON circle_audit_events (group_id, created_at DESC);

WITH contributions_to_assign AS (
  SELECT c.id, c.group_id, g.frequency, g.due_day, c.created_at::date AS paid_date,
    CASE WHEN g.frequency = 'monthly' THEN
      CASE WHEN c.created_at::date >= date_trunc('month', c.created_at)::date + (g.due_day - 1)
        THEN date_trunc('month', c.created_at)::date + (g.due_day - 1)
        ELSE (date_trunc('month', c.created_at) - interval '1 month')::date + (g.due_day - 1) END
    ELSE c.created_at::date - ((extract(isodow FROM c.created_at)::integer - CASE WHEN g.due_day = 0 THEN 7 ELSE g.due_day END + 7) % 7)
    END AS due_date
  FROM contributions c JOIN circles g ON g.id = c.group_id WHERE c.cycle_id IS NULL
), cycle_dates AS (
  INSERT INTO circle_cycles (group_id, due_date, payout_date)
  SELECT DISTINCT group_id, due_date, due_date + 3 FROM contributions_to_assign
  ON CONFLICT (group_id, due_date) DO NOTHING
  RETURNING id, group_id, due_date
)
UPDATE contributions c SET cycle_id = cc.id
FROM contributions_to_assign a JOIN circle_cycles cc ON cc.group_id = a.group_id AND cc.due_date = a.due_date
WHERE c.id = a.id;

INSERT INTO circle_cycles (group_id, due_date, payout_date)
SELECT g.id, schedule.due_date::date, schedule.due_date::date + 3
FROM circles g
CROSS JOIN LATERAL generate_series(
  CASE WHEN g.frequency = 'monthly' THEN date_trunc('month', current_date - interval '2 months') + ((g.due_day - 1) * interval '1 day')
    ELSE (current_date - ((extract(isodow FROM current_date)::integer - CASE WHEN g.due_day = 0 THEN 7 ELSE g.due_day END + 7) % 7) - 28)::timestamp END,
  CASE WHEN g.frequency = 'monthly' THEN date_trunc('month', current_date + interval '6 months') + ((g.due_day - 1) * interval '1 day')
    ELSE (current_date - ((extract(isodow FROM current_date)::integer - CASE WHEN g.due_day = 0 THEN 7 ELSE g.due_day END + 7) % 7) + 84)::timestamp END,
  CASE WHEN g.frequency = 'monthly' THEN interval '1 month' ELSE interval '1 week' END
) AS schedule(due_date)
ON CONFLICT (group_id, due_date) DO NOTHING;

INSERT INTO circle_audit_events (group_id, actor_uid, member_id, contribution_id, event_type, details, created_at)
SELECT c.group_id, c.created_by, c.member_id, c.id, 'contribution.recorded', jsonb_build_object('amountXof', c.amount_xof, 'note', c.note), c.created_at
FROM contributions c
WHERE NOT EXISTS (SELECT 1 FROM circle_audit_events e WHERE e.contribution_id = c.id AND e.event_type = 'contribution.recorded');
