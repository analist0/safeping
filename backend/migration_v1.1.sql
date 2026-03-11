-- SafePing v1.1.0 Migration
-- Run this if you have an existing DB and are upgrading from v1.0.0
-- For PostgreSQL:

ALTER TABLE families ADD COLUMN IF NOT EXISTS invite_code VARCHAR(10) UNIQUE;

-- For SQLite (does not support IF NOT EXISTS on ALTER TABLE):
-- ALTER TABLE families ADD COLUMN invite_code VARCHAR(10);

-- After running, restart the server. Existing families will get
-- invite codes auto-generated on their next GET /families/{id} request.
