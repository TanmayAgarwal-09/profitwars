CREATE TABLE users (
  id serial PRIMARY KEY,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  theme text NOT NULL CHECK (theme IN ('iron','thor','cap','spider','verse')),
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT true,
  weekly_goal numeric(14,2),
  failed_logins int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE TABLE categories (
  id serial PRIMARY KEY,
  name text NOT NULL,
  owner_id int REFERENCES users(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX categories_name_idx ON categories (lower(name), COALESCE(owner_id, 0));
CREATE TABLE profit_entries (
  id serial PRIMARY KEY,
  user_id int NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category_id int NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  activity_date date NOT NULL,
  revenue numeric(14,2) NOT NULL CHECK (revenue >= 0),
  expenses numeric(14,2) NOT NULL CHECK (expenses >= 0),
  net_profit numeric(14,2) GENERATED ALWAYS AS (revenue - expenses) STORED,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX entries_user_date_idx ON profit_entries(user_id, activity_date);
CREATE INDEX entries_date_idx ON profit_entries(activity_date);
CREATE TABLE competition_weeks (
  id serial PRIMARY KEY,
  start_date date NOT NULL UNIQUE,
  end_date date NOT NULL UNIQUE,
  archived boolean NOT NULL DEFAULT false,
  finalized_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE TABLE weekly_results (
  id serial PRIMARY KEY,
  week_id int NOT NULL REFERENCES competition_weeks(id) ON DELETE CASCADE,
  user_id int NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  rank int NOT NULL,
  net_profit numeric(14,2) NOT NULL,
  task_count int NOT NULL,
  UNIQUE (week_id, user_id)
);
CREATE TABLE settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  start_day int NOT NULL DEFAULT 1 CHECK (start_day BETWEEN 0 AND 6),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  competition_start date NOT NULL,
  grace_hours int NOT NULL DEFAULT 12 CHECK (grace_hours BETWEEN 0 AND 72),
  public_amounts boolean NOT NULL DEFAULT true
);
CREATE TABLE audit_logs (
  id serial PRIMARY KEY,
  actor_id int NOT NULL REFERENCES users(id),
  owner_id int REFERENCES users(id),
  entry_id int,
  action text NOT NULL,
  before jsonb,
  after jsonb,
  flags text[] NOT NULL DEFAULT '{}',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entry_idx ON audit_logs(entry_id);
CREATE INDEX audit_created_idx ON audit_logs(created_at DESC);
