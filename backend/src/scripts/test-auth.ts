import dotenv from 'dotenv';
import axios from 'axios';

// Load environment variables
dotenv.config();

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';

async function testAuthIntegration() {
  console.log('🧪 Testing Backend Auth Integration...');
  console.log(`📡 API Base URL: ${API_BASE_URL}`);

  try {
    // Test 1: Health check
    console.log('\n1. Testing API health check...');
    const healthResponse = await axios.get(`${API_BASE_URL}/`);
    console.log(`✅ Health check: ${healthResponse.data.message}`);

    // Test 2: Test protected route without token
    console.log('\n2. Testing protected route without token...');
    try {
      await axios.get(`${API_BASE_URL}/api/auth/profile`);
      console.log('❌ Protected route should require authentication');
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('✅ Protected route correctly requires authentication');
      } else {
        console.log(`⚠️  Unexpected response: ${error.response?.status}`);
      }
    }

    // Test 3: Test token validation endpoint
    console.log('\n3. Testing token validation endpoint...');
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/validate-token`, {
        access_token: 'invalid-token'
      });
      console.log('❌ Token validation should reject invalid tokens');
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('✅ Token validation correctly rejects invalid tokens');
      } else {
        console.log(`⚠️  Unexpected response: ${error.response?.status}`);
      }
    }

    // Test 4: Test create profile endpoint without token
    console.log('\n4. Testing create profile endpoint without token...');
    try {
      await axios.post(`${API_BASE_URL}/api/auth/create-profile`, {
        full_name: 'Test User'
      });
      console.log('❌ Create profile should require authentication');
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('✅ Create profile correctly requires authentication');
      } else {
        console.log(`⚠️  Unexpected response: ${error.response?.status}`);
      }
    }

    // Test 5: Test logout endpoint
    console.log('\n5. Testing logout endpoint...');
    try {
      await axios.post(`${API_BASE_URL}/api/auth/logout`);
      console.log('❌ Logout should require authentication');
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('✅ Logout correctly requires authentication');
      } else {
        console.log(`⚠️  Unexpected response: ${error.response?.status}`);
      }
    }

    // Test 6: Test refresh token endpoint
    console.log('\n6. Testing refresh token endpoint...');
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/refresh`, {
        refresh_token: 'invalid-refresh-token'
      });
      console.log('❌ Refresh should reject invalid tokens');
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('✅ Refresh correctly rejects invalid tokens');
      } else {
        console.log(`⚠️  Unexpected response: ${error.response?.status}`);
      }
    }

    // Test 7: Test unimplemented API routes
    console.log('\n7. Testing unimplemented API routes...');
    try {
      await axios.get(`${API_BASE_URL}/api/apartments`);
      console.log('❌ Unimplemented route should return 404');
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('✅ Unimplemented routes correctly return 404');
      } else {
        console.log(`⚠️  Unexpected response: ${error.response?.status}`);
      }
    }

    console.log('\n🎉 Backend Auth Integration test completed!');
    console.log('\n📝 Next steps:');
    console.log('   1. Set up Supabase project and get credentials');
    console.log('   2. Update .env file with Supabase credentials');
    console.log('   3. Run migrations: npm run migrate');
    console.log('   4. Test with real Supabase tokens');

  } catch (error) {
    console.error('💥 Auth integration test failed:', error);
    process.exit(1);
  }
}

// Install axios for testing
function checkDependencies() {
  try {
    require('axios');
  } catch (error) {
    console.error('Missing dependency: axios');
    console.log('Install with: npm install --save-dev axios');
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  checkDependencies();
  testAuthIntegration();
}

export { testAuthIntegration };