CREATE UNIQUE INDEX IF NOT EXISTS one_current_provider ON shop_payment_accounts(shop_id,method,provider) WHERE active;
DROP INDEX IF EXISTS one_current_account;
