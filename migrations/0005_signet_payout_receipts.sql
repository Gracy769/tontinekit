CREATE TABLE IF NOT EXISTS cycle_signet_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  cycle_id uuid NOT NULL REFERENCES circle_cycles(id) ON DELETE CASCADE,
  payout_member_id uuid REFERENCES circle_members(id) ON DELETE SET NULL,
  recipient_address text NOT NULL,
  amount_sats bigint NOT NULL CHECK (amount_sats > 0),
  txid text NOT NULL CHECK (txid ~ '^[0-9a-f]{64}$'),
  confirmed boolean NOT NULL DEFAULT false,
  block_height integer,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cycle_id, txid)
);
CREATE INDEX IF NOT EXISTS cycle_signet_receipts_group_cycle_idx ON cycle_signet_receipts(group_id, cycle_id, created_at DESC);
