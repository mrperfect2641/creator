CREATE TABLE IF NOT EXISTS creators(email text PRIMARY KEY,password text NOT NULL,username text UNIQUE,data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id text PRIMARY KEY,email text NOT NULL REFERENCES creators ON DELETE CASCADE,expires bigint NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE TABLE IF NOT EXISTS resets(id uuid PRIMARY KEY,email text UNIQUE NOT NULL REFERENCES creators ON DELETE CASCADE,expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS throttle(key text PRIMARY KEY,count integer NOT NULL,expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS mail_queue(id uuid PRIMARY KEY,recipient text NOT NULL,subject text NOT NULL,body text NOT NULL,reset_id uuid REFERENCES resets ON DELETE CASCADE,attempts integer NOT NULL DEFAULT 0,due timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS mail_due ON mail_queue(due);
CREATE TABLE IF NOT EXISTS google_accounts(
  subject text PRIMARY KEY,
  email text UNIQUE NOT NULL REFERENCES creators(email) ON DELETE CASCADE
);
