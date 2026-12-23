-- One-time launch. Only touch the original 20 storefronts and their original products.
WITH targets AS (
 SELECT s.id FROM shopsell_demo.storefronts f JOIN shops s ON s.id=f.shop_id AND s.owner_id=f.owner_id
 JOIN users u ON u.id=s.owner_id
 WHERE f.id BETWEEN 1 AND 20 AND s.status='approved' AND u.status='locked'
 AND s.order_manager_id IS NULL AND NOT EXISTS(SELECT FROM shop_payment_accounts a WHERE a.shop_id=s.id AND a.active)
 FOR UPDATE OF s
), manager AS (
 SELECT id,email FROM users WHERE email=$1 AND status='active'
), enabled AS (
 UPDATE shops s SET order_manager_id=m.id,contact_email=m.email FROM targets t,manager m
 WHERE s.id=t.id RETURNING s.id
), accounts AS (
 INSERT INTO shop_payment_accounts(shop_id,method,provider,account_number,holder,qr)
 SELECT id,'bank_transfer','VietinBank',$2,$3,decode($4,'base64') FROM enabled RETURNING shop_id
), originals AS (
 SELECT v.id,v.product_id,v.price,v.color,v.size FROM enabled e JOIN products p ON p.shop_id=e.id
 JOIN product_variants v ON v.product_id=p.id
 WHERE p.status='active' AND p.slug LIKE 'bst-%' AND v.stock=0 AND v.is_active AND v.size IN ('S','M','L')
 FOR UPDATE OF v
), stocked AS (
 UPDATE product_variants v SET stock=100 FROM originals o WHERE v.id=o.id RETURNING v.id
), extra AS (
 INSERT INTO product_variants(product_id,color,size,price,stock)
 SELECT o.product_id,o.color,sz,o.price,100 FROM originals o CROSS JOIN unnest(ARRAY['XL','XXL']) sz WHERE o.size='L' RETURNING id
)
SELECT (SELECT count(*) FROM accounts)::int AS accounts,(SELECT count(*) FROM stocked)::int AS stocked,(SELECT count(*) FROM extra)::int AS added;
