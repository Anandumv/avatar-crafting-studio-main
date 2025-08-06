// Verify the database migration was successful
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyFix() {
  console.log('🔍 Verifying database migration was successful...');
  
  try {
    // Test 1: Check if generated_content table exists and is accessible
    const { data, error } = await supabase
      .from('generated_content')
      .select('count(*)', { count: 'exact', head: true });
    
    if (error) {
      console.error('❌ generated_content table still not accessible:', error.message);
      return false;
    }
    
    console.log('✅ generated_content table exists and is accessible');
    
    // Test 2: Check storage bucket
    const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
    
    if (bucketError) {
      console.error('❌ Error checking storage buckets:', bucketError.message);
      return false;
    }
    
    const generatedContentBucket = buckets?.find(b => b.name === 'generated-content');
    if (!generatedContentBucket) {
      console.error('❌ generated-content storage bucket not found');
      return false;
    }
    
    console.log('✅ generated-content storage bucket exists');
    
    console.log('🎉 Database migration was successful!');
    console.log('🎤 Voice generation should now work properly');
    
    return true;
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
    return false;
  }
}

verifyFix().then(success => {
  process.exit(success ? 0 : 1);
});