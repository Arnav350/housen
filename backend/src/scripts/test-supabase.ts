import dotenv from 'dotenv';
import { supabase } from '../config/supabase';
import { DatabaseConnection } from '../database/connection';

// Load environment variables
dotenv.config();

async function testSupabaseConnection() {
  console.log('🧪 Testing Supabase connection...');
  console.log(`📡 Project URL: ${process.env.SUPABASE_URL}`);
  console.log(`🔑 Service Key: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? 'Set' : 'Missing'}`);

  try {
    // Test database connection
    console.log('\n1. Testing database connection...');
    const isConnected = await DatabaseConnection.testConnection();

    if (!isConnected) {
      throw new Error('Database connection failed');
    }

    // Test table existence
    console.log('\n2. Checking table existence...');
    const tables = ['students', 'apartments', 'floor_plans', 'discount_tiers', 'pledges', 'referral_codes'];

    for (const table of tables) {
      try {
        const { error } = await supabase
          .from(table)
          .select('count', { count: 'exact', head: true })
          .limit(1);

        if (error) {
          console.log(`❌ Table '${table}': ${error.message}`);
        } else {
          console.log(`✅ Table '${table}': Exists`);
        }
      } catch (err) {
        console.log(`❌ Table '${table}': Error checking`);
      }
    }

    // Test authentication
    console.log('\n3. Testing authentication service...');
    const { data: authData, error: authError } = await supabase.auth.getSession();

    if (authError) {
      console.log(`⚠️  Auth service: ${authError.message}`);
    } else {
      console.log(`✅ Auth service: Working`);
    }

    // Test RLS policies (basic check)
    console.log('\n4. Testing Row Level Security...');
    const { error: rlsError } = await supabase
      .from('apartments')
      .select('*')
      .limit(1);

    if (rlsError && rlsError.message.includes('permission denied')) {
      console.log('❌ RLS: Too restrictive (might need adjustment)');
    } else if (rlsError) {
      console.log(`⚠️  RLS: ${rlsError.message}`);
    } else {
      console.log('✅ RLS: Working (public read access confirmed)');
    }

    console.log('\n🎉 Supabase connection test completed!');

  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  testSupabaseConnection();
}

export { testSupabaseConnection };