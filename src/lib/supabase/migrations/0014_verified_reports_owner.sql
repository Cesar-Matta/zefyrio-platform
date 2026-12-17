-- 0014_verified_reports_owner.sql
-- Ties each signed mission report to the pilot and flight that issued it.
-- Every issue is a new, immutable row with a random server-assigned folio, so a
-- printed copy always verifies exactly what was printed and nobody can claim or
-- overwrite another pilot's folio. Rows outlive their flight or pilot.

ALTER TABLE public.verified_reports
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.flight_sessions(id) ON DELETE SET NULL;

-- Give reports issued before this migration their owner, using the original
-- folio formula (date + first 4 id chars). A folio shared by several flights is
-- ambiguous and stays unowned.
WITH legacy AS (
  SELECT r.folio, min(f.id::text)::uuid AS session_id, min(f.user_id::text)::uuid AS user_id
  FROM public.verified_reports r
  JOIN public.flight_sessions f
    ON r.folio = 'ZEF-' || to_char(f.started_at AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' || upper(left(f.id::text, 4))
  WHERE r.session_id IS NULL
  GROUP BY r.folio
  HAVING count(*) = 1
)
UPDATE public.verified_reports r
SET user_id = legacy.user_id, session_id = legacy.session_id
FROM legacy
WHERE r.folio = legacy.folio;

CREATE INDEX IF NOT EXISTS verified_reports_user_idx ON public.verified_reports (user_id);
CREATE INDEX IF NOT EXISTS verified_reports_session_idx ON public.verified_reports (session_id);
