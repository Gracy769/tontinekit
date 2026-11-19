ALTER TABLE circle_cycles ADD COLUMN IF NOT EXISTS closed_at timestamptz;
ALTER TABLE circle_cycles ADD COLUMN IF NOT EXISTS payout_member_id uuid REFERENCES circle_members(id) ON DELETE SET NULL;
ALTER TABLE circle_cycles ADD COLUMN IF NOT EXISTS payout_amount_xof integer;
ALTER TABLE circle_cycles ADD COLUMN IF NOT EXISTS close_note text;
ALTER TABLE circle_members ADD COLUMN IF NOT EXISTS payout_position integer;
WITH ranked AS (SELECT id, row_number() OVER (PARTITION BY group_id ORDER BY created_at, id) AS position FROM circle_members)
UPDATE circle_members m SET payout_position = ranked.position FROM ranked WHERE ranked.id = m.id AND m.payout_position IS NULL;

CREATE TABLE IF NOT EXISTS contribution_catchup_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  cycle_id uuid NOT NULL REFERENCES circle_cycles(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES circle_members(id) ON DELETE CASCADE,
  plan text NOT NULL CHECK (char_length(plan) BETWEEN 3 AND 500),
  target_date date,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contribution_catchup_cycle_idx ON contribution_catchup_plans(cycle_id, member_id);

CREATE TABLE IF NOT EXISTS circle_rule_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  contribution_xof integer NOT NULL,
  frequency text NOT NULL CHECK (frequency IN ('weekly','monthly')),
  due_day integer NOT NULL CHECK (due_day BETWEEN 0 AND 28),
  payout_order jsonb NOT NULL DEFAULT '[]'::jsonb,
  rules text NOT NULL DEFAULT '',
  actor_uid text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS circle_rule_versions_group_idx ON circle_rule_versions(group_id, created_at DESC);
INSERT INTO circle_rule_versions(group_id, contribution_xof, frequency, due_day, payout_order, rules, actor_uid, created_at)
SELECT g.id, g.contribution_xof, g.frequency, g.due_day,
  COALESCE((SELECT jsonb_agg(m.id ORDER BY m.payout_position) FROM circle_members m WHERE m.group_id = g.id), '[]'::jsonb), '', g.owner_uid, g.created_at
FROM circles g WHERE NOT EXISTS (SELECT 1 FROM circle_rule_versions v WHERE v.group_id = g.id);

CREATE TABLE IF NOT EXISTS contribution_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  contribution_id uuid NOT NULL REFERENCES contributions(id) ON DELETE CASCADE,
  r2_key text,
  data_base64 text,
  private_note text,
  content_type text,
  file_name text,
  size_bytes integer NOT NULL DEFAULT 0,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS contribution_evidence_entry_idx ON contribution_evidence(contribution_id, created_at DESC);
