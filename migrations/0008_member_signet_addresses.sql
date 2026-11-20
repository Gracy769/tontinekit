ALTER TABLE circle_members
  ADD COLUMN IF NOT EXISTS signet_address text,
  ADD COLUMN IF NOT EXISTS signet_address_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS signet_address_confirmed_by_uid text;

ALTER TABLE circle_members
  DROP CONSTRAINT IF EXISTS circle_members_signet_address_format_check;

ALTER TABLE circle_members
  ADD CONSTRAINT circle_members_signet_address_format_check
  CHECK (signet_address IS NULL OR signet_address ~* '^(tb1|bcrt1|[mn2])[a-zA-HJ-NP-Z0-9]{20,90}$');
