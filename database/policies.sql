
-- IMPORTANT: Run this SQL in your Supabase SQL Editor to allow the app to save data.

-- 1. Enable Row Level Security (RLS) on all tables
ALTER TABLE gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_items ENABLE ROW LEVEL SECURITY;

-- 2. Create Policies to allow Public (Anon) access to SELECT, INSERT, UPDATE, DELETE

-- Images
CREATE POLICY "Enable all access for images" ON gallery_images FOR ALL USING (true) WITH CHECK (true);

-- Events
CREATE POLICY "Enable all access for events" ON events FOR ALL USING (true) WITH CHECK (true);

-- Interviews
CREATE POLICY "Enable all access for interviews" ON interviews FOR ALL USING (true) WITH CHECK (true);

-- Collections
CREATE POLICY "Enable all access for collections" ON collections FOR ALL USING (true) WITH CHECK (true);

-- Subjects / Profiles
CREATE POLICY "Enable all access for subjects" ON subjects FOR ALL USING (true) WITH CHECK (true);

-- Campaigns (Ads)
CREATE POLICY "Enable all access for campaigns" ON campaigns FOR ALL USING (true) WITH CHECK (true);

-- Videos
CREATE POLICY "Enable all access for videos" ON videos FOR ALL USING (true) WITH CHECK (true);

-- Profile Claims
CREATE POLICY "Enable all access for claims" ON profile_claims FOR ALL USING (true) WITH CHECK (true);

-- Users
CREATE POLICY "Enable all access for users" ON users FOR ALL USING (true) WITH CHECK (true);

-- Transactions
CREATE POLICY "Enable all access for transactions" ON transactions FOR ALL USING (true) WITH CHECK (true);

-- Saved Items
CREATE POLICY "Enable all access for saved_items" ON saved_items FOR ALL USING (true) WITH CHECK (true);
