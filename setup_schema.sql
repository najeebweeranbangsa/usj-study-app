-- 1. Create the user_study_data table
CREATE TABLE IF NOT EXISTS public.user_study_data (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    quiz_filename TEXT,
    weak_topics JSONB DEFAULT '[]'::jsonb,
    source_text TEXT,
    study_guide TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, quiz_filename)
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.user_study_data ENABLE ROW LEVEL SECURITY;

-- 3. Create RLS Policies for user_study_data
CREATE POLICY "Users can view their own study data" 
    ON public.user_study_data FOR SELECT 
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own study data" 
    ON public.user_study_data FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own study data" 
    ON public.user_study_data FOR UPDATE 
    USING (auth.uid() = user_id);

-- 4. Create Storage Buckets
-- If you get a permission error here, please create these manually in the Supabase Dashboard
INSERT INTO storage.buckets (id, name, public) 
VALUES ('notes', 'notes', true), ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- 5. Storage RLS Policies (Allow users to manage their own folders)
CREATE POLICY "Allow authenticated uploads to notes"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'notes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Allow individual read access to notes"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'notes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Allow individual delete access to notes"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'notes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Allow authenticated uploads to avatars"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Allow individual read access to avatars"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 6. RESET & CONFIRM USER (Force password and bypass email verification)
-- Run this to fix "Invalid Credentials" if you haven't confirmed your email.
UPDATE auth.users 
SET 
    encrypted_password = crypt('Admin@123', gen_salt('bf')),
    email_confirmed_at = NOW(),
    updated_at = NOW(),
    raw_app_meta_data = raw_app_meta_data || '{"provider":"email","providers":["email"]}'
WHERE email = 'najeeb@gmail.com';
