// Quick test to check if the generated_content table exists and RLS policies work
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testDatabase() {
  console.log('🔍 Testing database connection and table structure...');
  
  try {
    // Test 1: Check if generated_content table exists
    console.log('📋 Testing table existence...');
    const { data, error } = await supabase
      .from('generated_content')
      .select('*')
      .limit(1);
    
    if (error) {
      console.error('❌ Error querying generated_content table:', error.message);
      
      // Check if it's a table not found error
      if (error.message.includes('relation') && error.message.includes('does not exist')) {
        console.error('🚨 The generated_content table does not exist in the database!');
        console.log('💡 You need to run the migration SQL script in Supabase dashboard.');
        return false;
      }
      
      // Check if it's an RLS policy error
      if (error.message.includes('row-level security policy') || error.message.includes('RLS')) {
        console.error('🚨 RLS policy violation - policies may not be set correctly');
        return false;
      }
      
      return false;
    }
    
    console.log('✅ generated_content table exists and is accessible');
    console.log(`📊 Found ${data?.length || 0} records`);
    
    // Test 2: Check storage bucket
    console.log('🗂️ Testing storage bucket...');
    const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
    
    if (bucketError) {
      console.error('❌ Error checking storage buckets:', bucketError.message);
      return false;
    }
    
    const generatedContentBucket = buckets?.find(b => b.name === 'generated-content');
    if (!generatedContentBucket) {
      console.error('❌ generated-content storage bucket not found');
      console.log('💡 Available buckets:', buckets?.map(b => b.name).join(', '));
      return false;
    }
    
    console.log('✅ generated-content storage bucket exists');
    console.log(`📁 Bucket is ${generatedContentBucket.public ? 'public' : 'private'}`);
    
    // Test 3: Try a simple insert (this will fail if RLS policies are wrong)
    console.log('🧪 Testing insert permissions (will fail without auth)...');
    const { error: insertError } = await supabase
      .from('generated_content')
      .insert({
        user_id: '00000000-0000-0000-0000-000000000000', // fake user id
        type: 'audio',
        public_url: 'https://test.com/test.mp3',
        file_path: 'test/test.mp3',
        metadata: { test: true }
      });
    
    if (insertError) {
      if (insertError.message.includes('row-level security policy')) {
        console.log('✅ RLS policies are working (blocking unauthenticated insert)');
      } else {
        console.error('❌ Unexpected insert error:', insertError.message);
        return false;
      }
    } else {
      console.log('⚠️ Insert succeeded without auth - RLS policies may be too permissive');
    }
    
    console.log('🎉 Database setup looks correct!');
    return true;
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
    return false;
  }
}

testDatabase().then(success => {
  if (!success) {
    console.log('\n🔧 To fix this, run the apply_migration.sql script in your Supabase dashboard SQL editor.');
  }
  process.exit(success ? 0 : 1);
});