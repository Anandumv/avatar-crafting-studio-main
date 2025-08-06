// Test voice generation after migration
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testAfterMigration() {
  console.log('🎤 Testing voice generation setup after migration...');
  
  try {
    // Test 1: Check if table exists and is accessible
    const { data, error } = await supabase
      .from('generated_content')
      .select('count(*)', { count: 'exact', head: true });
    
    if (error) {
      console.error('❌ generated_content table issue:', error.message);
      return false;
    }
    
    console.log('✅ generated_content table is working');
    
    // Test 2: Check storage bucket
    const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
    
    if (bucketError) {
      console.error('❌ Storage bucket issue:', bucketError.message);
      return false;
    }
    
    const bucket = buckets?.find(b => b.name === 'generated-content');
    if (!bucket) {
      console.error('❌ generated-content bucket missing');
      return false;
    }
    
    console.log('✅ Storage bucket is set up');
    console.log('🎉 Voice generation should now work!');
    console.log('');
    console.log('📱 Try these steps in your app:');
    console.log('1. Go to Voice Studio');
    console.log('2. Enter text to generate');
    console.log('3. Select a voice');
    console.log('4. Click Generate');
    console.log('5. The audio should save and appear in Content Library');
    
    return true;
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    return false;
  }
}

testAfterMigration().then(success => {
  process.exit(success ? 0 : 1);
});