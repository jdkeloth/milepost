-- Milepost privacy-first anonymous edge WebApp visits analytics (Cloudflare D1)
-- Stores NO IP addresses, NO personal identifiers, and NO cookies.

CREATE TABLE IF NOT EXISTS webapp_visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visit_date TEXT NOT NULL,
  visited_at TEXT NOT NULL,
  path TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'global',
  iso_country TEXT NOT NULL DEFAULT 'XX',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  referrer_host TEXT NOT NULL DEFAULT 'direct',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_webapp_visits_date ON webapp_visits(visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_webapp_visits_country ON webapp_visits(iso_country);
CREATE INDEX IF NOT EXISTS idx_webapp_visits_path ON webapp_visits(path);
CREATE INDEX IF NOT EXISTS idx_webapp_visits_utm ON webapp_visits(utm_source, utm_campaign);
