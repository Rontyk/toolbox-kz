CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE rentals
  ADD COLUMN debt INTEGER NOT NULL DEFAULT 0 CHECK (debt >= 0),
  ADD COLUMN debt_paid_at TIMESTAMPTZ;

DROP INDEX uq_rentals_active_cell;

ALTER TABLE rentals ADD CONSTRAINT no_rental_overlap
  EXCLUDE USING gist (cell_id WITH =, tstzrange(start_at, due_at) WITH &&) WHERE (status = 'ACTIVE');
