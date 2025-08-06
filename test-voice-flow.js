// Test the actual voice generation flow step by step
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZUIiOiJhbm9uIiwiaWF0IjoxNzU0NDA1NzM1LCJleHAiOjIwNjk5ODE3MzV9.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testVoiceFlow() {
  console.log('🎤 Testing voice generation flow...');
  
  try {
    // Step 1: Test table insert without authentication (should fail with RLS)
    console.log('📝 Step 1: Testing table insert (should fail due to RLS)...');
    const { data: insertData, error: insertError } = await supabase
      .from('generated_content')
      .insert({
        user_id: '00000000-0000-0000-0000-000000000000',
        type: 'audio',
        public_url: 'https://test.com/test.mp3',
        file_path: 'test/test.mp3',
        metadata: { test: true }
      });
    
    if (insertError) {
      if (insertError.message.includes('row-level security policy') || insertError.message.includes('policy')) {
        console.log('✅ RLS is working correctly (blocking unauthorized insert)');
      } else {
        console.log('⚠️ Unexpected insert error:', insertError.message);
      }
    } else {
      console.log('⚠️ Insert succeeded without auth - this is unexpected');
    }
    
    // Step 2: Test storage bucket creation
    console.log('📦 Step 2: Creating storage bucket if it doesn\'t exist...');
    
    // First check if bucket exists
    const { data: buckets, error: bucketListError } = await supabase.storage.listBuckets();
    
    if (bucketListError) {
      console.log('❌ Cannot list buckets:', bucketListError.message);
      return false;
    }
    
    console.log('Available buckets:', buckets?.map(b => b.name) || []);
    
    const generatedContentBucket = buckets?.find(b => b.name === 'generated-content');
    
    if (!generatedContentBucket) {
      console.log('📦 Creating generated-content bucket...');
      const { data: createBucketData, error: createBucketError } = await supabase.storage.createBucket('generated-content', {
        public: true
      });
      
      if (createBucketError) {
        console.log('❌ Cannot create bucket:', createBucketError.message);
        // This might fail due to permissions, but let's continue
      } else {
        console.log('✅ Bucket created successfully');
      }
    } else {
      console.log('✅ Bucket already exists');
    }
    
    // Step 3: Test file upload to storage
    console.log('📤 Step 3: Testing file upload...');
    
    // Create a fake audio file blob
    const fakeAudioContent = 'fake audio content';
    const blob = new Blob([fakeAudioContent], { type: 'audio/mpeg' });
    const testFileName = 'test-audio-' + Date.now() + '.mp3';
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('generated-content')
      .upload(`test-uploads/${testFileName}`, blob, {
        contentType: 'audio/mpeg',
        cacheControl: '3600'
      });
    
    if (uploadError) {
      console.log('❌ Upload failed:', uploadError.message);
      
      // Check if it's a bucket issue
      if (uploadError.message.includes('bucket') || uploadError.message.includes('not found')) {
        console.log('💡 This might be a bucket configuration issue');
      }
      
      // Check if it's a permissions issue
      if (uploadError.message.includes('policy') || uploadError.message.includes('permission')) {
        console.log('💡 This might be a storage policy issue');
      }
      
      return false;
    } else {
      console.log('✅ File uploaded successfully:', uploadData.path);
      
      // Step 4: Test getting public URL
      console.log('🔗 Step 4: Testing public URL generation...');
      const { data: publicUrlData } = supabase.storage
        .from('generated-content')
        .getPublicUrl(uploadData.path);
      
      console.log('✅ Public URL generated:', publicUrlData.publicUrl);
      
      // Step 5: Clean up test file
      console.log('🧹 Step 5: Cleaning up test file...');
      const { error: deleteError } = await supabase.storage
        .from('generated-content')
        .remove([uploadData.path]);
      
      if (deleteError) {
        console.log('⚠️ Could not delete test file:', deleteError.message);
      } else {
        console.log('✅ Test file cleaned up');
      }
    }
    
    console.log('🎉 Voice generation setup appears to be working!');
    console.log('');
    console.log('📱 If voice generation still fails in the app, the issue might be:');
    console.log('1. ElevenLabs API key configuration');
    console.log('2. User authentication in the app');
    console.log('3. Different error in the actual voice generation code');
    
    return true;
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    return false;
  }
}

testVoiceFlow().then(success => {
  process.exit(success ? 0 : 1);
});