BEGIN;
CREATE TEMP TABLE looks (id int PRIMARY KEY, slug text, category text, title text, color text, photo text, price int) ON COMMIT DROP;
INSERT INTO looks VALUES
(1,'ao-so-mi','Áo sơ mi','Áo sơ mi dài tay kẻ ô xanh trắng','Xanh trắng','d83.webp',279),
(2,'dam-du-tiec','Đầm dự tiệc','Đầm dài cúp ngực đỏ','Đỏ','d178.webp',569),
(3,'ao-khoac','Áo khoác','Áo khoác nam cổ đứng màu cát','Be','f3.png',459),
(4,'ao-thun','Áo thun','Áo thun trắng in hình chim ưng','Trắng','d84.webp',179),
(5,'dam-mua-he','Đầm mùa hè','Đầm maxi hai dây họa tiết lá','Đen trắng','d163.webp',349),
(6,'ao-khoac-the-thao','Áo khoác thể thao','Áo khoác thể thao có mũ màu tím','Tím','f15.png',599),
(7,'vay-xoe','Váy xòe','Váy xòe chấm bi xanh tay ngắn','Trắng xanh','d162.webp',249),
(8,'ao-dai-tay','Áo dài tay','Áo dài tay nam cổ chữ V','Xanh navy','f4.png',235),
(9,'ao-so-mi-caro','Áo sơ mi caro','Áo sơ mi caro đỏ đen','Đỏ đen','d85.webp',299),
(10,'dam-sat-nach','Đầm sát nách','Đầm dài sát nách cài nút','Xám','d164.webp',369),
(11,'ao-khoac-da','Áo khoác da','Áo khoác nữ kiểu da khóa kéo','Đen','f16.png',529),
(12,'ao-thun-nu','Áo thun nữ','Áo thun nữ cổ rộng dáng suông','Trắng','f18.png',149),
(13,'ao-so-mi-ngan-tay','Áo sơ mi ngắn tay','Áo sơ mi ngắn tay họa tiết nhiệt đới','Xanh dương','d86.webp',245),
(14,'dam-cup-nguc','Đầm cúp ngực','Đầm cúp ngực thắt nơ xếp tầng','Xanh ngọc','d165.webp',399),
(15,'ao-gio','Áo gió','Áo gió nữ xanh đậm viền sọc','Xanh đậm','f17.png',389),
(16,'ao-the-thao','Áo thể thao','Áo thể thao nữ cổ V tay ngắn','Đỏ','f19.png',199),
(17,'dam-hoa','Đầm hoa','Đầm hoa nền đen dáng dài','Đen hoa','d177.webp',479),
(18,'ao-raglan','Áo raglan','Áo raglan tay lỡ phối đen trắng','Đen trắng','f2.png',215),
(19,'vay-caro','Váy caro','Váy caro trắng đen thắt nơ','Trắng đen','d166.webp',269),
(20,'ao-thun-in-chu','Áo thun in chữ','Áo thun tím in chữ Be Kind','Tím','f20.png',169),
(21,'ao-so-mi-caro','Áo sơ mi caro','Áo sơ mi kẻ ô xanh rêu','Xanh rêu','d87.webp',299),
(22,'dam-cup-nguc','Đầm cúp ngực','Đầm đen cúp ngực dáng dài','Đen','d179.webp',489),
(23,'dam-cham-bi','Đầm chấm bi','Đầm trắng chấm bi hồng thắt eo','Trắng hồng','d180.webp',329),
(24,'dam-dai-tay','Đầm dài tay','Đầm dài đỏ rượu tay phối màu','Đỏ rượu','d181.webp',429);
INSERT INTO categories(name,slug) SELECT DISTINCT category,slug FROM looks ON CONFLICT(slug) DO NOTHING;

-- Use a dedicated non-login owner for each display storefront. Never attach inventory to an existing account.
CREATE TABLE IF NOT EXISTS shopsell_demo.storefronts (id int PRIMARY KEY, owner_id bigint UNIQUE REFERENCES users(id), shop_id bigint UNIQUE REFERENCES shops(id));
DO $$
DECLARE rec record; uid bigint; sid bigint;
BEGIN
 FOR rec IN SELECT * FROM shopsell_demo.shops WHERE id BETWEEN 1 AND 20 AND id NOT IN (SELECT id FROM shopsell_demo.storefronts) LOOP
 INSERT INTO users(username,full_name,status) VALUES('lookbook_'||gen_random_uuid(),rec.name,'locked') RETURNING id INTO uid;
 INSERT INTO shops(owner_id,name,slug,description,status)
 VALUES(uid,rec.name,'bo-suu-tap-'||rec.id,rec.name||' • '||(ARRAY['Trang phục dạo phố và những thiết kế dễ phối cho mỗi ngày.','Sắc màu tươi sáng cho tủ đồ mùa hè.','Từ sơ mi công sở đến đầm dự tiệc.','Phong cách tối giản với điểm nhấn họa tiết.'])[1+rec.id%4],'approved') RETURNING id INTO sid;
 INSERT INTO shopsell_demo.storefronts VALUES(rec.id,uid,sid);
 END LOOP;
END $$;
CREATE TEMP TABLE assortment ON COMMIT DROP AS
SELECT f.shop_id,s.name AS shop,l.*,c.id AS cid,'bst-'||f.id||'-'||l.slug||'-'||l.id AS handle,
 (f.id*7+l.id*3)%25 AS extra, (j*20+f.id-1) AS position
FROM shopsell_demo.storefronts f JOIN shops s ON s.id=f.shop_id AND s.owner_id=f.owner_id
CROSS JOIN generate_series(0,19) j JOIN looks l ON l.id=1+(f.id-1+j*5)%24
JOIN categories c ON c.slug=l.slug;
INSERT INTO products(shop_id,category_id,name,slug,description,status,created_at)
SELECT shop_id,cid,title||' · '||shop,handle,title||'. Màu '||color||'. Bộ sưu tập của '||shop||'.','active',now()-position*interval '1 second' FROM assortment ON CONFLICT(slug) DO NOTHING;
INSERT INTO product_variants(product_id,color,size,price,stock)
SELECT p.id,a.color,sz,(a.price+a.extra)*1000,0 FROM assortment a JOIN products p ON p.slug=a.handle AND p.shop_id=a.shop_id CROSS JOIN unnest(ARRAY['S','M','L']) sz ON CONFLICT DO NOTHING;
INSERT INTO product_images(product_id,url)
SELECT p.id,'/fashion/'||a.photo FROM assortment a JOIN products p ON p.slug=a.handle AND p.shop_id=a.shop_id
WHERE NOT EXISTS(SELECT FROM product_images i WHERE i.product_id=p.id);
COMMIT;
