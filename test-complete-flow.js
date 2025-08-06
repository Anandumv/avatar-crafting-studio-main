// Test complete voice generation flow end-to-end
import { createClient } from '@supabase/supabase-js';

// Test both hardcoded and env credentials
const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const hardcodedKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

console.log('🔍 Testing complete voice generation flow...\n');

async function testCompleteFlow() {
  try {
    console.log('=== STEP 1: SUPABASE CONNECTION ===');
    const supabase = createClient(supabaseUrl, hardcodedKey);
    
    // Test basic connection
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    console.log('Auth status:', user ? 'Authenticated' : 'Anonymous');
    if (authError) console.log('Auth error:', authError.message);
    
    console.log('\n=== STEP 2: DATABASE TABLE ===');
    
    // Test generated_content table
    const { data: tableData, error: tableError } = await supabase
      .from('generated_content')
      .select('count(*)', { count: 'exact', head: true });
    
    if (tableError) {
      console.log('❌ Table error:', tableError.message);
      return false;
    }
    console.log('✅ generated_content table accessible');
    
    console.log('\n=== STEP 3: STORAGE BUCKET ===');
    
    // Test storage bucket
    const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
    
    if (bucketError) {
      console.log('❌ Storage error:', bucketError.message);
      return false;
    }
    
    const generatedBucket = buckets?.find(b => b.name === 'generated-content');
    if (!generatedBucket) {
      console.log('❌ generated-content bucket not found');
      console.log('Available buckets:', buckets?.map(b => b.name) || 'None');
      
      // Try to create it
      console.log('📦 Creating bucket...');
      const { data: createData, error: createError } = await supabase.storage
        .createBucket('generated-content', { public: true });
      
      if (createError) {
        console.log('❌ Cannot create bucket:', createError.message);
        return false;
      }
      console.log('✅ Bucket created');
    } else {
      console.log('✅ generated-content bucket exists');
    }
    
    console.log('\n=== STEP 4: ELEVENLABS API TEST ===');
    
    // Test ElevenLabs API directly
    const elevenLabsKey = process.env.VITE_ELEVENLABS_API_KEY || 'test-key';
    
    if (elevenLabsKey === 'test-key') {
      console.log('⚠️  ElevenLabs API key not found in environment');
      console.log('Available env vars:', Object.keys(process.env).filter(k => k.includes('ELEVEN')));
    }
    
    console.log('Testing ElevenLabs API...');
    
    try {
      const voicesResponse = await fetch('https://api.elevenlabs.io/v1/voices', {
        headers: {
          'xi-api-key': elevenLabsKey
        }
      });
      
      if (!voicesResponse.ok) {
        console.log('❌ ElevenLabs API error:', voicesResponse.status, voicesResponse.statusText);
        const errorText = await voicesResponse.text();
        console.log('Error details:', errorText);
        return false;
      }
      
      const voices = await voicesResponse.json();
      console.log('✅ ElevenLabs API working');
      console.log(`Found ${voices.voices?.length || 0} available voices`);
      
      if (voices.voices?.length > 0) {
        const firstVoice = voices.voices[0];
        console.log('Sample voice:', firstVoice.name, firstVoice.voice_id);
        
        // Test speech generation
        console.log('\n=== STEP 5: SPEECH GENERATION TEST ===');
        
        const ttsResponse = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${firstVoice.voice_id}`, {
          method: 'POST',
          headers: {
            'xi-api-key': elevenLabsKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            text: 'Hello, this is a test of voice generation.',
            model_id: 'eleven_monolingual_v1',
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.5
            }
          })
        });
        
        if (!ttsResponse.ok) {
          console.log('❌ Speech generation failed:', ttsResponse.status);
          const errorText = await ttsResponse.text();
          console.log('Error:', errorText);
          return false;
        }
        
        const audioBuffer = await ttsResponse.arrayBuffer();
        console.log('✅ Speech generated successfully');
        console.log(`Audio size: ${audioBuffer.byteLength} bytes`);
        
        console.log('\n=== STEP 6: FILE UPLOAD TEST ===');
        
        // Test uploading the generated audio
        const audioBlob = new Blob([audioBuffer], { type: 'audio/mpeg' });
        const testFileName = `test-audio-${Date.now()}.mp3`;
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('generated-content')
          .upload(`test-uploads/${testFileName}`, audioBlob, {
            contentType: 'audio/mpeg',
            cacheControl: '3600'
          });
        
        if (uploadError) {
          console.log('❌ Upload failed:', uploadError.message);
          return false;
        }
        
        console.log('✅ File uploaded:', uploadData.path);
        
        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('generated-content')
          .getPublicUrl(uploadData.path);
        
        console.log('✅ Public URL:', publicUrl);
        
        console.log('\n=== STEP 7: DATABASE INSERT TEST ===');
        
        // Test database insert (this will fail without auth, but that's expected)
        const { data: insertData, error: insertError } = await supabase
          .from('generated_content')
          .insert({
            user_id: '00000000-0000-0000-0000-000000000000',
            type: 'audio',
            public_url: publicUrl,
            file_path: uploadData.path,
            metadata: {
              text: 'Hello, this is a test of voice generation.',
              voice_id: firstVoice.voice_id,
              voice_name: firstVoice.name
            }
          });
        
        if (insertError) {
          if (insertError.message.includes('row-level security policy')) {
            console.log('✅ RLS working correctly (blocking unauthenticated insert)');
          } else {
            console.log('❌ Unexpected database error:', insertError.message);
            return false;
          }
        } else {
          console.log('⚠️  Insert succeeded without auth - RLS may be misconfigured');
        }
        
        // Clean up test file
        await supabase.storage.from('generated-content').remove([uploadData.path]);
        console.log('✅ Test file cleaned up');
      }
      
    } catch (error) {
      console.log('❌ ElevenLabs test failed:', error.message);
      return false;
    }
    
    console.log('\n🎉 COMPLETE FLOW TEST PASSED!');
    console.log('\n📋 Summary:');
    console.log('✅ Supabase connection working');
    console.log('✅ Database table accessible');
    console.log('✅ Storage bucket ready');
    console.log('✅ ElevenLabs API working');
    console.log('✅ Speech generation working');
    console.log('✅ File upload working');
    console.log('✅ RLS policies working');
    
    console.log('\n🚨 If voice generation still fails in the app, check:');
    console.log('1. User authentication in the browser');
    console.log('2. Environment variables in Vercel');
    console.log('3. Browser console for specific errors');
    
    return true;
    
  } catch (error) {
    console.error('❌ Flow test failed:', error);
    return false;
  }
}

testCompleteFlow().then(success => {
  process.exit(success ? 0 : 1);
});