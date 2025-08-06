// Try to apply migration with service role key if available
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const supabaseUrl = 'https://tvngfzohqgfziebhnoxa.supabase.co';

// Try to get service role key from environment
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI';

console.log('🔧 Attempting to apply migration...');

if (!serviceRoleKey) {
  console.log('❌ No service role key found in environment variables');
  console.log('💡 Available options:');
  console.log('1. Set SUPABASE_SERVICE_ROLE_KEY environment variable');
  console.log('2. Or run the SQL manually in Supabase dashboard');
  console.log('\n📝 SQL to run manually:');
  
  try {
    const sql = fs.readFileSync('apply_migration.sql', 'utf8');
    console.log('----------------------------------------');
    console.log(sql);
    console.log('----------------------------------------');
  } catch (e) {
    console.log('Could not read SQL file');
  }
  
  process.exit(1);
}

// Try with service role key
const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function applyMigrationWithServiceRole() {
  try {
    console.log('🔑 Using service role key to apply migration...');
    
    // Read migration file
    const migrationSQL = fs.readFileSync('apply_migration.sql', 'utf8');
    
    // Split into individual statements
    const statements = migrationSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));
    
    console.log(`📄 Found ${statements.length} SQL statements to execute`);
    
    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i] + ';';
      console.log(`📝 Executing statement ${i + 1}/${statements.length}`);
      
      try {
        // Use a custom RPC function or direct query
        const { data, error } = await supabaseAdmin.rpc('exec_sql', { sql: stmt });
        
        if (error) {
          console.log(`⚠️ Statement ${i + 1} error:`, error.message);
          // Continue with other statements
        } else {
          console.log(`✅ Statement ${i + 1} executed successfully`);
        }
      } catch (e) {
        console.log(`⚠️ Statement ${i + 1} failed:`, e.message);
      }
    }
    
    // Test if table was created
    console.log('🧪 Testing if migration worked...');
    const { data, error } = await supabaseAdmin
      .from('generated_content')
      .select('count(*)', { count: 'exact', head: true });
    
    if (!error) {
      console.log('🎉 Migration successful! generated_content table is accessible');
      return true;
    } else {
      console.log('❌ Migration may have failed:', error.message);
      return false;
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    return false;
  }
}

applyMigrationWithServiceRole().then(success => {
  if (success) {
    console.log('🎤 Voice generation should now work!');
  } else {
    console.log('💡 Please run the migration manually in Supabase dashboard');
  }
  process.exit(success ? 0 : 1);
});