const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function quoteIdentifier(value) {
  return `\`${String(value).replace(/`/g, '``')}\``;
}

async function hasLegacySchema(connection, dbName) {
  const [columns] = await connection.query(
    `SELECT COLUMN_NAME AS columnName FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'academic_years'`,
    [dbName]
  );

  if (columns.length === 0) return false;

  const names = new Set(columns.map((row) => row.columnName));
  return !names.has('name') || !names.has('status');
}

async function archiveLegacySchema(connection, dbName) {
  const [tables] = await connection.query(
    `SELECT TABLE_NAME AS tableName FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
    [dbName]
  );

  if (tables.length === 0) return;

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const archiveName = `${dbName}_legacy_${stamp}`;
  await connection.query(`CREATE DATABASE IF NOT EXISTS ${quoteIdentifier(archiveName)}`);

  for (const { tableName } of tables) {
    await connection.query(
      `RENAME TABLE ${quoteIdentifier(dbName)}.${quoteIdentifier(tableName)}
       TO ${quoteIdentifier(archiveName)}.${quoteIdentifier(tableName)}`
    );
  }

  console.log(`Legacy tables archived in '${archiveName}'.`);
}

async function connectWithRetry(config) {
  const attempts = Math.max(1, Number(process.env.DB_CONNECT_ATTEMPTS || 5));
  const delayMs = Math.max(0, Number(process.env.DB_CONNECT_RETRY_DELAY_MS || 1000));
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await mysql.createConnection(config);
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError;
}

/**
 * Initializes the MySQL schema and seeds the initial Warden account
 * and active academic year if none exist.
 */
async function initDatabase() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const dbName = process.env.DB_NAME || 'hostel_attendance';
  const schemaSql = fs.readFileSync(schemaPath, 'utf8').replaceAll('hostel_attendance', dbName);

  const connection = await connectWithRetry({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  try {
    if (await hasLegacySchema(connection, dbName)) {
      await archiveLegacySchema(connection, dbName);
    }

    console.log('Executing schema.sql...');
    await connection.query(schemaSql);
    await connection.changeUser({ database: dbName });

    const [wardens] = await connection.query('SELECT id, email FROM wardens LIMIT 1');
    if (wardens.length === 0) {
      const defaultName = process.env.DEFAULT_WARDEN_NAME || 'Chief Hostel Warden';
      const defaultEmail = process.env.DEFAULT_WARDEN_EMAIL;
      const defaultPassword = process.env.DEFAULT_WARDEN_PASSWORD;
      if (!defaultEmail || !defaultPassword) {
        throw new Error('Set DEFAULT_WARDEN_EMAIL and DEFAULT_WARDEN_PASSWORD in backend/.env before initializing the database.');
      }
      const passwordHash = await bcrypt.hash(defaultPassword, 12);

      await connection.query(
        'INSERT INTO wardens (name, email, password_hash) VALUES (?, ?, ?)',
        [defaultName, defaultEmail, passwordHash]
      );
      console.log(`Seeded initial Warden account: ${defaultEmail}`);
    } else {
      console.log(`Warden account already exists: ${wardens[0].email}`);
    }

    const [years] = await connection.query('SELECT id, name FROM academic_years LIMIT 1');
    if (years.length === 0) {
      await connection.query(
        `INSERT INTO academic_years (name, start_date, end_date, status)
         VALUES ('2026-2027', '2026-06-01', '2027-05-31', 'ACTIVE')`
      );
      console.log('Seeded default active academic year: 2026-2027');
    } else {
      console.log('Academic year records already present.');
    }

    console.log('Database initialization completed successfully.');
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  initDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Database initialization failed:', err.message || err.code || err);
      process.exit(1);
    });
}

module.exports = initDatabase;
