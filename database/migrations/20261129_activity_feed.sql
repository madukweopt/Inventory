ALTER TABLE activity_log ADD COLUMN IF NOT EXISTS effective_date date;

-- Stock changes and their audit entries are written in the same transaction.
-- Include older stock history even when it predates the activity log.
CREATE OR REPLACE VIEW activity_feed AS
SELECT COALESCE(l.log_id,-h.history_id::bigint) AS log_id,
       COALESCE(l.occurred_at,h.changed_at::timestamptz) AS occurred_at,
       COALESCE(l.user_id,h.changed_by) AS user_id,COALESCE(l.acting_user_id,h.changed_by) AS acting_user_id,
       l.username,l.acting_username,COALESCE(l.action,h.action || ' a stock change') AS action,
       COALESCE(l.record_type,'Stock change') AS record_type,COALESCE(l.record_id,h.count_id::text) AS record_id,
       COALESCE((h.after_values->>'count_date')::date,(h.before_values->>'count_date')::date,l.effective_date) AS effective_date,
       h.before_values,h.after_values,h.backfilled
FROM activity_log l FULL JOIN stock_change_history h
ON l.record_type IN ('Stock change','Daily usage') AND l.record_id=h.count_id::text AND l.occurred_at=h.changed_at::timestamptz;
