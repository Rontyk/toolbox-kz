CREATE TABLE documents (
  user_id UUID PRIMARY KEY REFERENCES users (id),
  full_name TEXT NOT NULL,
  iin_hash TEXT NOT NULL UNIQUE,
  iin_encrypted TEXT NOT NULL,
  iin_last4 TEXT NOT NULL,
  number_encrypted TEXT NOT NULL,
  consent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
