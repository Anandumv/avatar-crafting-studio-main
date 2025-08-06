// Get detailed error information
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

const supabase = createClient(supabaseUrl, supabaseKey);

async function debugDetailed() {
  console.log('🔍 Detailed debugging of Supabase setup...');
  
  try {
    // Test 1: Basic connection
    console.log('📡 Testing basic connection...');
    const { data: authData, error: authError } = await supabase.auth.getSession();
    console.log('Connection status:', authError ? 'Error' : 'OK');
    
    // Test 2: List all tables we can access
    console.log('📊 Testing table access...');
    
    // Try to query information_schema to see what tables exist
    const { data: tables, error: tablesError } = await supabase.rpc('get_schema_tables');
    
    if (tablesError) {
      console.log('Cannot query schema info:', tablesError.message);
      
      // Try a different approach - query a table we know should exist
      console.log('🧪 Testing with auth.users...');
      const { data: authTest, error: authTestError } = await supabase
        .from('auth.users')
        .select('count(*)', { count: 'exact', head: true });
      
      if (authTestError) {
        console.log('Auth table error:', authTestError.message);
      } else {
        console.log('✅ Auth table accessible');
      }
    }
    
    // Test 3: Try the generated_content table with full error details
    console.log('🎯 Testing generated_content table specifically...');
    const { data, error, status, statusText } = await supabase
      .from('generated_content')
      .select('*')
      .limit(1);
    
    console.log('Full error details:');
    console.log('- Error:', error);
    console.log('- Status:', status);
    console.log('- Status Text:', statusText);
    console.log('- Data:', data);
    
    // Test 4: Check storage
    console.log('🗂️ Testing storage...');
    const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
    
    if (bucketError) {
      console.log('Storage error:', bucketError);
    } else {
      console.log('Available buckets:', buckets?.map(b => b.name).join(', ') || 'None');
    }
    
    // Test 5: Try to create a simple RPC function
    console.log('🛠️ Testing RPC capabilities...');
    const { data: rpcData, error: rpcError } = await supabase.rpc('version');
    
    if (rpcError) {
      console.log('RPC error:', rpcError.message);
    } else {
      console.log('Database version:', rpcData);
    }
    
  } catch (error) {
    console.error('❌ Debugging failed:', error);
  }
}

debugDetailed();