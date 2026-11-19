CREATE TABLE IF NOT EXISTS circles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_uid text NOT NULL,
  name text NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  contribution_xof integer NOT NULL CHECK (contribution_xof BETWEEN 1 AND 100000000),
  frequency text NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS circles_owner_created_idx ON circles (owner_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS circle_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 2 AND 80),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS circle_members_group_idx ON circle_members (group_id, created_at);

CREATE TABLE IF NOT EXISTS contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES circle_members(id) ON DELETE CASCADE,
  amount_xof integer NOT NULL CHECK (amount_xof BETWEEN 1 AND 100000000),
  note text CHECK (note IS NULL OR length(note) <= 120),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contributions_group_created_idx ON contributions (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS contributions_member_idx ON contributions (member_id);

CREATE TABLE IF NOT EXISTS wallet_challenges (
  id uuid PRIMARY KEY,
  user_uid text NOT NULL,
  address text NOT NULL,
  message text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_challenges_user_idx ON wallet_challenges (user_uid, expires_at);

CREATE TABLE IF NOT EXISTS bitcoin_wallets (
  user_uid text PRIMARY KEY,
  address text NOT NULL UNIQUE,
  network text NOT NULL CHECK (network = 'signet'),
  linked_at timestamptz NOT NULL DEFAULT now()
);
