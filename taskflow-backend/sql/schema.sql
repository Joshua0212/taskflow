-- TaskFlow Database Schema
-- PostgreSQL 14+

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  username    TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,  -- bcrypt hash
  name        TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('admin','manager','user')) DEFAULT 'user',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Seed default admin (password: admin123)
INSERT INTO users (id, username, password, name, role)
VALUES (
  'admin-001',
  'admin',
  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', -- admin123
  'Administrator',
  'admin'
) ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- WORK SCHEDULES
-- ============================================================
CREATE TABLE IF NOT EXISTS work_schedules (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name        TEXT NOT NULL,
  start_hour  INTEGER NOT NULL DEFAULT 9,
  end_hour    INTEGER NOT NULL DEFAULT 18,
  active      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO work_schedules (id, name, start_hour, end_hour, active)
VALUES ('ws-default', 'Standard Workday', 9, 18, TRUE)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- TASKS
-- ============================================================
CREATE TABLE IF NOT EXISTS tasks (
  id                  TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_by            TEXT REFERENCES users(id) ON DELETE SET NULL,
  title               TEXT NOT NULL,
  requestor           TEXT NOT NULL,
  priority            INTEGER NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
  start_time          TIMESTAMPTZ NOT NULL,
  deadline            TIMESTAMPTZ NOT NULL,
  description         JSONB DEFAULT '[]'::jsonb,  -- [{text, checked}]
  done                BOOLEAN DEFAULT FALSE,
  done_at             TIMESTAMPTZ,
  cancelled           BOOLEAN DEFAULT FALSE,
  cancel_reason       TEXT,
  is_multi_personnel  BOOLEAN DEFAULT FALSE,
  multi_group_id      TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_done ON tasks(done);

-- ============================================================
-- LEAVES
-- ============================================================
CREATE TABLE IF NOT EXISTS leaves (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  type        TEXT NOT NULL CHECK (type IN ('lieu','loa','awol')),
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  reason      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leaves_user_id ON leaves(user_id);

-- ============================================================
-- LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS logs (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  task_id     TEXT,
  task_title  TEXT,
  action      TEXT NOT NULL,
  actor_name  TEXT NOT NULL,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  timestamp   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_logs_user_id ON logs(user_id);
CREATE INDEX IF NOT EXISTS idx_logs_timestamp ON logs(timestamp DESC);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  body        TEXT,
  task_id     TEXT,
  read        BOOLEAN DEFAULT FALSE,
  metadata    JSONB,
  timestamp   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifs_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifs_read ON notifications(read);

-- ============================================================
-- SESSIONS (for token invalidation on logout)
-- ============================================================
CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti         TEXT PRIMARY KEY,
  revoked_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-cleanup revoked tokens older than 7 days
CREATE OR REPLACE FUNCTION cleanup_revoked_tokens() RETURNS void AS $$
BEGIN
  DELETE FROM revoked_tokens WHERE revoked_at < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql;
