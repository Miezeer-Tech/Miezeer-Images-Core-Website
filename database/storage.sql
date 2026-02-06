
-- 1. Create the 'images' bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Create the 'videos' bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('videos', 'videos', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Drop existing policies to ensure clean state and avoid conflicts
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload" ON storage.objects;
DROP POLICY IF EXISTS "Public Update" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete" ON storage.objects;

-- 4. Create Policy: Allow Public Read Access (View Images/Videos)
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id IN ('images', 'videos') );

-- 5. Create Policy: Allow Public Upload Access
CREATE POLICY "Public Upload"
ON storage.objects FOR INSERT
WITH CHECK ( bucket_id IN ('images', 'videos') );

-- 6. Create Policy: Allow Public Update/Delete
CREATE POLICY "Public Update"
ON storage.objects FOR UPDATE
USING ( bucket_id IN ('images', 'videos') );

CREATE POLICY "Public Delete"
ON storage.objects FOR DELETE
USING ( bucket_id IN ('images', 'videos') );
