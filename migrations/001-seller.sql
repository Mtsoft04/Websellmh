ALTER TABLE shops ADD COLUMN IF NOT EXISTS contact_email varchar(255);
ALTER TABLE shops ADD COLUMN IF NOT EXISTS mail_attempt_at timestamptz;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS mail_sent_at timestamptz;

CREATE TABLE IF NOT EXISTS admin_challenges (
  user_id bigint PRIMARY KEY REFERENCES users(id),
  code_hash text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shop_followers (
  shop_id bigint REFERENCES shops(id),
  user_id bigint REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(shop_id,user_id)
);

CREATE TABLE IF NOT EXISTS shop_vouchers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id bigint NOT NULL REFERENCES shops(id),
  code varchar(24) UNIQUE NOT NULL,
  percent integer NOT NULL CHECK(percent BETWEEN 1 AND 100),
  minimum bigint NOT NULL DEFAULT 0 CHECK(minimum>=0),
  audience text NOT NULL CHECK(audience IN ('all','followers','buyers')),
  expires_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS vouchers_shop ON shop_vouchers(shop_id);
CREATE TABLE IF NOT EXISTS voucher_uses (
  voucher_id bigint REFERENCES shop_vouchers(id),
  user_id bigint REFERENCES users(id),
  order_id bigint UNIQUE NOT NULL REFERENCES orders(id),
  discount bigint NOT NULL CHECK(discount>0),
  PRIMARY KEY(voucher_id,user_id)
);

CREATE TABLE IF NOT EXISTS shop_media (
  id uuid PRIMARY KEY,
  product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  picture bytea NOT NULL
);

CREATE OR REPLACE FUNCTION shop_eligible(sid bigint, uid bigint, audience text)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT CASE audience
    WHEN 'all' THEN true
    WHEN 'followers' THEN EXISTS (SELECT FROM shop_followers WHERE shop_id=sid AND user_id=uid)
    WHEN 'buyers' THEN EXISTS (
      SELECT FROM shop_orders so JOIN orders o ON o.id=so.order_id
      WHERE so.shop_id=sid AND o.user_id=uid AND so.status NOT IN ('cancelled','returned'))
    ELSE false END
$$;

INSERT INTO categories(name,slug)
SELECT * FROM (VALUES ('Áo thun','ao-thun'),('Áo khoác','ao-khoac'),('Quần jeans','quan-jeans'),
('Giày','giay'),('Balo','balo'),('Đồng hồ','dong-ho')) AS initial(name,slug)
WHERE NOT EXISTS (SELECT FROM categories)
ON CONFLICT DO NOTHING;
