ALTER TABLE shops ADD COLUMN IF NOT EXISTS appearance jsonb NOT NULL DEFAULT '{}';
ALTER TABLE categories ADD COLUMN IF NOT EXISTS shop_id bigint REFERENCES shops(id);
CREATE INDEX IF NOT EXISTS category_shop ON categories(shop_id);
CREATE TABLE IF NOT EXISTS branch_invites(
 slug varchar(180) PRIMARY KEY, name varchar(150) NOT NULL,email citext NOT NULL,
 token_hash text NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS shop_stock_staff(
 shop_id bigint REFERENCES shops(id) ON DELETE CASCADE,
 user_id bigint REFERENCES users(id) ON DELETE CASCADE,
 PRIMARY KEY(shop_id,user_id));
