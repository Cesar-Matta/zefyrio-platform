-- 0015_rate_limits.sql
-- Durable request counters shared by every server instance, for actions that
-- write data or cost money. Buckets hold a user id or a hashed IP, never a raw IP.
-- Rows older than a day are pruned opportunistically.

CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket       TEXT        NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  hits         INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);

CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON public.rate_limits (window_start);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rate_limits FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rate_limits TO service_role;

-- Adds p_cost hits (negative to refund a failed action) in the current fixed
-- window; true while the bucket is within its limit.
CREATE OR REPLACE FUNCTION public.rate_limit_hit(p_bucket TEXT, p_limit BIGINT, p_window_seconds INTEGER, p_cost INTEGER DEFAULT 1)
RETURNS BOOLEAN
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  w TIMESTAMPTZ;
  n INTEGER;
BEGIN
  IF p_window_seconds <= 0 OR p_limit <= 0 THEN
    RETURN TRUE;
  END IF;
  w := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);

  INSERT INTO public.rate_limits AS r (bucket, window_start, hits)
  VALUES (p_bucket, w, greatest(p_cost, 0))
  ON CONFLICT (bucket, window_start) DO UPDATE SET hits = greatest(r.hits + p_cost, 0)
  RETURNING hits INTO n;

  IF random() < 0.01 THEN
    DELETE FROM public.rate_limits WHERE window_start < now() - INTERVAL '1 day';
  END IF;

  RETURN n <= p_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.rate_limit_hit(TEXT, BIGINT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rate_limit_hit(TEXT, BIGINT, INTEGER, INTEGER) TO service_role;
