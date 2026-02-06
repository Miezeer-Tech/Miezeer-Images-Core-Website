
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users Table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('Admin', 'Contributor', 'Customer', 'Subject')),
  credits INT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Subjects (Profiles) Table
CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  role VARCHAR(100),
  bio TEXT,
  avatar TEXT,
  cover_image TEXT,
  is_claimed BOOLEAN DEFAULT FALSE,
  owner_id UUID REFERENCES users(id), 
  social_instagram VARCHAR(255),
  social_twitter VARCHAR(255),
  social_linkedin VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Profile Claims Table
CREATE TABLE IF NOT EXISTS profile_claims (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID REFERENCES subjects(id) ON DELETE CASCADE,
  claimant_name VARCHAR(255) NOT NULL,
  claimant_email VARCHAR(255) NOT NULL,
  status VARCHAR(50) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  notes TEXT,
  proof_document_url TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Collections Table
CREATE TABLE IF NOT EXISTS collections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  image TEXT,
  count INT DEFAULT 0,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Events Table
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  date VARCHAR(100),
  location VARCHAR(255),
  cover_image TEXT,
  image_count INT DEFAULT 0,
  slug VARCHAR(255),
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Interviews Table
CREATE TABLE IF NOT EXISTS interviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  cover_image TEXT,
  date VARCHAR(100),
  video_count INT DEFAULT 0,
  slug VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Gallery Images Table
CREATE TABLE IF NOT EXISTS gallery_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  url TEXT NOT NULL,
  optimized_url TEXT, -- New Column for WebP
  title VARCHAR(255),
  description TEXT,
  width INT,
  height INT,
  is_generated BOOLEAN DEFAULT FALSE,
  category VARCHAR(100),
  subject_id UUID REFERENCES subjects(id),
  event_id UUID REFERENCES events(id),
  collection_id UUID REFERENCES collections(id),
  price INT DEFAULT 5,
  uploader_id UUID REFERENCES users(id), -- Tracks who uploaded the image
  views INT DEFAULT 0,
  downloads INT DEFAULT 0,
  tagged_subjects TEXT[], -- Array of UUID strings for simpler handling
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Videos Table
CREATE TABLE IF NOT EXISTS videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  thumbnail TEXT,
  url TEXT NOT NULL,
  duration VARCHAR(20),
  category VARCHAR(50),
  width INT,
  height INT,
  price INT DEFAULT 10,
  event_id UUID REFERENCES events(id),
  collection_id UUID REFERENCES collections(id),
  uploader_id UUID REFERENCES users(id),
  views INT DEFAULT 0,
  downloads INT DEFAULT 0,
  tagged_subjects TEXT[], -- Added tagged_subjects
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Campaigns Table
CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  status VARCHAR(50) DEFAULT 'Draft',
  placement_context VARCHAR(50) DEFAULT 'Site', -- 'Site', 'Collection', 'Event', 'Image'
  placement_id VARCHAR(255), -- ID of the target
  ad_type VARCHAR(50),
  source_type VARCHAR(50),
  media_url TEXT,
  ad_title VARCHAR(255),
  ad_link TEXT,
  ad_cta VARCHAR(100),
  duration INT DEFAULT 10,
  budget INT DEFAULT 0,
  spent INT DEFAULT 0,
  impressions INT DEFAULT 0,
  clicks INT DEFAULT 0,
  location_stats JSONB DEFAULT '{}'::jsonb, -- New Column for Geospatial Analytics
  start_date VARCHAR(50),
  end_date VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Transactions Table
DROP TABLE IF EXISTS transactions; -- Drop to ensure schema update
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_id VARCHAR(255), -- Support both UUIDs and Mock IDs
  item_type VARCHAR(50), -- 'Image' or 'Video'
  buyer_email VARCHAR(255) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'Completed',
  payment_method VARCHAR(50) DEFAULT 'Credit Card',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Saved Items Table (New)
DROP TABLE IF EXISTS saved_items; -- Drop to ensure schema update
CREATE TABLE saved_items (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  item_id VARCHAR(255), -- Support both UUIDs and Mock IDs
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, item_id)
);

-- Categories Table (Dynamic filtering)
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) UNIQUE NOT NULL,
  slug VARCHAR(100) NOT NULL,
  display_order INT DEFAULT 0
);

-- --- INDEXES ---

-- Performance: Filtering Images/Videos
CREATE INDEX IF NOT EXISTS idx_images_category ON gallery_images(category);
CREATE INDEX IF NOT EXISTS idx_images_event_id ON gallery_images(event_id);
CREATE INDEX IF NOT EXISTS idx_images_collection_id ON gallery_images(collection_id);
CREATE INDEX IF NOT EXISTS idx_images_created_at ON gallery_images(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_images_uploader_id ON gallery_images(uploader_id);
-- GIN Index for rapid array containment (e.g. finding all images tagged with Subject X)
CREATE INDEX IF NOT EXISTS idx_images_tagged_subjects ON gallery_images USING GIN (tagged_subjects);

CREATE INDEX IF NOT EXISTS idx_videos_category ON videos(category);
CREATE INDEX IF NOT EXISTS idx_videos_event_id ON videos(event_id);
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON videos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_tagged_subjects ON videos USING GIN (tagged_subjects);

-- Performance: Slugs for SEO pages
CREATE INDEX IF NOT EXISTS idx_events_slug ON events(slug);
CREATE INDEX IF NOT EXISTS idx_interviews_slug ON interviews(slug);

-- Performance: User Transactions history
CREATE INDEX IF NOT EXISTS idx_transactions_buyer_email ON transactions(buyer_email);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC);

-- Performance: Campaigns
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);

-- Optimization: Composite Indexes for Category Filtering + Sorting (Used on Homepage/Gallery)
CREATE INDEX IF NOT EXISTS idx_images_cat_created ON gallery_images(category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_cat_created ON videos(category, created_at DESC);

-- Optimization: Saved Items by User (Used in User Dashboard)
CREATE INDEX IF NOT EXISTS idx_saved_items_user_id ON saved_items(user_id);

-- Optimization: Claims Filtering and Sorting (Used in Admin Sidebar)
CREATE INDEX IF NOT EXISTS idx_claims_status ON profile_claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_submitted_at ON profile_claims(submitted_at DESC);

-- Optimization: Subject Ownership and Name Search
CREATE INDEX IF NOT EXISTS idx_subjects_owner_id ON subjects(owner_id);
CREATE INDEX IF NOT EXISTS idx_subjects_name ON subjects(name);

-- Optimization: User Roles (Used for Admin User filtering)
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Optimization: Date Sorting for Events/Interviews (Default Sort)
CREATE INDEX IF NOT EXISTS idx_events_date ON events(date DESC);
CREATE INDEX IF NOT EXISTS idx_interviews_date ON interviews(date DESC);

-- SEED DATA: Admin User
INSERT INTO users (email, role, credits)
VALUES ('britsmarketing@gmail.com', 'Admin', 9999)
ON CONFLICT (email) DO UPDATE SET role = 'Admin';

-- SEED DATA: Demo User
INSERT INTO users (id, email, role, credits)
VALUES ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'demo@miezeer.com', 'Customer', 50)
ON CONFLICT (email) DO UPDATE SET credits = 50;

-- SEED DATA: Initial Categories
INSERT INTO categories (name, slug, display_order) VALUES 
('Nature', 'nature', 1),
('Business', 'business', 2),
('Technology', 'technology', 3),
('People', 'people', 4),
('Abstract', 'abstract', 5)
ON CONFLICT (name) DO NOTHING;
