ALTER TABLE circle_cycles ADD COLUMN IF NOT EXISTS planned_contribution_xof integer;
ALTER TABLE circle_cycles ADD COLUMN IF NOT EXISTS planned_member_count integer;
UPDATE circle_cycles c SET planned_contribution_xof = g.contribution_xof,
  planned_member_count = COALESCE((SELECT COUNT(*)::int FROM circle_members m WHERE m.group_id = g.id), 0)
FROM circles g WHERE g.id = c.group_id AND (c.planned_contribution_xof IS NULL OR c.planned_member_count IS NULL);
ALTER TABLE circle_cycles ALTER COLUMN planned_contribution_xof SET NOT NULL;
ALTER TABLE circle_cycles ALTER COLUMN planned_member_count SET NOT NULL;
