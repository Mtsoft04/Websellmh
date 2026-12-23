-- Keep the previous payment states and record cancelled COD separately.
ALTER TABLE payments DROP CONSTRAINT payments_status_check,
  ADD CONSTRAINT payments_status_check CHECK (status IN ('pending','paid','failed','refunded','cancelled'));
