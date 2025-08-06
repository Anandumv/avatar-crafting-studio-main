// Apply the database migration directly
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

const supabase = createClient(supabaseUrl, supabaseKey);

async function applyMigration() {
  console.log('🔧 Applying database migration...');
  
  try {
    // Read the migration SQL file
    const migrationSQL = fs.readFileSync('apply_migration.sql', 'utf8');
    
    console.log('📄 Migration SQL loaded');
    console.log('⚠️  Note: This requires service_role key for DDL operations');
    console.log('🔍 Checking if we can at least create the table...');
    
    // Try to run just the table creation part
    const createTableSQL = `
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
);`;

    // This will likely fail with anon key, but let's try
    const { data, error } = await supabase.rpc('exec_sql', { 
      sql: createTableSQL 
    });
    
    if (error) {
      console.error('❌ Cannot apply migration with anon key:', error.message);
      console.log('💡 You need to run this migration manually in Supabase dashboard SQL editor');
      console.log('📋 Steps:');
      console.log('1. Go to https://supabase.com/dashboard/project/tvngfzohqgfziebhnoxa/sql');
      console.log('2. Create new query');
      console.log('3. Copy and paste the contents of apply_migration.sql');
      console.log('4. Click Run');
      return false;
    }
    
    console.log('✅ Migration applied successfully');
    return true;
    
  } catch (error) {
    console.error('❌ Error applying migration:', error);
    console.log('💡 Manual application required - see instructions above');
    return false;
  }
}

applyMigration().then(success => {
  if (!success) {
    console.log('\n📝 Migration SQL to run manually:');
    try {
      const sql = fs.readFileSync('apply_migration.sql', 'utf8');
      console.log('----------------------------------------');
      console.log(sql);
      console.log('----------------------------------------');
    } catch (e) {
      console.log('Could not read SQL file');
    }
  }
  process.exit(success ? 0 : 1);
});