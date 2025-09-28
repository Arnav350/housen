import { supabase } from '../config/supabase';

/**
 * Database connection utilities and health checks
 */

export class DatabaseConnection {
  /**
   * Test database connection
   */
  static async testConnection(): Promise<boolean> {
    try {
      // Simple query to test connection
      const { error } = await supabase
        .from('schema_migrations')
        .select('count')
        .limit(1);

      if (error && !error.message.includes('does not exist')) {
        console.error('Database connection test failed:', error);
        return false;
      }

      console.log('✅ Database connection successful');
      return true;
    } catch (error) {
      console.error('Database connection test failed:', error);
      return false;
    }
  }

  /**
   * Get database health information
   */
  static async getHealthInfo(): Promise<{
    connected: boolean;
    tablesExist: boolean;
    migrationsTable: boolean;
    tableCount: number;
  }> {
    const healthInfo = {
      connected: false,
      tablesExist: false,
      migrationsTable: false,
      tableCount: 0
    };

    try {
      // Test basic connection
      healthInfo.connected = await this.testConnection();

      if (!healthInfo.connected) {
        return healthInfo;
      }

      // Check if migrations table exists
      const { data: migrationsCheck, error: migrationsError } = await supabase
        .from('schema_migrations')
        .select('count')
        .limit(1);

      healthInfo.migrationsTable = !migrationsError;

      // Get table count
      const { data: tables, error: tablesError } = await supabase.rpc('exec_sql', {
        sql: `
          SELECT COUNT(*) as count
          FROM information_schema.tables
          WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name NOT LIKE 'pg_%'
          AND table_name NOT LIKE 'sql_%'
        `
      });

      if (!tablesError && tables && tables[0]) {
        healthInfo.tableCount = parseInt(tables[0].count || '0');
        healthInfo.tablesExist = healthInfo.tableCount > 0;
      }

      return healthInfo;
    } catch (error) {
      console.error('Error getting database health info:', error);
      return healthInfo;
    }
  }

  /**
   * Initialize database connection and verify setup
   */
  static async initialize(): Promise<void> {
    console.log('🔌 Initializing database connection...');

    const health = await this.getHealthInfo();

    console.log('📊 Database Health Status:');
    console.log(`  Connected: ${health.connected ? '✅' : '❌'}`);
    console.log(`  Migrations table: ${health.migrationsTable ? '✅' : '❌'}`);
    console.log(`  Tables exist: ${health.tablesExist ? '✅' : '❌'}`);
    console.log(`  Table count: ${health.tableCount}`);

    if (!health.connected) {
      throw new Error('Database connection failed');
    }

    if (!health.migrationsTable || !health.tablesExist) {
      console.log('⚠️  Database appears to be uninitialized');
      console.log('📝 Run "npm run migrate" to set up the database schema');
    } else {
      console.log('🎉 Database is ready!');
    }
  }
}

/**
 * Connection pool configuration (Supabase handles this automatically)
 * This is mainly for documentation and potential future customization
 */
export const connectionConfig = {
  // Supabase handles connection pooling automatically
  // Default pool size is usually 15 connections for free tier
  // You can configure this in your Supabase dashboard if needed

  // For custom configuration, you would set these in your Supabase project:
  // - pool_size: Maximum number of connections
  // - pool_timeout: Connection timeout
  // - pool_recycle: Connection recycle time

  maxConnections: 15, // Default for Supabase free tier
  connectionTimeout: 30000, // 30 seconds
  idleTimeout: 10 * 60 * 1000, // 10 minutes
};