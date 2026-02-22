const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const migrationsDir = path.resolve(__dirname, '../../migrations');
const seedFile = path.resolve(__dirname, '../../seeds/seed_data.sql');

const runSqlFile = async (client, filePath) => {
  const fileContent = fs.readFileSync(filePath, 'utf8');
  const upSql = fileContent.split(/--\s*DOWN/i)[0].trim();
  if (!upSql) {
    return;
  }
  await client.query(upSql);
};

const initializeDatabase = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      const alreadyApplied = await client.query(
        'SELECT 1 FROM schema_migrations WHERE filename = $1',
        [file]
      );

      if (alreadyApplied.rowCount > 0) {
        continue;
      }

      await runSqlFile(client, path.join(migrationsDir, file));
      await client.query('INSERT INTO schema_migrations(filename) VALUES($1)', [file]);
    }

    await client.query('COMMIT');

    const seedClient = await pool.connect();
    try {
      await seedClient.query('BEGIN');
      await runSqlFile(seedClient, seedFile);
      await seedClient.query('COMMIT');
    } catch (seedError) {
      await seedClient.query('ROLLBACK');
      throw seedError;
    } finally {
      seedClient.release();
    }
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

module.exports = initializeDatabase;
