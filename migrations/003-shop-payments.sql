-- Keep each account version immutable for previously placed orders.
CREATE TABLE IF NOT EXISTS shop_payment_accounts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 shop_id bigint NOT NULL REFERENCES shops(id),
 method text NOT NULL CHECK(method IN ('bank_transfer','momo')),
 provider varchar(80) NOT NULL,
 account_number varchar(34) NOT NULL,
 holder varchar(120) NOT NULL,
 qr bytea NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_current_provider ON shop_payment_accounts(shop_id,method,provider) WHERE active;
ALTER TABLE payments
 ADD COLUMN IF NOT EXISTS shop_order_id bigint REFERENCES shop_orders(id),
 ADD COLUMN IF NOT EXISTS account_id bigint REFERENCES shop_payment_accounts(id),
 ADD COLUMN IF NOT EXISTS buyer_email varchar(255),
 ADD COLUMN IF NOT EXISTS reported_at timestamptz,
 ADD COLUMN IF NOT EXISTS review_note varchar(250);
CREATE UNIQUE INDEX IF NOT EXISTS one_payment_per_shop_order ON payments(shop_order_id) WHERE shop_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS order_payments_lookup ON payments(order_id);

CREATE TABLE IF NOT EXISTS payment_notifications(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 payment_id bigint NOT NULL REFERENCES payments(id),
 user_id bigint NOT NULL REFERENCES users(id),
 kind text NOT NULL CHECK(kind IN ('reported','confirmed','check')),
 title text NOT NULL, message text NOT NULL,
 email varchar(255) NOT NULL, sent_at timestamptz, attempted_at timestamptz,
 read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_owner ON payment_notifications(user_id,id DESC);
