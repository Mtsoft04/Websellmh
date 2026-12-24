-- Existing customers must explicitly join through a shop link.
ALTER TABLE users ADD COLUMN IF NOT EXISTS customer_shop_id bigint REFERENCES shops(id);
CREATE INDEX IF NOT EXISTS users_customer_shop ON users(customer_shop_id);

CREATE OR REPLACE FUNCTION account_shop(account_id bigint) RETURNS bigint
LANGUAGE sql STABLE AS $$
 SELECT coalesce(s.id,u.customer_shop_id)
 FROM users u LEFT JOIN shops s ON s.owner_id=u.id
 WHERE u.id=account_id AND u.status='active'
$$;

-- Keep global email/username uniqueness for platform logins and OAuth.
ALTER TABLE users ADD COLUMN IF NOT EXISTS customer_email citext;
ALTER TABLE users ADD COLUMN IF NOT EXISTS customer_login citext;
CREATE UNIQUE INDEX IF NOT EXISTS customer_email_per_shop ON users(customer_shop_id,customer_email);
CREATE UNIQUE INDEX IF NOT EXISTS customer_login_per_shop ON users(customer_shop_id,customer_login);
