-- CSDL website bán quần áo nhiều người bán (PostgreSQL 14+)
CREATE EXTENSION IF NOT EXISTS citext;

-- ========== 1. TÀI KHOẢN & ĐĂNG NHẬP ==========
CREATE TABLE users (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username          CITEXT UNIQUE,
  email             CITEXT UNIQUE,
  phone             VARCHAR(20) UNIQUE,
  password_hash     TEXT,
  full_name         VARCHAR(150),
  avatar_url        TEXT,
  email_verified_at TIMESTAMPTZ,
  phone_verified_at TIMESTAMPTZ,
  status            VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','locked','deleted')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (username IS NOT NULL OR email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TABLE user_identities (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider         VARCHAR(20) NOT NULL CHECK (provider IN ('google')),
  provider_user_id VARCHAR(255) NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_user_id),
  UNIQUE (user_id, provider)
);

CREATE TABLE otp_codes (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone       VARCHAR(20) NOT NULL,
  code_hash   TEXT NOT NULL,
  purpose     VARCHAR(20) NOT NULL CHECK (purpose IN ('register','login','reset_password')),
  attempts    SMALLINT NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_otp_phone ON otp_codes (phone, created_at DESC);

CREATE TABLE user_sessions (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id            BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  user_agent         TEXT,
  ip_address         INET,
  expires_at         TIMESTAMPTZ NOT NULL,
  revoked_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_user ON user_sessions (user_id);

CREATE TABLE user_roles (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role    VARCHAR(20) NOT NULL CHECK (role IN ('customer','seller','admin')),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE addresses (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_name VARCHAR(150) NOT NULL,
  phone          VARCHAR(20) NOT NULL,
  province       VARCHAR(100) NOT NULL,
  ward           VARCHAR(100) NOT NULL,
  street         VARCHAR(255) NOT NULL,
  is_default     BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE UNIQUE INDEX uq_default_address ON addresses (user_id) WHERE is_default;

-- ========== 2. NGƯỜI BÁN & SẢN PHẨM ==========
CREATE TABLE shops (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id    BIGINT NOT NULL UNIQUE REFERENCES users(id),
  name        VARCHAR(150) NOT NULL,
  slug        VARCHAR(180) NOT NULL UNIQUE,
  description TEXT,
  logo_url    TEXT,
  status      VARCHAR(20) NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','approved','suspended')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  parent_id BIGINT REFERENCES categories(id),
  name      VARCHAR(100) NOT NULL,
  slug      VARCHAR(120) NOT NULL UNIQUE
);

CREATE TABLE brands (
  id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE products (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id     BIGINT NOT NULL REFERENCES shops(id),
  category_id BIGINT NOT NULL REFERENCES categories(id),
  brand_id    BIGINT REFERENCES brands(id),
  name        VARCHAR(255) NOT NULL,
  slug        VARCHAR(280) NOT NULL UNIQUE,
  description TEXT,
  material    VARCHAR(100),
  gender      VARCHAR(10) CHECK (gender IN ('male','female','unisex','kids')),
  status      VARCHAR(20) NOT NULL DEFAULT 'draft'
              CHECK (status IN ('draft','active','hidden','banned')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_shop ON products (shop_id);
CREATE INDEX idx_products_category ON products (category_id) WHERE status = 'active';

CREATE TABLE product_variants (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku        VARCHAR(64) UNIQUE,
  color      VARCHAR(50) NOT NULL,
  size       VARCHAR(20) NOT NULL,
  price      NUMERIC(12,0) NOT NULL CHECK (price >= 0),
  stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (product_id, color, size)
);

CREATE TABLE product_images (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color      VARCHAR(50),
  url        TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX idx_images_product ON product_images (product_id, sort_order);

-- ========== 3. GIỎ HÀNG ==========
CREATE TABLE carts (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cart_items (
  cart_id    BIGINT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (cart_id, variant_id)
);

-- ========== 4. ĐƠN HÀNG, THANH TOÁN, ĐÁNH GIÁ ==========
CREATE TABLE orders (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id          BIGINT NOT NULL REFERENCES users(id),
  recipient_name   VARCHAR(150) NOT NULL,
  recipient_phone  VARCHAR(20) NOT NULL,
  shipping_address TEXT NOT NULL,
  total_amount     NUMERIC(14,0) NOT NULL CHECK (total_amount >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_user ON orders (user_id, created_at DESC);

CREATE TABLE shop_orders (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id     BIGINT NOT NULL REFERENCES orders(id),
  shop_id      BIGINT NOT NULL REFERENCES shops(id),
  shipping_fee NUMERIC(12,0) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  status       VARCHAR(20) NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','confirmed','shipping','completed','cancelled','returned')),
  UNIQUE (order_id, shop_id)
);
CREATE INDEX idx_shop_orders_shop ON shop_orders (shop_id, status);

CREATE TABLE order_items (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_order_id BIGINT NOT NULL REFERENCES shop_orders(id),
  variant_id    BIGINT NOT NULL REFERENCES product_variants(id),
  product_name  VARCHAR(255) NOT NULL,
  color         VARCHAR(50) NOT NULL,
  size          VARCHAR(20) NOT NULL,
  unit_price    NUMERIC(12,0) NOT NULL CHECK (unit_price >= 0),
  quantity      INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE payments (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id        BIGINT NOT NULL REFERENCES orders(id),
  method          VARCHAR(20) NOT NULL CHECK (method IN ('cod','bank_transfer','momo','vnpay')),
  amount          NUMERIC(14,0) NOT NULL CHECK (amount >= 0),
  status          VARCHAR(20) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','paid','failed','refunded','cancelled')),
  transaction_ref VARCHAR(100) UNIQUE,
  paid_at         TIMESTAMPTZ
);

CREATE TABLE reviews (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_item_id BIGINT NOT NULL UNIQUE REFERENCES order_items(id),
  rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
