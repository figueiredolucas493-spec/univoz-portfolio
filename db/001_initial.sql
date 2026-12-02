CREATE TABLE university (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name text NOT NULL
);
CREATE TABLE campus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES university(id),
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (university_id, id),
  UNIQUE (university_id, name)
);
CREATE TYPE unit_kind AS ENUM ('center', 'department', 'sector');
CREATE TABLE unit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  parent_id uuid,
  kind unit_kind NOT NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  FOREIGN KEY (university_id, campus_id) REFERENCES campus(university_id,id),
  FOREIGN KEY (university_id, campus_id, parent_id) REFERENCES unit(university_id,campus_id,id),
  UNIQUE (university_id, campus_id, id),
  UNIQUE NULLS NOT DISTINCT (university_id, campus_id, parent_id, name),
  CHECK ((kind = 'center') = (parent_id IS NULL))
);
CREATE TYPE user_role AS ENUM ('student', 'teacher', 'local_admin', 'central_admin');
CREATE TABLE account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES university(id),
  campus_id uuid,
  email text NOT NULL CHECK (email = lower(email)),
  registration text,
  name text NOT NULL,
  role user_role NOT NULL,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  CHECK (role = 'central_admin' OR campus_id IS NOT NULL),
  FOREIGN KEY (university_id, campus_id) REFERENCES campus(university_id,id),
  UNIQUE (university_id, id),
  UNIQUE (university_id, email),
  UNIQUE (university_id, registration)
);
CREATE TABLE session (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX session_account_idx ON session(account_id);
CREATE INDEX session_expiry_idx ON session(expires_at);
CREATE TABLE password_recovery (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX recovery_account_idx ON password_recovery(account_id);
CREATE TABLE rate_limit (
  key text NOT NULL,
  bucket timestamptz NOT NULL,
  attempts integer NOT NULL,
  PRIMARY KEY (key,bucket)
);
CREATE INDEX rate_limit_bucket_idx ON rate_limit(bucket);
CREATE TABLE category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES university(id),
  parent_id uuid,
  name text NOT NULL,
  sla_hours integer CHECK (sla_hours BETWEEN 1 AND 8760),
  questions jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(questions) = 'array'),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (university_id,id),
  UNIQUE NULLS NOT DISTINCT (university_id,parent_id,name),
  FOREIGN KEY (university_id,parent_id) REFERENCES category(university_id,id)
);
CREATE TYPE demand_status AS ENUM ('draft','received','triage','handling','waiting','forwarded','done','reopened','cancelled');
CREATE TYPE demand_kind AS ENUM ('complaint','request','suggestion','praise');
CREATE TYPE demand_priority AS ENUM ('low','normal','high','critical');
CREATE SEQUENCE demand_protocol_seq;
CREATE TABLE demand (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol text UNIQUE,
  university_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  unit_id uuid,
  requester_id uuid NOT NULL,
  requester_role user_role NOT NULL CHECK (requester_role IN ('student','teacher')),
  category_id uuid,
  subcategory_id uuid,
  assignee_id uuid,
  kind demand_kind NOT NULL,
  subject text NOT NULL CHECK (char_length(subject) <= 120),
  description text NOT NULL CHECK (char_length(description) <= 2000),
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 160),
  answers jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(answers) = 'object'),
  status demand_status NOT NULL DEFAULT 'draft',
  priority demand_priority NOT NULL DEFAULT 'normal',
  deadline timestamptz,
  registered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  idempotency_key uuid,
  UNIQUE (requester_id,idempotency_key),
  FOREIGN KEY (university_id,campus_id) REFERENCES campus(university_id,id),
  FOREIGN KEY (university_id,campus_id,unit_id) REFERENCES unit(university_id,campus_id,id),
  FOREIGN KEY (university_id,requester_id) REFERENCES account(university_id,id),
  FOREIGN KEY (university_id,assignee_id) REFERENCES account(university_id,id),
  FOREIGN KEY (university_id,category_id) REFERENCES category(university_id,id),
  FOREIGN KEY (university_id,subcategory_id) REFERENCES category(university_id,id),
  CHECK ((status = 'draft') = (registered_at IS NULL)),
  CHECK ((status = 'draft') = (protocol IS NULL)),
  CHECK (status = 'draft' OR (char_length(subject) >= 4 AND char_length(description) >= 12 AND category_id IS NOT NULL))
);
CREATE INDEX demand_university_time_idx ON demand(university_id,registered_at DESC,id);
CREATE INDEX demand_university_updated_idx ON demand(university_id,updated_at DESC,id);
CREATE INDEX demand_campus_time_idx ON demand(university_id,campus_id,registered_at DESC);
CREATE INDEX demand_requester_updated_idx ON demand(requester_id,updated_at DESC,id);
CREATE INDEX demand_category_time_idx ON demand(university_id,category_id,registered_at DESC);
CREATE INDEX demand_status_deadline_idx ON demand(university_id,status,deadline);
CREATE INDEX demand_assignee_idx ON demand(university_id,assignee_id);
CREATE TABLE demand_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  demand_id uuid NOT NULL REFERENCES demand(id),
  actor_id uuid NOT NULL REFERENCES account(id),
  from_status demand_status,
  to_status demand_status NOT NULL,
  reason text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE demand_history ADD UNIQUE (demand_id,id);
CREATE INDEX demand_history_snapshot_idx ON demand_history(demand_id,occurred_at DESC,id DESC);
CREATE INDEX demand_history_done_idx ON demand_history(occurred_at,demand_id) WHERE to_status = 'done';
CREATE TABLE message (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  demand_id uuid NOT NULL REFERENCES demand(id),
  author_id uuid NOT NULL REFERENCES account(id),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 3000),
  internal boolean NOT NULL DEFAULT false,
  staff boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX message_demand_idx ON message(demand_id,created_at,id);
CREATE TABLE attachment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  demand_id uuid NOT NULL REFERENCES demand(id),
  author_id uuid NOT NULL REFERENCES account(id),
  name text NOT NULL,
  mime text NOT NULL CHECK (mime IN ('image/jpeg','image/png','application/pdf')),
  bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 3145728),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachment_demand_idx ON attachment(demand_id);
CREATE TABLE rating (
  demand_id uuid REFERENCES demand(id),
  cycle_id bigint NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '' CHECK (char_length(comment) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (demand_id,cycle_id),
  FOREIGN KEY (demand_id,cycle_id) REFERENCES demand_history(demand_id,id)
);
CREATE TABLE notification (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES account(id),
  demand_id uuid REFERENCES demand(id),
  title text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notification_account_idx ON notification(account_id,created_at DESC);
CREATE TABLE announcement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  university_id uuid NOT NULL REFERENCES university(id),
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  university_id uuid NOT NULL REFERENCES university(id),
  actor_id uuid NOT NULL,
  action text NOT NULL,
  entity_id uuid NOT NULL,
  previous jsonb,
  next jsonb,
  correlation_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (university_id,actor_id) REFERENCES account(university_id,id)
);
CREATE INDEX audit_university_idx ON audit_log(university_id,created_at DESC);
CREATE FUNCTION block_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit log is append-only';
END;
$$;
CREATE TRIGGER audit_log_immutable BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION block_audit_change();

CREATE TABLE demand_submission (
  requester_id uuid NOT NULL REFERENCES account(id),
  key uuid NOT NULL,
  target uuid REFERENCES demand(id),
  fingerprint text NOT NULL,
  demand_id uuid NOT NULL REFERENCES demand(id),
  protocol text,
  version integer NOT NULL,
  PRIMARY KEY (requester_id,key)
);
