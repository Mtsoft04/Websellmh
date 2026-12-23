ALTER TABLE shops ADD COLUMN IF NOT EXISTS order_manager_id bigint REFERENCES users(id);
