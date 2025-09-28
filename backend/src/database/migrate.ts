import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { supabase } from '../config/supabase';

interface Migration {
  version: string;
  filename: string;
  content: string;
}

class DatabaseMigrator {
  private migrationsPath: string;

  constructor() {
    this.migrationsPath = join(__dirname, 'migrations');
  }

  /**
   * Get all migration files sorted by version
   */
  private getMigrations(): Migration[] {
    try {
      const files = readdirSync(this.migrationsPath)
        .filter(file => file.endsWith('.sql'))
        .sort(); // Sort alphabetically (001_, 002_, etc.)

      return files.map(filename => {
        const content = readFileSync(join(this.migrationsPath, filename), 'utf8');
        const version = filename.replace('.sql', '');

        return {
          version,
          filename,
          content
        };
      });
    } catch (error) {
      console.error('Error reading migration files:', error);
      return [];
    }
  }

  /**
   * Get applied migrations from database
   */
  private async getAppliedMigrations(): Promise<string[]> {
    try {
      const { data, error } = await supabase
        .from('schema_migrations')
        .select('version')
        .order('version');

      if (error) {
        // Table might not exist yet, which is fine for first run
        if (error.message.includes('does not exist')) {
          return [];
        }
        throw error;
      }

      return data?.map(row => row.version) || [];
    } catch (error) {
      console.warn('Could not fetch applied migrations (this is normal for first run):', error);
      return [];
    }
  }

  /**
   * Execute a single migration
   */
  private async executeMigration(migration: Migration): Promise<void> {
    try {
      console.log(`🔄 Applying migration: ${migration.filename}`);

      const { error } = await supabase.rpc('exec_sql', {
        sql: migration.content
      });

      if (error) {
        throw error;
      }

      console.log(`✅ Applied migration: ${migration.filename}`);
    } catch (error) {
      console.error(`❌ Failed to apply migration ${migration.filename}:`, error);
      throw error;
    }
  }

  /**
   * Run all pending migrations
   */
  async runMigrations(): Promise<void> {
    console.log('🚀 Starting database migrations...');

    try {
      const allMigrations = this.getMigrations();
      const appliedMigrations = await this.getAppliedMigrations();

      const pendingMigrations = allMigrations.filter(
        migration => !appliedMigrations.includes(migration.version)
      );

      if (pendingMigrations.length === 0) {
        console.log('✅ No pending migrations');
        return;
      }

      console.log(`📋 Found ${pendingMigrations.length} pending migrations`);

      for (const migration of pendingMigrations) {
        await this.executeMigration(migration);
      }

      console.log('🎉 All migrations completed successfully!');
    } catch (error) {
      console.error('💥 Migration failed:', error);
      process.exit(1);
    }
  }

  /**
   * Reset database (WARNING: This will drop all tables)
   */
  async resetDatabase(): Promise<void> {
    console.log('⚠️  Resetting database - this will drop all tables!');

    try {
      // Drop all custom tables (preserve Supabase system tables)
      const dropTablesSQL = `
        DROP TABLE IF EXISTS referral_codes CASCADE;
        DROP TABLE IF EXISTS pledges CASCADE;
        DROP TABLE IF EXISTS discount_tiers CASCADE;
        DROP TABLE IF EXISTS floor_plans CASCADE;
        DROP TABLE IF EXISTS apartments CASCADE;
        DROP TABLE IF EXISTS students CASCADE;
        DROP TABLE IF EXISTS schema_migrations CASCADE;
      `;

      const { error } = await supabase.rpc('exec_sql', {
        sql: dropTablesSQL
      });

      if (error) {
        throw error;
      }

      console.log('✅ Database reset complete');
    } catch (error) {
      console.error('❌ Database reset failed:', error);
      throw error;
    }
  }
}

// CLI interface
if (require.main === module) {
  const migrator = new DatabaseMigrator();
  const command = process.argv[2];

  switch (command) {
    case 'migrate':
      migrator.runMigrations();
      break;
    case 'reset':
      migrator.resetDatabase()
        .then(() => migrator.runMigrations());
      break;
    default:
      console.log('Usage:');
      console.log('  npm run migrate        - Run pending migrations');
      console.log('  npm run migrate:reset  - Reset database and run all migrations');
  }
}

export { DatabaseMigrator };