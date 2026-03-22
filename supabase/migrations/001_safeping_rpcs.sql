-- ============================================================
-- SafePing — production RPCs + view
-- Run once in Supabase SQL editor (or via supabase db push)
-- ============================================================

-- ──────────────────────────────────────────────────────────
-- 1. family_dashboard_view
--    Secure: callers only see families they belong to.
--    We use SECURITY DEFINER + auth.uid() check so the
--    function can join across tables without per-table RLS
--    needing to be bypassed.
-- ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION family_dashboard_view(p_family_id uuid)
RETURNS TABLE (
  family_id   uuid,
  family_name text,
  user_id     uuid,
  full_name   text,
  role        text,
  status      text,
  lat         double precision,
  lng         double precision,
  updated_at  timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Guard: caller must be a member of the requested family
  SELECT
    f.id          AS family_id,
    f.name        AS family_name,
    fm.user_id,
    p.full_name,
    fm.role,
    us.status,
    us.lat,
    us.lng,
    us.updated_at
  FROM   families       f
  JOIN   family_members fm ON fm.family_id = f.id
  JOIN   profiles       p  ON p.id         = fm.user_id
  LEFT JOIN user_status us ON us.user_id   = fm.user_id
                          AND us.family_id = f.id
  WHERE  f.id = p_family_id
    AND  EXISTS (
           SELECT 1 FROM family_members m2
           WHERE m2.family_id = p_family_id
             AND m2.user_id   = auth.uid()
         )
  ORDER BY fm.role DESC, p.full_name;
$$;

-- Grant to authenticated users only
REVOKE ALL ON FUNCTION family_dashboard_view(uuid) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION family_dashboard_view(uuid) TO authenticated;


-- ──────────────────────────────────────────────────────────
-- 2. join_family_by_code
--    Finds family by invite_code, adds auth.uid() as member
--    (idempotent — does nothing if already a member).
--    Returns the family_id.
-- ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION join_family_by_code(code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id uuid;
  v_uid       uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = 'P0001';
  END IF;

  -- Find family
  SELECT id INTO v_family_id
  FROM   families
  WHERE  invite_code = trim(upper(code))
  LIMIT  1;

  IF v_family_id IS NULL THEN
    RAISE EXCEPTION 'family_not_found' USING ERRCODE = 'P0002';
  END IF;

  -- Insert member (skip silently if already joined)
  INSERT INTO family_members (family_id, user_id, role)
  VALUES (v_family_id, v_uid, 'member')
  ON CONFLICT (family_id, user_id) DO NOTHING;

  RETURN v_family_id;
END;
$$;

REVOKE ALL ON FUNCTION join_family_by_code(text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION join_family_by_code(text) TO authenticated;


-- ──────────────────────────────────────────────────────────
-- 3. insert_alert
--    Upserts an alert row; deduplicates by (source, external_id).
--    On conflict: updates started_at only if the new value is
--    earlier (keeps the canonical first-seen time), and merges
--    payload with JSONB concat so no data is lost.
--    Callable by service-role (backend worker) or authenticated
--    users with the 'admin' role.
-- ──────────────────────────────────────────────────────────

-- Unique constraint required for ON CONFLICT — add if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE  conname = 'alerts_source_external_id_key'
  ) THEN
    ALTER TABLE alerts
      ADD CONSTRAINT alerts_source_external_id_key
      UNIQUE (source, external_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION insert_alert(
  city        text,
  area        text,
  source      text,
  external_id text,
  started_at  timestamptz,
  payload     jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id  uuid;
  v_uid uuid := auth.uid();
BEGIN
  -- Allow: service-role (uid is null) OR authenticated admin
  IF v_uid IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM profiles WHERE id = v_uid AND role = 'admin'
    ) THEN
      RAISE EXCEPTION 'insufficient_privilege' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO alerts (city, area, source, external_id, started_at, payload, active)
  VALUES (
    trim(city),
    trim(area),
    trim(lower(source)),
    trim(external_id),
    started_at,
    payload,
    true
  )
  ON CONFLICT (source, external_id) DO UPDATE
    SET
      -- Keep earliest started_at (first-seen canonical time)
      started_at = LEAST(alerts.started_at, EXCLUDED.started_at),
      -- Merge payloads — new keys win on overlap
      payload    = alerts.payload || EXCLUDED.payload,
      -- Re-activate if a duplicate arrives for an expired alert
      active     = true,
      updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION insert_alert(text,text,text,text,timestamptz,jsonb) FROM PUBLIC;
-- Backend worker uses service-role key → bypasses RLS, no grant needed
-- Grant to authenticated admins if needed:
GRANT EXECUTE ON FUNCTION insert_alert(text,text,text,text,timestamptz,jsonb) TO authenticated;


-- ──────────────────────────────────────────────────────────
-- RLS policies (add only what is missing)
-- ──────────────────────────────────────────────────────────

-- profiles: users see/edit only their own row
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (id = auth.uid());

-- families: visible to members
ALTER TABLE families ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "families_select_member" ON families;
CREATE POLICY "families_select_member" ON families
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members
      WHERE family_members.family_id = families.id
        AND family_members.user_id   = auth.uid()
    )
  );

-- family_members: visible to same-family members
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "family_members_select" ON family_members;
CREATE POLICY "family_members_select" ON family_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members fm2
      WHERE fm2.family_id = family_members.family_id
        AND fm2.user_id   = auth.uid()
    )
  );

-- user_status: members of the same family see each other's status
ALTER TABLE user_status ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_status_select" ON user_status;
CREATE POLICY "user_status_select" ON user_status
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM family_members fm
      WHERE fm.family_id = user_status.family_id
        AND fm.user_id   = auth.uid()
    )
  );

DROP POLICY IF EXISTS "user_status_upsert_own" ON user_status;
CREATE POLICY "user_status_upsert_own" ON user_status
  FOR ALL USING (user_id = auth.uid());

-- alerts: public read, insert via RPC only
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alerts_select_all" ON alerts;
CREATE POLICY "alerts_select_all" ON alerts
  FOR SELECT USING (true);

-- shelters: public read
ALTER TABLE shelters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "shelters_select_all" ON shelters;
CREATE POLICY "shelters_select_all" ON shelters
  FOR SELECT USING (true);


-- ──────────────────────────────────────────────────────────
-- Realtime: enable for tables that the client subscribes to
-- ──────────────────────────────────────────────────────────
ALTER PUBLICATION supabase_realtime ADD TABLE user_status;
ALTER PUBLICATION supabase_realtime ADD TABLE alerts;
