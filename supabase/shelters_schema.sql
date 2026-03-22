-- ============================================================
-- SafePing — Public Shelters Table
-- ============================================================
-- Multi-source shelter aggregator schema.
-- Run in Supabase SQL editor after the main schema.sql.
--
-- Sources: Govmap (nationwide), Tel Aviv GIS, Haifa ArcGIS, others.
-- Dedup key: (source_name, external_id)
-- Geo index allows nearest-shelter queries via Haversine SQL.
-- ============================================================

CREATE TABLE IF NOT EXISTS shelters (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id      text,                          -- source's own ID; NULL for HTML-scraped
  city             text NOT NULL,
  name             text,
  address          text,
  lat              double precision,
  lng              double precision,
  shelter_type     text,                          -- "ממ"ד" | "מקלט ציבורי" | "מרחב מוגן"
  capacity         integer,
  accessible       boolean,
  status           text DEFAULT 'unknown',        -- 'open' | 'closed' | 'unknown' | 'stale'
  source_type      text NOT NULL,                 -- 'govmap' | 'city_gis' | 'arcgis' | 'html_page'
  source_name      text NOT NULL,                 -- 'govmap' | 'tel_aviv' | 'haifa' | ...
  source_url       text,
  confidence_score numeric(3,2) DEFAULT 0.50,
  raw_json         jsonb,
  first_seen_at    timestamptz DEFAULT now(),
  last_seen_at     timestamptz DEFAULT now(),

  CONSTRAINT shelters_source_external_uq UNIQUE (source_name, external_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS shelters_city_idx    ON shelters(city);
CREATE INDEX IF NOT EXISTS shelters_geo_idx     ON shelters(lat, lng);
CREATE INDEX IF NOT EXISTS shelters_address_idx ON shelters(address);
CREATE INDEX IF NOT EXISTS shelters_status_idx  ON shelters(status);

-- RLS: public read (same pattern as all SafePing tables)
ALTER TABLE shelters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "shelters_public_read"
  ON shelters FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "shelters_service_write"
  ON shelters FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Enable realtime (optional — for live status updates)
-- ALTER PUBLICATION supabase_realtime ADD TABLE shelters;

COMMENT ON TABLE shelters IS
  'Public shelter/safe-room data aggregated from Govmap, municipal GIS, and city pages.';
