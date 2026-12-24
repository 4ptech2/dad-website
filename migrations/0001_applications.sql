-- Entries with the same number belong to one person. What the club adds about that person (updated_at,
-- status, status_at and notes) stands on all of them, so that deleting one of them never loses it.
CREATE TABLE applications (
  id                 TEXT PRIMARY KEY,
  created_at         TEXT NOT NULL,                 -- UTC, ISO 8601
  updated_at         TEXT NOT NULL,                 -- the last time the club changed something
  status             TEXT NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new','contacted','approved','declined','withdrawn')),
  status_at          TEXT NOT NULL,                 -- since when. Decides when the entry is deleted
  full_name          TEXT NOT NULL,
  phone_e164         TEXT NOT NULL,
  email              TEXT NOT NULL,
  area               TEXT NOT NULL,
  games              TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(games)),
  age_confirmed      INTEGER NOT NULL CHECK (age_confirmed = 1),
  contact_consent_at TEXT NOT NULL,
  whatsapp_opt_in    INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_opt_in IN (0, 1)),
  notice_version     TEXT NOT NULL,                 -- which privacy notice they saw
  source             TEXT,
  medium             TEXT,
  campaign           TEXT,
  needs_review       INTEGER NOT NULL DEFAULT 0 CHECK (needs_review IN (0, 1)),
  duplicate_of       TEXT REFERENCES applications(id) ON DELETE SET NULL,
  notes              TEXT NOT NULL DEFAULT '',
  owner_told         INTEGER NOT NULL DEFAULT 0 CHECK (owner_told IN (0, 1))
);
CREATE INDEX applications_created ON applications (created_at DESC);
CREATE INDEX applications_status  ON applications (status, created_at DESC);
CREATE INDEX applications_phone   ON applications (phone_e164);

-- Who did what in the admin list. Never store names, numbers or notes here.
CREATE TABLE admin_events (
  id             INTEGER PRIMARY KEY,
  at             TEXT NOT NULL,
  actor          TEXT NOT NULL,                     -- the admin's sign-in email
  action         TEXT NOT NULL
                 CHECK (action IN ('view','status','note','review','correct','export','erase')),
  application_id TEXT,                              -- kept after erasure as proof
  detail         TEXT                               -- e.g. "new > contacted", "142 rows"
);
CREATE INDEX admin_events_at ON admin_events (at DESC);

-- Recent tries at the form, to stop floods. Holds a code for each network, never an address.
-- Tries older than ten minutes go at the next try, or that night.
CREATE TABLE tries (
  network TEXT NOT NULL,
  at      INTEGER NOT NULL                          -- milliseconds since 1970
);
CREATE INDEX tries_network ON tries (network, at);
