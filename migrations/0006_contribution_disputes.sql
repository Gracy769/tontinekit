CREATE TABLE IF NOT EXISTS contribution_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  contribution_id uuid NOT NULL REFERENCES contributions(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES circle_members(id) ON DELETE CASCADE,
  opened_by_uid text NOT NULL,
  explanation text NOT NULL CHECK (char_length(explanation) BETWEEN 5 AND 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  organizer_response text CHECK (organizer_response IS NULL OR char_length(organizer_response) <= 500),
  resolved_by_uid text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contribution_disputes_group_status_idx
  ON contribution_disputes(group_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS contribution_disputes_member_created_idx
  ON contribution_disputes(opened_by_uid, created_at DESC);
