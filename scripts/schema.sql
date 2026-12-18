CREATE TABLE IF NOT EXISTS creators(email text PRIMARY KEY,password text NOT NULL,username text UNIQUE,data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id text PRIMARY KEY,email text NOT NULL REFERENCES creators ON DELETE CASCADE,expires bigint NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE TABLE IF NOT EXISTS resets(id uuid PRIMARY KEY,email text UNIQUE NOT NULL REFERENCES creators ON DELETE CASCADE,expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS throttle(key text PRIMARY KEY,count integer NOT NULL,expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS mail_queue(id uuid PRIMARY KEY,recipient text NOT NULL,subject text NOT NULL,body text NOT NULL,reset_id uuid REFERENCES resets ON DELETE CASCADE,attempts integer NOT NULL DEFAULT 0,due timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS mail_due ON mail_queue(due);
CREATE TABLE IF NOT EXISTS razorpay_orders(
  id text PRIMARY KEY,
  creator text NOT NULL REFERENCES creators(email),
  amount integer NOT NULL CHECK(amount > 0),
  draft jsonb,
  payment text UNIQUE,
  outcome text CHECK(outcome IN ('requested','refund_due')),
  created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS razorpay_abandoned ON razorpay_orders(created) WHERE payment IS NULL;
CREATE TABLE IF NOT EXISTS google_accounts(
  subject text PRIMARY KEY,
  email text UNIQUE NOT NULL REFERENCES creators(email) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS creator_events(
  id uuid PRIMARY KEY,
  creator text NOT NULL REFERENCES creators(email) ON DELETE CASCADE,
  visitor text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('landing','click','form','request')),
  occurred bigint NOT NULL,
  ip inet
);
CREATE INDEX IF NOT EXISTS creator_events_time ON creator_events(creator,occurred DESC);
CREATE INDEX IF NOT EXISTS creator_events_expiry ON creator_events(occurred);
CREATE INDEX IF NOT EXISTS creator_events_ip_expiry ON creator_events(occurred) WHERE ip IS NOT NULL;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS registered_at bigint;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS signup_method text;
CREATE TABLE IF NOT EXISTS admin_sessions(
 id text PRIMARY KEY, expires bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS account_activity(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text NOT NULL REFERENCES creators(email) ON DELETE CASCADE,
 occurred bigint NOT NULL, kind text NOT NULL, label text NOT NULL,
 page text, area text, device text, ip inet
);
CREATE INDEX IF NOT EXISTS activity_recent ON account_activity(occurred DESC,id DESC);
CREATE INDEX IF NOT EXISTS activity_account ON account_activity(email,occurred DESC,id DESC);
CREATE TABLE IF NOT EXISTS guide_guest_activity(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 visit text NOT NULL, occurred bigint NOT NULL,
 kind text NOT NULL, label text NOT NULL, area text NOT NULL, device text NOT NULL
);
CREATE INDEX IF NOT EXISTS guide_guest_recent ON guide_guest_activity(occurred DESC,id DESC);
