DROP DATABASE IF EXISTS culture_connect;
CREATE DATABASE culture_connect CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE culture_connect;

CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user','vendor','admin') NOT NULL DEFAULT 'user',
  bio           TEXT,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name  VARCHAR(100) NOT NULL UNIQUE,
  slug  VARCHAR(100) NOT NULL UNIQUE,
  icon  VARCHAR(10),
  color VARCHAR(20)
);

INSERT INTO categories (name,slug,icon,color) VALUES
('Heritage Sites','heritage','','#8B6914'),
('Local Cuisine','cuisine','','#C0392B'),
('Art & Craft','art','','#6C3483'),
('Festivals','festivals','','#E67E22'),
('Music & Dance','music','','#1A5276'),
('Nature & Trails','nature','','#1E8449'),
('Religious Sites','religious','','#5D6D7E'),
('Local Markets','markets','','#117A65');

-- Cultural places (submitted by users/vendors/admin)
CREATE TABLE destinations (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  submitted_by      INT NOT NULL,
  category_id       INT NOT NULL,
  title             VARCHAR(200) NOT NULL,
  slug              VARCHAR(220) NOT NULL UNIQUE,
  description       TEXT NOT NULL,
  short_desc        VARCHAR(400),
  address           VARCHAR(300) NOT NULL,
  city              VARCHAR(100) NOT NULL,
  state             VARCHAR(100) DEFAULT 'Karnataka',
  latitude          DECIMAL(10,8),
  longitude         DECIMAL(11,8),
  entry_fee         VARCHAR(50) DEFAULT '0',
  opening_hours     VARCHAR(200),
  contact_phone     VARCHAR(20),
  contact_email     VARCHAR(150),
  website           VARCHAR(255),
  cover_image       VARCHAR(255),
  submitted_by_role ENUM('user','vendor','admin') DEFAULT 'user',
  status            ENUM('pending','approved','rejected') DEFAULT 'pending',
  is_featured       BOOLEAN DEFAULT FALSE,
  view_count        INT DEFAULT 0,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id)  REFERENCES categories(id)
);

CREATE TABLE destination_images (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  destination_id INT NOT NULL,
  image_path     VARCHAR(255) NOT NULL,
  caption        VARCHAR(255) DEFAULT '',
  uploaded_by    INT,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE,
  FOREIGN KEY (uploaded_by)    REFERENCES users(id) ON DELETE SET NULL
);

-- Vendor shops AT a cultural place
CREATE TABLE vendor_shops (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  vendor_id      INT NOT NULL,
  destination_id INT NOT NULL,
  shop_name      VARCHAR(200) NOT NULL,
  shop_type      VARCHAR(100) NOT NULL,
  description    TEXT,
  cover_image    VARCHAR(255),
  contact_phone  VARCHAR(20),
  contact_email  VARCHAR(150),
  opening_hours  VARCHAR(200),
  status         ENUM('pending','approved','rejected') DEFAULT 'pending',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (vendor_id)      REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
);

-- Items sold in a vendor shop
CREATE TABLE shop_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  shop_id     INT NOT NULL,
  name        VARCHAR(200) NOT NULL,
  description TEXT,
  price       DECIMAL(10,2) NOT NULL DEFAULT 0,
  image_path  VARCHAR(255),
  in_stock    BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (shop_id) REFERENCES vendor_shops(id) ON DELETE CASCADE
);

-- Reviews for places (destinations)
CREATE TABLE place_reviews (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  destination_id INT NOT NULL,
  user_id        INT NOT NULL,
  rating         TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment        TEXT,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_per_place (destination_id, user_id),
  FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)        REFERENCES users(id) ON DELETE CASCADE
);

-- Reviews for shops
CREATE TABLE shop_reviews (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  shop_id INT NOT NULL,
  user_id INT NOT NULL,
  rating  TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_per_shop (shop_id, user_id),
  FOREIGN KEY (shop_id)  REFERENCES vendor_shops(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)  REFERENCES users(id) ON DELETE CASCADE
);

-- Reviews for individual items (with optional photo)
CREATE TABLE item_reviews (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  item_id INT NOT NULL,
  user_id INT NOT NULL,
  rating  TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  photo_path VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_per_item (item_id, user_id),
  FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE bookmarks (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL,
  destination_id INT NOT NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_bm (user_id, destination_id),
  FOREIGN KEY (user_id)        REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
);

CREATE TABLE refresh_tokens (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token      VARCHAR(512) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Pending edits to existing destinations (require admin approval before applying)
CREATE TABLE pending_edits (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  destination_id INT NOT NULL,
  edited_by      INT NOT NULL,
  changes        JSON NOT NULL,        -- proposed new field values
  new_cover_image VARCHAR(255),        -- proposed new cover image (if changed)
  status         ENUM('pending','approved','rejected') DEFAULT 'pending',
  reviewed_by    INT,
  rejection_reason TEXT,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reviewed_at    TIMESTAMP NULL,
  FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE,
  FOREIGN KEY (edited_by)      REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by)    REFERENCES users(id)
);

CREATE INDEX idx_dest_status   ON destinations(status);
CREATE INDEX idx_dest_city     ON destinations(city);
CREATE INDEX idx_dest_cat      ON destinations(category_id);
CREATE INDEX idx_dest_featured ON destinations(is_featured);
CREATE INDEX idx_shops_dest    ON vendor_shops(destination_id);
CREATE INDEX idx_items_shop    ON shop_items(shop_id);
CREATE INDEX idx_pending_edits_status ON pending_edits(status);
CREATE INDEX idx_pending_edits_dest   ON pending_edits(destination_id);

-- Seed users (Admin@123 / Vendor@123 / User@1234)
INSERT INTO users (name,email,password_hash,role,is_active) VALUES
('Super Admin',  'admin@cc.com',  '$2b$12$ib9EhU073STRiKVyJuyf0OV8VQqCYN5wR/G9y.AiMJyxQl8u4oCvy','admin', TRUE),
('Ravi Kumar',   'vendor@cc.com', '$2b$12$nDLrBWwXYJnEopXiNV1Ee.es1tsU75XkasUUJMi4uIaixg86QL9cC','vendor',TRUE),
('Priya Sharma', 'user@cc.com',   '$2b$12$6ewpml.1LAFzkBk0/TRyzey.8z.DmA1Uo27puSwvpanCbrn7huCku','user',  TRUE);

INSERT INTO destinations (submitted_by,category_id,title,slug,description,short_desc,address,city,latitude,longitude,entry_fee,opening_hours,contact_phone,status,is_featured,view_count,submitted_by_role) VALUES
(3,1,'Mysore Palace','mysore-palace','The Mysore Palace (Amba Vilas) is the official residence of the Wadiyar dynasty and seat of the Kingdom of Mysore. Built in Indo-Saracenic style blending Hindu, Muslim, Rajput and Gothic influences, it attracts 6 million visitors annually. On Sundays and holidays, 100,000 light bulbs illuminate the palace into a fairy-tale spectacle.','Iconic palace of the Wadiyar kings — a must-visit in Karnataka.','Sayyaji Rao Road, Mysuru','Mysuru',12.30524,76.65193,'70','Daily 10am–5:30pm','+91 821 2421051','approved',TRUE,5820,'user'),
(3,7,'Virupaksha Temple Hampi','virupaksha-temple-hampi','A UNESCO World Heritage Site dedicated to Lord Shiva, one of India\'s oldest continuously functioning temples. Its 50-metre gopuram dominates the Hampi skyline. Dating to the 7th century CE, the sacred Tungabhadra river flows alongside.','UNESCO Heritage Site — oldest functioning temple set among boulder landscapes.','Hampi Bazaar, Hosapete','Hosapete',15.33587,76.46199,'0','Daily 6am–1pm & 5pm–8:30pm','+91 8394 241555','approved',TRUE,4210,'user'),
(3,6,'Raja\'s Seat Madikeri','rajas-seat-madikeri','A garden at 1,525m elevation from which Coorg kings watched valley sunsets. Mist-covered hills, coffee plantations and deep valleys below. Musical fountains and seasonal flowers make it magical during monsoon.','Hilltop garden where Coorg kings watched mist-filled coffee valley sunsets.','Madikeri Town, Kodagu','Madikeri',12.42190,75.73560,'10','Daily 6am–7:30pm','','approved',TRUE,2980,'user'),
(3,6,'Om Beach Gokarna','om-beach-gokarna','Named for its natural Om shape visible from above. Unspoiled and tranquil, accessible via a scenic forest trek. Attracts backpackers, yoga retreats and pilgrims visiting the nearby Mahabaleshwar Temple.','Naturally Om-shaped — Karnataka\'s most spiritual and unspoiled beach.','Gokarna, Uttara Kannada','Gokarna',14.51560,74.31570,'0','Open 24 hours','','approved',FALSE,2100,'user'),
(3,3,'Channapatna Toy Workshops','channapatna-toys','Known as India\'s Toy Town, Channapatna has crafted GI-tagged lacquered wooden toys for 200 years. Artisans turn soft ivory wood on traditional lathes and finish pieces with natural vegetable dyes. Visitors can watch, try toy-making, and buy directly.','India\'s Toy Town — GI-tagged lacquered toys using 200-year-old techniques.','Main Toy Market, Channapatna','Channapatna',12.65220,77.20540,'0','Mon–Sat 9am–6pm','','approved',TRUE,1540,'user'),
(3,8,'Devaraja Market Mysuru','devaraja-market-mysuru','One of Karnataka\'s oldest bazaars. Stalls overflow with jasmine garlands, turmeric, Mysore silk and incense. Most spectacular at dawn when flower vendors arrive from surrounding villages.','Century-old fragrant bazaar — jasmine, silk and spice near Mysore Palace.','Sayyaji Rao Road, Mysuru','Mysuru',12.30680,76.65540,'0','Daily 6am–8:30pm','','approved',FALSE,1080,'user'),
(3,5,'Yakshagana Kendra Udupi','yakshagana-kendra-udupi','Yakshagana is Karnataka\'s 800-year-old all-night classical theatre combining spectacular costume, dance and music drawn from epics. Recommended for UNESCO Intangible Heritage status.','800-year-old all-night classical theatre of Karnataka.','Yakshagana Kendra, Udupi','Udupi',13.34140,74.74950,'150','Oct–May performance season','','approved',TRUE,980,'user'),
(3,6,'Nandi Hills','nandi-hills','Rising to 1,478m, Nandi Hills was Tipu Sultan\'s summer fortress. Famous for cloud-sea sunrises. The 9th-century Bhoga Nandeeshwara Temple sits at the base.','Tipu Sultan\'s misty hilltop fortress — famous for cloud-sea sunrises.','Nandi Hills, Chikkaballapur','Chikkaballapur',13.36750,77.68310,'10','Daily 6am–10pm','','approved',FALSE,2410,'user');

INSERT INTO vendor_shops (vendor_id,destination_id,shop_name,shop_type,description,contact_phone,opening_hours,status) VALUES
(2,1,'Ravi Silk Emporium','Silk & Handicrafts','Premium Mysore silk sarees, sandalwood crafts and palace souvenirs at the palace entrance.','+91 9876543210','Daily 9am–7pm','approved'),
(2,5,'Karnataka Crafts Co-op','Wooden Toys & Crafts','Authentic Channapatna toys made by local artisans. Buy directly, support the craft.','+91 9876500001','Mon–Sat 9am–6pm','approved');

INSERT INTO shop_items (shop_id,name,description,price,in_stock) VALUES
(1,'Mysore Silk Saree','Pure Mysore silk saree with traditional zari border, available in multiple colours',4500.00,TRUE),
(1,'Sandalwood Elephant','Hand-carved sandalwood elephant, 6 inch, beautiful fragrance',850.00,TRUE),
(1,'Palace Photo Frame','Wooden photo frame with Mysore Palace miniature painting',350.00,TRUE),
(2,'Nesting Dolls Set','Set of 5 Channapatna lacquered nesting dolls with natural vegetable dyes',420.00,TRUE),
(2,'Wooden Toy Car','Traditional Channapatna lacquered toy car for children',180.00,TRUE),
(2,'Keychain Set','Set of 4 mini Channapatna lacquered keychains',120.00,TRUE);

INSERT INTO place_reviews (destination_id,user_id,rating,comment) VALUES
(1,3,5,'Absolutely magnificent! The Sunday illumination with 100,000 bulbs is unmissable. Book tickets online to skip queues.'),
(2,3,5,'Hampi is Karnataka\'s crown jewel. Virupaksha at sunset with Tungabhadra reflecting golden light — unforgettable.'),
(3,3,4,'Stunning valley views, especially during monsoon when clouds fill the valleys. The musical fountain is lovely.'),
(5,3,5,'Watching craftsmen shape toys on a lathe is mesmerising. Bought directly from the artisan cooperative.'),
(7,3,5,'Yakshagana is like nothing else on earth — an all-night performance that leaves you completely spellbound.');

INSERT INTO shop_reviews (shop_id,user_id,rating,comment) VALUES
(1,3,5,'Excellent quality silk sarees. The staff were knowledgeable and helped choose the right one. Worth every rupee.'),
(2,3,5,'Loved the cooperative! Toys are beautiful and knowing the money goes directly to artisans makes it even better.');

INSERT INTO item_reviews (item_id,user_id,rating,comment) VALUES
(1,3,5,'Gorgeous silk saree — the zari work is intricate and the silk is genuinely pure Mysore quality.'),
(4,3,5,'Beautiful nesting dolls! The colours are vibrant and the lacquer work is perfect. Great souvenir.');
