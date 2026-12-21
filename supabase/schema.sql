-- Liga Salvadoreña (EA Sports FC 27) — Idempotent Supabase Schema & Admin RLS Helper
-- Run in Supabase Dashboard -> SQL Editor if any columns or admin RLS policies are missing.

-- 1. Ensure expected columns exist on `members`
ALTER TABLE IF EXISTS public.members
  ADD COLUMN IF NOT EXISTS first_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS email text DEFAULT '',
  ADD COLUMN IF NOT EXISTS role text DEFAULT 'player',
  ADD COLUMN IF NOT EXISTS country text DEFAULT 'SV',
  ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'America/El_Salvador',
  ADD COLUMN IF NOT EXISTS platform text DEFAULT 'PlayStation',
  ADD COLUMN IF NOT EXISTS division text DEFAULT '',
  ADD COLUMN IF NOT EXISTS discord_username text DEFAULT '',
  ADD COLUMN IF NOT EXISTS twitch_username text DEFAULT '',
  ADD COLUMN IF NOT EXISTS quote text DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone text DEFAULT '',
  ADD COLUMN IF NOT EXISTS rating numeric(3,1) DEFAULT 6.0,
  ADD COLUMN IF NOT EXISTS color text DEFAULT '#10b981',
  ADD COLUMN IF NOT EXISTS avatar_url text DEFAULT '',
  ADD COLUMN IF NOT EXISTS auth_user_id uuid;

-- 2. Ensure expected columns exist on `leagues`
ALTER TABLE IF EXISTS public.leagues
  ADD COLUMN IF NOT EXISTS season text DEFAULT 'Season 1',
  ADD COLUMN IF NOT EXISTS game text DEFAULT 'EA Sports FC 27',
  ADD COLUMN IF NOT EXISTS start_date text DEFAULT '',
  ADD COLUMN IF NOT EXISTS end_date text DEFAULT '',
  ADD COLUMN IF NOT EXISTS max_clubs integer DEFAULT 20,
  ADD COLUMN IF NOT EXISTS no_show_penalty boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS two_party_verify boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS ai_score_ocr boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS discord_webhook text DEFAULT '',
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS champion_id text DEFAULT '',
  ADD COLUMN IF NOT EXISTS format text DEFAULT 'round_robin',
  ADD COLUMN IF NOT EXISTS match_legs text DEFAULT 'single',
  ADD COLUMN IF NOT EXISTS final_legs text DEFAULT 'single',
  ADD COLUMN IF NOT EXISTS member_ids jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS team_names jsonb DEFAULT '{}'::jsonb;

-- 3. Link MrMerino's Supabase Auth account (melvin.merino@gmail.com) as admin
UPDATE public.members m
SET
  auth_user_id = u.id,
  role = 'admin'
FROM auth.users u
WHERE lower(u.email) = 'melvin.merino@gmail.com'
  AND lower(m.gamertag) = 'mrmerino';

-- 4. Helper function to check whether the signed-in Supabase user is an admin
CREATE OR REPLACE FUNCTION public.is_league_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'melvin.merino@gmail.com'
    OR EXISTS (
      SELECT 1
      FROM public.members m
      WHERE m.auth_user_id = auth.uid()
        AND lower(coalesce(m.role, '')) = 'admin'
    );
$$;

-- 4. Admin write policies for `members` and `leagues`
DROP POLICY IF EXISTS "Admins can insert members" ON public.members;
CREATE POLICY "Admins can insert members"
  ON public.members FOR INSERT
  TO authenticated
  WITH CHECK (public.is_league_admin());

DROP POLICY IF EXISTS "Admins can update any member" ON public.members;
CREATE POLICY "Admins can update any member"
  ON public.members FOR UPDATE
  TO authenticated
  USING (public.is_league_admin() OR auth_user_id = auth.uid())
  WITH CHECK (public.is_league_admin() OR auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can delete members" ON public.members;
CREATE POLICY "Admins can delete members"
  ON public.members FOR DELETE
  TO authenticated
  USING (public.is_league_admin());

-- 4b. Secure Profile Claiming & Email Auto-Linking RPC Functions
-- Allows an authenticated player (Google, Discord, Magic Link, or Email/Password)
-- to securely bind their Supabase account to an unclaimed member profile without
-- allowing profile hijacking or role escalation.
CREATE OR REPLACE FUNCTION public.claim_member_profile(target_member_id text)
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_existing public.members;
  v_target public.members;
  v_updated public.members;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to claim a profile.';
  END IF;

  -- Check if caller already owns a member profile
  SELECT * INTO v_existing
  FROM public.members
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF FOUND THEN
    IF v_existing.id::text = target_member_id THEN
      RETURN v_existing;
    END IF;
    RAISE EXCEPTION 'Your account is already linked to another player profile (%).', v_existing.gamertag;
  END IF;

  -- Locate target member profile
  SELECT * INTO v_target
  FROM public.members
  WHERE id::text = target_member_id
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Player profile not found.';
  END IF;

  IF v_target.auth_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'This player profile has already been claimed.';
  END IF;

  -- If an admin assigned an email to this profile, require an exact email match
  IF coalesce(trim(v_target.email), '') <> ''
     AND v_email <> lower(trim(v_target.email)) THEN
    RAISE EXCEPTION 'This profile is reserved for a different email address. Sign in with the assigned email.';
  END IF;

  UPDATE public.members
  SET
    auth_user_id = v_uid,
    email = CASE
      WHEN coalesce(trim(email), '') = '' AND v_email <> '' THEN v_email
      ELSE email
    END
  WHERE id::text = target_member_id
    AND auth_user_id IS NULL
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unable to claim profile. It may have just been claimed by someone else.';
  END IF;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_member_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_member_profile(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.auto_link_member_by_email()
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  v_existing public.members;
  v_updated public.members;
BEGIN
  IF v_uid IS NULL OR v_email = '' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_existing
  FROM public.members
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF FOUND THEN
    RETURN v_existing;
  END IF;

  UPDATE public.members
  SET auth_user_id = v_uid
  WHERE id = (
    SELECT id
    FROM public.members
    WHERE auth_user_id IS NULL
      AND lower(trim(coalesce(email, ''))) = v_email
    LIMIT 1
  )
  AND auth_user_id IS NULL
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.auto_link_member_by_email() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auto_link_member_by_email() TO authenticated;

DROP POLICY IF EXISTS "Admins can create leagues" ON public.leagues;
CREATE POLICY "Admins can create leagues"
  ON public.leagues FOR INSERT
  TO authenticated
  WITH CHECK (public.is_league_admin());

DROP POLICY IF EXISTS "Admins can update leagues" ON public.leagues;
CREATE POLICY "Admins can update leagues"
  ON public.leagues FOR UPDATE
  TO authenticated
  USING (public.is_league_admin())
  WITH CHECK (public.is_league_admin());

DROP POLICY IF EXISTS "Admins can delete leagues" ON public.leagues;
CREATE POLICY "Admins can delete leagues"
  ON public.leagues FOR DELETE
  TO authenticated
  USING (public.is_league_admin());

-- 6. Ensure fixtures columns & scheduling/admin policies exist
ALTER TABLE IF EXISTS public.fixtures
  ADD COLUMN IF NOT EXISTS league_id text,
  ADD COLUMN IF NOT EXISTS gw integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS date text DEFAULT '',
  ADD COLUMN IF NOT EXISTS home_id text,
  ADD COLUMN IF NOT EXISTS away_id text,
  ADD COLUMN IF NOT EXISTS scheduled_at text DEFAULT '',
  ADD COLUMN IF NOT EXISTS scheduled_by text DEFAULT '',
  ADD COLUMN IF NOT EXISTS schedule_status text DEFAULT 'unscheduled',
  ADD COLUMN IF NOT EXISTS schedule_note text DEFAULT '';

DROP POLICY IF EXISTS "Admins can insert fixtures" ON public.fixtures;
CREATE POLICY "Admins can insert fixtures"
  ON public.fixtures FOR INSERT
  TO authenticated
  WITH CHECK (public.is_league_admin());

DROP POLICY IF EXISTS "Admins can update fixtures" ON public.fixtures;
DROP POLICY IF EXISTS "Players and admins can schedule fixtures" ON public.fixtures;
CREATE POLICY "Players and admins can schedule fixtures"
  ON public.fixtures FOR UPDATE
  TO authenticated
  USING (
    public.is_league_admin()
    OR EXISTS (
      SELECT 1
      FROM public.members m
      WHERE m.auth_user_id = auth.uid()
        AND (m.id::text = fixtures.home_id::text OR m.id::text = fixtures.away_id::text)
    )
  )
  WITH CHECK (
    public.is_league_admin()
    OR EXISTS (
      SELECT 1
      FROM public.members m
      WHERE m.auth_user_id = auth.uid()
        AND (m.id::text = fixtures.home_id::text OR m.id::text = fixtures.away_id::text)
    )
  );

DROP POLICY IF EXISTS "Admins can delete fixtures" ON public.fixtures;
CREATE POLICY "Admins can delete fixtures"
  ON public.fixtures FOR DELETE
  TO authenticated
  USING (public.is_league_admin());

-- 7. Ensure matches columns & policies allow all league members to review submitted matches and proof/media
ALTER TABLE IF EXISTS public.matches
  ADD COLUMN IF NOT EXISTS league_id text,
  ADD COLUMN IF NOT EXISTS gw integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS date text DEFAULT '',
  ADD COLUMN IF NOT EXISTS home_id text,
  ADD COLUMN IF NOT EXISTS away_id text,
  ADD COLUMN IF NOT EXISTS home_score integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS away_score integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS submitted_by text DEFAULT '',
  ADD COLUMN IF NOT EXISTS submitted_at text DEFAULT '',
  ADD COLUMN IF NOT EXISTS upload_ip text DEFAULT '',
  ADD COLUMN IF NOT EXISTS proof_url text DEFAULT '';

DROP POLICY IF EXISTS "League members can view submitted matches" ON public.matches;
CREATE POLICY "League members can view submitted matches"
  ON public.matches FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can submit matches" ON public.matches;
CREATE POLICY "Authenticated users can submit matches"
  ON public.matches FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "League members and admins can update matches" ON public.matches;
CREATE POLICY "League members and admins can update matches"
  ON public.matches FOR UPDATE
  TO authenticated
  USING (public.is_league_admin() OR auth.uid() IS NOT NULL)
  WITH CHECK (public.is_league_admin() OR auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "League members and admins can delete disputed matches" ON public.matches;
CREATE POLICY "League members and admins can delete disputed matches"
  ON public.matches FOR DELETE
  TO authenticated
  USING (public.is_league_admin() OR auth.uid() IS NOT NULL);

-- 8. Custom Awards & Special Plaques table (Trophy Case)
CREATE TABLE IF NOT EXISTS public.custom_awards (
  id text PRIMARY KEY,
  member_id text NOT NULL,
  league_id text DEFAULT '',
  title text NOT NULL,
  category text DEFAULT 'special',
  note text DEFAULT '',
  awarded_by text DEFAULT 'Admin',
  awarded_at text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.custom_awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view custom awards" ON public.custom_awards;
CREATE POLICY "Anyone can view custom awards"
  ON public.custom_awards FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert custom awards" ON public.custom_awards;
CREATE POLICY "Admins can insert custom awards"
  ON public.custom_awards FOR INSERT
  TO authenticated
  WITH CHECK (public.is_league_admin());

DROP POLICY IF EXISTS "Admins can delete custom awards" ON public.custom_awards;
CREATE POLICY "Admins can delete custom awards"
  ON public.custom_awards FOR DELETE
  TO authenticated
  USING (public.is_league_admin());


