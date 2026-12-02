-- seed.sql: schema + sample data for the Complete Farmer QA Lab
-- Run on an empty SQLite file. Contains deliberately planted defects.
CREATE TABLE growers(id INTEGER PRIMARY KEY, name TEXT, region TEXT, joined_at TEXT);
INSERT INTO growers VALUES (1,'Ama Mensah','Ashanti','2025-02-11'),(2,'Kofi Owusu','Bono East','2025-03-02'),(3,'Abena Asante','Northern','2025-04-19'),(4,'Yaw Boateng','Volta','2025-05-07'),(5,'Esi Nyarko','Eastern','2025-06-23'),(6,'Kwame Darko','Upper West','2025-07-30');
CREATE TABLE farms(id INTEGER PRIMARY KEY, grower_id INTEGER, crop TEXT, acres REAL);
INSERT INTO farms VALUES (1,1,'ginger',12),(2,2,'soybean',40),(3,3,'groundnut',25),(4,4,'cassava',8),(5,1,'chili pepper',5),(6,6,'sesame',30);
CREATE TABLE buyers(id INTEGER PRIMARY KEY, company TEXT, country TEXT, currency TEXT);
INSERT INTO buyers VALUES (1,'Spice Route Ltd','India','USD'),(2,'Noord Foods BV','Netherlands','EUR'),(3,'Gulf Fresh LLC','UAE','USD'),(4,'Accra Agro Processors','Ghana','GHS');
CREATE TABLE orders(id INTEGER PRIMARY KEY, buyer_id INTEGER, crop TEXT, quantity_mt REAL, unit_price REAL, currency TEXT, total_amount REAL, status TEXT, created_at TEXT);
INSERT INTO orders VALUES
(1,1,'ginger',10,1200,'USD',12000,'DELIVERED','2026-09-02'),
(2,2,'soybean',25,520,'EUR',13000,'DELIVERED','2026-09-05'),
(3,1,'groundnut',20,950,'USD',19000,'IN_TRANSIT','2026-09-10'),
(4,3,'sesame',15,1500,'USD',22500,'PAID','2026-09-12'),
(5,2,'ginger',8,1250,'EUR',10000,'IN_TRANSIT','2026-09-15'),
(6,4,'cassava',30,300,'GHS',9500,'CONFIRMED','2026-09-18'),
(7,3,'chili pepper',4,2100,'USD',8400,'PENDING','2026-09-20'),
(8,1,'soybean',12,540,'USD',6480,'CANCELLED','2026-09-22'),
(9,4,'ginger',5,1180,'GHS',5900,'CONFIRMED','2026-09-25');
CREATE TABLE allocations(id INTEGER PRIMARY KEY, order_id INTEGER, grower_id INTEGER, quantity_mt REAL);
INSERT INTO allocations VALUES (1,1,1,10),(2,2,2,25),(3,3,3,18),(4,4,6,15),(5,5,1,8),(6,6,4,30),(7,7,1,4),(8,9,1,5),(9,99,3,7);
CREATE TABLE payments(id INTEGER PRIMARY KEY, order_id INTEGER, provider_ref TEXT, amount REAL, currency TEXT, status TEXT, created_at TEXT);
INSERT INTO payments VALUES
(1,1,'PSK-1001',12000,'USD','SUCCESS','2026-09-04 10:12'),
(2,2,'FLW-2002',13000,'EUR','SUCCESS','2026-09-07 14:03'),
(3,3,'PSK-1003',19000,'USD','SUCCESS','2026-09-12 09:40'),
(4,4,'PSK-1004',22500,'USD','SUCCESS','2026-09-14 16:21'),
(5,4,'PSK-1004',22500,'USD','SUCCESS','2026-09-14 16:22'),
(6,5,'FLW-2005',10000,'EUR','SUCCESS','2026-09-17 11:05'),
(7,8,'PSK-1008',6480,'USD','REFUNDED','2026-09-23 08:30'),
(8,9,'PSK-1009',5900,'GHS','FAILED','2026-09-26 12:00');
CREATE TABLE order_status_history(id INTEGER PRIMARY KEY, order_id INTEGER, status TEXT, changed_at TEXT);
INSERT INTO order_status_history(order_id,status,changed_at) VALUES
(1,'PENDING','2026-09-02 08:00'),(1,'CONFIRMED','2026-09-03 09:00'),(1,'PAID','2026-09-04 10:12'),(1,'IN_TRANSIT','2026-09-06 07:30'),(1,'DELIVERED','2026-09-10 15:00'),
(2,'PENDING','2026-09-05 08:00'),(2,'CONFIRMED','2026-09-06 09:00'),(2,'PAID','2026-09-07 14:03'),(2,'IN_TRANSIT','2026-09-09 06:00'),(2,'DELIVERED','2026-09-15 13:00'),
(3,'PENDING','2026-09-10 08:00'),(3,'CONFIRMED','2026-09-11 09:00'),(3,'PAID','2026-09-12 09:40'),(3,'IN_TRANSIT','2026-09-14 07:00'),
(4,'PENDING','2026-09-12 08:00'),(4,'CONFIRMED','2026-09-13 09:00'),(4,'PAID','2026-09-14 16:21'),(4,'IN_TRANSIT','2026-09-16 06:45'),
(5,'PENDING','2026-09-15 08:00'),(5,'CONFIRMED','2026-09-16 09:00'),(5,'PAID','2026-09-17 11:05'),(5,'IN_TRANSIT','2026-09-18 06:00'),(5,'DELIVERED','2026-09-21 12:00'),(5,'IN_TRANSIT','2026-09-22 09:15'),
(6,'PENDING','2026-09-18 08:00'),(6,'CONFIRMED','2026-09-19 09:00'),
(7,'PENDING','2026-09-20 08:00'),
(8,'PENDING','2026-09-22 08:00'),(8,'CONFIRMED','2026-09-22 12:00'),(8,'CANCELLED','2026-09-23 08:00'),
(9,'PENDING','2026-09-25 08:00'),(9,'CONFIRMED','2026-09-26 09:00');
CREATE TABLE allowed_transitions(from_status TEXT, to_status TEXT);
INSERT INTO allowed_transitions VALUES ('PENDING','CONFIRMED'),('PENDING','CANCELLED'),('CONFIRMED','PAID'),('CONFIRMED','CANCELLED'),('PAID','IN_TRANSIT'),('IN_TRANSIT','DELIVERED');
CREATE TABLE legacy_orders(id INTEGER PRIMARY KEY, buyer_id INTEGER, crop TEXT, quantity_mt REAL, total_amount REAL);
INSERT INTO legacy_orders VALUES (1,1,'ginger',10,12000),(2,2,'soybean',25,13500),(3,1,'groundnut',20,19000),(4,3,'sesame',15,22500),(5,2,'ginger',8,10000),(6,4,'cassava',30,9500),(7,3,'chili pepper',4,8400),(8,1,'soybean',12,6480),(9,4,'ginger',5,5900),(10,2,'cowpea',6,4200);
