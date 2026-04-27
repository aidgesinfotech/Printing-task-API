-- Add gallery (JSON array of {url, type: 'image'|'video'}) and google_location columns
ALTER TABLE hoardings
  ADD COLUMN IF NOT EXISTS gallery JSON NULL COMMENT 'Array of {url, type, caption}',
  ADD COLUMN IF NOT EXISTS google_location TEXT NULL COMMENT 'Google Maps embed URL or place URL';
