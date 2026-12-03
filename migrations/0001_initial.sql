PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_id TEXT REFERENCES media(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_published_sort ON products(published, sort_order, created_at);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'sparkles',
  sort_order INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  map_url TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  hours TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  service_id TEXT,
  service_name TEXT NOT NULL DEFAULT '',
  appointment_date TEXT NOT NULL,
  appointment_time TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'rejected', 'completed', 'cancelled')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookings_status_date ON bookings(status, appointment_date, appointment_time);
CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings(created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_confirmed_slot
  ON bookings(appointment_date, appointment_time) WHERE status = 'confirmed';

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL DEFAULT 'Customer',
  phone TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  message TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'website',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status, created_at DESC);

CREATE TABLE IF NOT EXISTS feedback_media (
  feedback_id TEXT NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
  media_id TEXT NOT NULL REFERENCES media(id) ON DELETE CASCADE,
  PRIMARY KEY (feedback_id, media_id)
);

CREATE TABLE IF NOT EXISTS page_events (
  id TEXT PRIMARY KEY,
  visitor_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  page_path TEXT NOT NULL DEFAULT '/',
  product_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_created ON page_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_type_created ON page_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_visitor_created ON page_events(visitor_key, created_at DESC);

CREATE TABLE IF NOT EXISTS login_attempts (
  id TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  attempted_at TEXT NOT NULL,
  success INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_time ON login_attempts(ip_hash, attempted_at DESC);

CREATE TABLE IF NOT EXISTS google_reviews (
  review_id TEXT PRIMARY KEY,
  reviewer_name TEXT NOT NULL DEFAULT 'Google user',
  reviewer_photo_url TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 0,
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  reply TEXT NOT NULL DEFAULT '',
  media_json TEXT NOT NULL DEFAULT '[]',
  synced_at TEXT NOT NULL
);

INSERT OR IGNORE INTO settings(key, value_json, updated_at) VALUES
('profile', '{"businessName":"SRI HASH Jewellers","tagline":"Thoughtful jewellery, personal service.","description":"Explore jewellery ideas, discuss a custom design and connect directly with our team. Every final specification and price is confirmed with you before an order is accepted.","primaryPhone":"8309535451","secondaryPhone":"8500004309","whatsappNumber":"918309535451","email":"srihash9801@gmail.com","address":"Bhimavaram, Andhra Pradesh, India","hours":"Daily · 8:00 AM – 9:00 PM","mapUrl":"","googleReviewUrl":"","instagramUrl":"","facebookUrl":"","youtubeUrl":"","registeredBusinessName":"","tradeName":"","gstin":"","gstinPublic":false,"businessAddress":"","hallmarkDisclosure":"","privacyNotice":"We use the details you submit only to respond to your enquiry, manage your appointment or review your feedback. Please do not submit payment details or government identity documents through this website."}', datetime('now'));

INSERT OR IGNORE INTO services(id, title, description, icon, sort_order, published, created_at, updated_at) VALUES
('svc-custom', 'Custom jewellery consultation', 'Discuss a design, occasion, material preference and the details that matter to you.', 'gem', 1, 1, datetime('now'), datetime('now')),
('svc-design', 'Design selection & guidance', 'Explore reference designs and get help narrowing down a style that suits your brief.', 'layers', 2, 1, datetime('now'), datetime('now')),
('svc-repair', 'Jewellery service enquiry', 'Tell us what service you need. We will review the request and confirm whether it is available.', 'wrench', 3, 1, datetime('now'), datetime('now')),
('svc-delivery', 'Delivery coordination', 'Delivery options and timelines are discussed and confirmed before fulfilment.', 'package-check', 4, 1, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO locations(id, title, address, map_url, phone, hours, sort_order, published, created_at, updated_at) VALUES
('loc-main', 'Bhimavaram service area', 'Bhimavaram, Andhra Pradesh, India', '', '+91 83095 35451', 'Daily · 8:00 AM – 9:00 PM', 1, 1, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO products(id, name, category, description, image_id, sort_order, published, created_at, updated_at) VALUES
('sh-01','Temple necklace set','Necklaces','Reference design. Confirm current options and specifications with the team.',NULL,1,1,datetime('now'),datetime('now')),
('sh-02','Coin necklace','Necklaces','Reference design. Confirm current options and specifications with the team.',NULL,2,1,datetime('now'),datetime('now')),
('sh-03','Ruby pendant necklace','Pendants','Reference design. Confirm current options and specifications with the team.',NULL,3,1,datetime('now'),datetime('now')),
('sh-04','Lakshmi temple necklace','Bridal','Reference design. Confirm current options and specifications with the team.',NULL,4,1,datetime('now'),datetime('now')),
('sh-05','Traditional jhumka earrings','Earrings','Reference design. Confirm current options and specifications with the team.',NULL,5,1,datetime('now'),datetime('now')),
('sh-06','Temple waist belt','Bridal','Reference design. Confirm current options and specifications with the team.',NULL,6,1,datetime('now'),datetime('now')),
('sh-07','Peacock pendant','Pendants','Reference design. Confirm current options and specifications with the team.',NULL,7,1,datetime('now'),datetime('now')),
('sh-08','Gold drop necklace','Necklaces','Reference design. Confirm current options and specifications with the team.',NULL,8,1,datetime('now'),datetime('now')),
('sh-09','Lakshmi waist belt','Bridal','Reference design. Confirm current options and specifications with the team.',NULL,9,1,datetime('now'),datetime('now')),
('sh-10','Classic bangles','Bangles','Reference design. Confirm current options and specifications with the team.',NULL,10,1,datetime('now'),datetime('now')),
('sh-11','Traditional necklace set','Necklaces','Reference design. Confirm current options and specifications with the team.',NULL,11,1,datetime('now'),datetime('now')),
('sh-12','Bridal jewellery set','Bridal','Reference design. Confirm current options and specifications with the team.',NULL,12,1,datetime('now'),datetime('now')),
('sh-13','Gold bracelet','Bracelets','Reference design. Confirm current options and specifications with the team.',NULL,13,1,datetime('now'),datetime('now')),
('sh-14','Classic ring','Rings','Reference design. Confirm current options and specifications with the team.',NULL,14,1,datetime('now'),datetime('now')),
('sh-15','Traditional bangles','Bangles','Reference design. Confirm current options and specifications with the team.',NULL,15,1,datetime('now'),datetime('now')),
('sh-16','Silver jewellery set','Silver','Reference design. Confirm current options and specifications with the team.',NULL,16,1,datetime('now'),datetime('now')),
('sh-17','Temple jewellery set','Bridal','Reference design. Confirm current options and specifications with the team.',NULL,17,1,datetime('now'),datetime('now')),
('sh-18','Decorative chain','Chains','Reference design. Confirm current options and specifications with the team.',NULL,18,1,datetime('now'),datetime('now')),
('sh-19','Traditional necklace','Necklaces','Reference design. Confirm current options and specifications with the team.',NULL,19,1,datetime('now'),datetime('now')),
('sh-20','Silver pooja set','Silver','Reference design. Confirm current options and specifications with the team.',NULL,20,1,datetime('now'),datetime('now')),
('sh-21','Traditional bangle','Bangles','Reference design. Confirm current options and specifications with the team.',NULL,21,1,datetime('now'),datetime('now'));
