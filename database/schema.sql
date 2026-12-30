BEGIN;
CREATE TABLE IF NOT EXISTS groups (
 id uuid PRIMARY KEY, name text NOT NULL CHECK (length(trim(name)) > 0),
 location text NOT NULL DEFAULT '', sf_amount_cents bigint NOT NULL CHECK (sf_amount_cents >= 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS group_members (
 group_id uuid NOT NULL REFERENCES groups(id) ON DELETE RESTRICT,
 id uuid NOT NULL, name text NOT NULL, phone text NOT NULL,
 role text NOT NULL CHECK (role IN ('member','secretary','chairperson')),
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
 joined_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,id), UNIQUE(group_id,phone)
);
CREATE TABLE IF NOT EXISTS group_invitations (
 id uuid PRIMARY KEY, group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE, created_by uuid NOT NULL,
 expires_at timestamptz NOT NULL, revoked_at timestamptz,
 FOREIGN KEY (group_id,created_by) REFERENCES group_members(group_id,id)
);
CREATE TABLE IF NOT EXISTS group_sessions (
 token_hash text PRIMARY KEY, group_id uuid NOT NULL,
 member_id uuid NOT NULL, expires_at timestamptz NOT NULL,
 FOREIGN KEY (group_id,member_id) REFERENCES group_members(group_id,id)
);
CREATE TABLE IF NOT EXISTS group_state (
 group_id uuid PRIMARY KEY REFERENCES groups(id) ON DELETE RESTRICT,
 revision bigint NOT NULL DEFAULT 0,
 document jsonb NOT NULL DEFAULT '{}'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS group_transactions (
 group_id uuid NOT NULL REFERENCES groups(id) ON DELETE RESTRICT,
 id uuid NOT NULL, member_id uuid,
 occurred_on date NOT NULL, category text NOT NULL,
 method text NOT NULL CHECK(method IN ('Cash','Account')),
 direction text NOT NULL CHECK(direction IN ('in','out')),
 amount_cents bigint NOT NULL CHECK(amount_cents > 0),
 note text NOT NULL DEFAULT '', source_id uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,id),
 FOREIGN KEY(group_id,member_id) REFERENCES group_members(group_id,id)
);
CREATE INDEX IF NOT EXISTS idx_transactions_group_date ON group_transactions(group_id,occurred_on);
CREATE INDEX IF NOT EXISTS idx_members_group ON group_members(group_id);
CREATE TABLE IF NOT EXISTS group_audit (
 group_id uuid NOT NULL REFERENCES groups(id), id uuid NOT NULL,
 actor_id uuid, action text NOT NULL, detail jsonb NOT NULL,
 occurred_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,id),
 FOREIGN KEY(group_id,actor_id) REFERENCES group_members(group_id,id)
);
COMMIT;
