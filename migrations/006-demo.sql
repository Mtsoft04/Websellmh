CREATE SCHEMA IF NOT EXISTS shopsell_demo;
CREATE TABLE IF NOT EXISTS shopsell_demo.users(id int PRIMARY KEY, nickname text NOT NULL);
CREATE TABLE IF NOT EXISTS shopsell_demo.shops(id int PRIMARY KEY, name text NOT NULL, owner_id int REFERENCES shopsell_demo.users);
CREATE TABLE IF NOT EXISTS shopsell_demo.categories(id int PRIMARY KEY, name text NOT NULL,image text NOT NULL);
CREATE TABLE IF NOT EXISTS shopsell_demo.products(id int PRIMARY KEY, shop_id int REFERENCES shopsell_demo.shops, category_id int REFERENCES shopsell_demo.categories, name text NOT NULL, price int NOT NULL);
CREATE TABLE IF NOT EXISTS shopsell_demo.purchases(user_id int PRIMARY KEY REFERENCES shopsell_demo.users,product_id int REFERENCES shopsell_demo.products);
INSERT INTO shopsell_demo.users SELECT i,(ARRAY['An','Minh','Lan','Bảo','Linh','Ngọc','Hà','Trang','Huy','Phúc'])[1+i%10]||i FROM generate_series(1,10000) i ON CONFLICT DO NOTHING;
INSERT INTO shopsell_demo.shops SELECT i,n,i::int FROM unnest(ARRAY['Mây Studio','Lụa Việt','Gió Store','Hạ Boutique','An Nhiên','Sóng Xanh','Mộc Wear','Sân Ga','Nắng Sớm','Phố Nhỏ','Lam House','Ban Mai','Bờ Cát','Lá Xanh','Góc Phố','Nâu Studio','Hoa Giấy','Vòm Trời','Dạo Phố','Hải Đăng']) WITH ORDINALITY t(n,i) ON CONFLICT DO NOTHING;
INSERT INTO shopsell_demo.categories SELECT i,n,img FROM unnest(
 ARRAY['Áo thun','Áo khoác','Quần jeans','Giày','Balo','Đồng hồ','Áo thun cổ tròn','Áo khoác nhẹ','Jeans ống suông','Giày dạo phố','Balo du lịch','Đồng hồ thời trang','Áo thun unisex','Áo khoác nam','Jeans cơ bản','Giày thể thao','Balo đi học','Đồng hồ đeo tay','Áo thun hè','Áo khoác đi chơi'],
 ARRAY['tee','jacket','jeans','shoe','bag','watch','tee','jacket','jeans','shoe','bag','watch','tee','jacket','jeans','shoe','bag','watch','tee','jacket']) WITH ORDINALITY t(n,img,i) ON CONFLICT DO NOTHING;
INSERT INTO shopsell_demo.products SELECT (s.id-1)*20+c.id,s.id,c.id,c.name||' · '||s.name, (89+(s.id*31+c.id*67)%690)*1000 FROM shopsell_demo.shops s CROSS JOIN shopsell_demo.categories c ON CONFLICT DO NOTHING;
INSERT INTO shopsell_demo.purchases SELECT id,1+(id*137)%400 FROM shopsell_demo.users WHERE id>20 ON CONFLICT DO NOTHING;
