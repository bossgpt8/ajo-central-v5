-- One-time additive schema for the member portal's external PostgreSQL database.
-- Apply to the Vercel-connected database before deploying the member portal.
-- Development schema is managed separately with `pnpm --filter @workspace/db run push`.

BEGIN;

CREATE TABLE ajo_member_accounts (
  id text PRIMARY KEY,
  person_id text REFERENCES ajo_people(id) ON DELETE RESTRICT,
  phone text NOT NULL,
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  pin_hash text NOT NULL,
  failed_pin_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  reset_token_hash text,
  reset_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ajo_member_accounts_phone_unique ON ajo_member_accounts(phone);
CREATE INDEX ajo_member_accounts_person_idx ON ajo_member_accounts(person_id);

CREATE TABLE ajo_member_sessions (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES ajo_member_accounts(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  csrf_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ajo_member_sessions_token_unique ON ajo_member_sessions(token_hash);
CREATE INDEX ajo_member_sessions_account_idx ON ajo_member_sessions(account_id);
CREATE INDEX ajo_member_sessions_expiry_idx ON ajo_member_sessions(expires_at);

CREATE TABLE ajo_member_access (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES ajo_member_accounts(id) ON DELETE CASCADE,
  group_id text NOT NULL REFERENCES ajo_groups(id) ON DELETE RESTRICT,
  member_id text NOT NULL REFERENCES ajo_members(id) ON DELETE RESTRICT,
  approved_by text NOT NULL REFERENCES ajo_users(id) ON DELETE RESTRICT,
  approved_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ajo_member_access_account_group_unique ON ajo_member_access(account_id, group_id);
CREATE INDEX ajo_member_access_account_idx ON ajo_member_access(account_id);
CREATE INDEX ajo_member_access_group_idx ON ajo_member_access(group_id);

CREATE TABLE ajo_member_join_requests (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES ajo_member_accounts(id) ON DELETE RESTRICT,
  group_id text NOT NULL REFERENCES ajo_groups(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending',
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by text REFERENCES ajo_users(id) ON DELETE RESTRICT,
  member_id text REFERENCES ajo_members(id) ON DELETE RESTRICT,
  reason text NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX ajo_member_join_requests_pending_unique
  ON ajo_member_join_requests(account_id, group_id) WHERE status = 'pending';
CREATE INDEX ajo_member_join_requests_status_idx ON ajo_member_join_requests(status, requested_at);
CREATE INDEX ajo_member_join_requests_account_idx ON ajo_member_join_requests(account_id);

CREATE TABLE ajo_member_correction_requests (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES ajo_member_accounts(id) ON DELETE RESTRICT,
  group_id text NOT NULL REFERENCES ajo_groups(id) ON DELETE RESTRICT,
  member_id text NOT NULL REFERENCES ajo_members(id) ON DELETE RESTRICT,
  record_member_id text NOT NULL REFERENCES ajo_members(id) ON DELETE RESTRICT,
  record_type text NOT NULL,
  record_id text NOT NULL,
  details text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by text REFERENCES ajo_users(id) ON DELETE RESTRICT,
  review_note text NOT NULL DEFAULT ''
);
CREATE INDEX ajo_member_correction_requests_status_idx
  ON ajo_member_correction_requests(status, created_at);
CREATE INDEX ajo_member_correction_requests_group_idx ON ajo_member_correction_requests(group_id);
CREATE INDEX ajo_member_correction_requests_account_idx ON ajo_member_correction_requests(account_id);
CREATE UNIQUE INDEX ajo_member_correction_requests_pending_unique
  ON ajo_member_correction_requests(account_id, group_id, record_type, record_id)
  WHERE status = 'pending';

CREATE TABLE ajo_member_auth_limits (
  subject_hash text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ajo_member_auth_limits_updated_idx ON ajo_member_auth_limits(updated_at);

COMMIT;
