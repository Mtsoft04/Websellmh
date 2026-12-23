ALTER TABLE shops ADD COLUMN IF NOT EXISTS cover_url text;
CREATE TABLE IF NOT EXISTS shop_profile_images (
  shop_id bigint NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('avatar','cover')),
  id uuid UNIQUE NOT NULL,
  picture bytea NOT NULL,
  PRIMARY KEY(shop_id,kind)
);
