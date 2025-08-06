-- Create generated_content table for storing AI-generated content
CREATE TABLE IF NOT EXISTS generated_content (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('image', 'audio', 'video')),
    file_path TEXT NOT NULL,
    public_url TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_generated_content_user_id ON generated_content(user_id);
CREATE INDEX IF NOT EXISTS idx_generated_content_type ON generated_content(type);
CREATE INDEX IF NOT EXISTS idx_generated_content_created_at ON generated_content(created_at DESC);

-- Enable RLS
ALTER TABLE generated_content ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own generated content" ON generated_content;
DROP POLICY IF EXISTS "Users can insert their own generated content" ON generated_content;
DROP POLICY IF EXISTS "Users can update their own generated content" ON generated_content;
DROP POLICY IF EXISTS "Users can delete their own generated content" ON generated_content;

-- Create RLS policies
CREATE POLICY "Users can view their own generated content" ON generated_content
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own generated content" ON generated_content
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own generated content" ON generated_content
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own generated content" ON generated_content
    FOR DELETE USING (auth.uid() = user_id);

-- Create storage bucket for generated content
INSERT INTO storage.buckets (id, name, public) 
VALUES ('generated-content', 'generated-content', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Users can upload their own generated content" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own generated content" ON storage.objects;
DROP POLICY IF EXISTS "Public can view generated content" ON storage.objects;

-- Create storage policies
CREATE POLICY "Users can upload their own generated content" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'generated-content' AND 
        auth.uid()::text = (storage.foldername(name))[1]
    );

CREATE POLICY "Users can view their own generated content" ON storage.objects
    FOR SELECT USING (
        bucket_id = 'generated-content' AND 
        auth.uid()::text = (storage.foldername(name))[1]
    );

CREATE POLICY "Public can view generated content" ON storage.objects
    FOR SELECT USING (bucket_id = 'generated-content');