ALTER TABLE cycle_signet_receipts
  ADD COLUMN IF NOT EXISTS verification_status text;

UPDATE cycle_signet_receipts
SET verification_status = CASE WHEN confirmed THEN 'confirmed' ELSE 'unconfirmed' END
WHERE verification_status IS NULL;

ALTER TABLE cycle_signet_receipts
  ALTER COLUMN verification_status SET DEFAULT 'pending',
  ALTER COLUMN verification_status SET NOT NULL,
  ALTER COLUMN verified_at DROP NOT NULL,
  ALTER COLUMN verified_at DROP DEFAULT;

ALTER TABLE cycle_signet_receipts
  DROP CONSTRAINT IF EXISTS cycle_signet_receipts_verification_status_check;

ALTER TABLE cycle_signet_receipts
  ADD CONSTRAINT cycle_signet_receipts_verification_status_check
  CHECK (verification_status IN ('pending', 'unconfirmed', 'confirmed', 'rejected'));
