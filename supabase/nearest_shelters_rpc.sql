-- Supabase RPC: nearest_shelters
-- Returns the N closest shelters to a given lat/lng, ordered by distance.
-- Uses Haversine formula — no PostGIS required.
--
-- Usage (from Python/JS):
--   supabase.rpc('nearest_shelters', {'_lat': 32.08, '_lng': 34.78, '_limit': 5}).execute()

CREATE OR REPLACE FUNCTION nearest_shelters(
    _lat   double precision,
    _lng   double precision,
    _limit integer DEFAULT 5
)
RETURNS TABLE (
    id               uuid,
    city             text,
    name             text,
    address          text,
    lat              double precision,
    lng              double precision,
    shelter_type     text,
    capacity         integer,
    accessible       boolean,
    status           text,
    confidence_score numeric,
    distance_km      double precision
)
LANGUAGE sql
STABLE
AS $$
    SELECT
        id, city, name, address, lat, lng, shelter_type, capacity, accessible, status, confidence_score,
        -- Haversine distance in km (no PostGIS required)
        6371.0 * 2 * ASIN(SQRT(
            POWER(SIN(RADIANS(lat  - _lat ) / 2), 2) +
            COS(RADIANS(_lat)) * COS(RADIANS(lat)) *
            POWER(SIN(RADIANS(lng  - _lng ) / 2), 2)
        )) AS distance_km
    FROM shelters
    WHERE
        status IS DISTINCT FROM 'stale'
        -- Bounding box pre-filter for performance (~11km box)
        AND lat BETWEEN _lat - 0.1 AND _lat + 0.1
        AND lng BETWEEN _lng - 0.1 AND _lng + 0.1
    ORDER BY distance_km ASC
    LIMIT _limit;
$$;
