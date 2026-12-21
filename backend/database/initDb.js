const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { Client } = require('pg');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { getDbConfig } = require('../src/config/db');

function quoteIdentifier(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

async function hasLegacySchema(client, schemaName) {
  const { rows } = await client.query(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = $1 AND table_name = 'academic_years'`,
    [schemaName]
  );

  if (rows.length === 0) return false;

  const names = new Set(rows.map((row) => row.column_name));
  return !names.has('name') || !names.has('status');
}

async function archiveLegacySchema(client, schemaName) {
  const { rows } = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = $1 AND table_type = 'BASE TABLE'`,
    [schemaName]
  );

  if (rows.length === 0) return;

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const archiveName = `${schemaName}_legacy_${stamp}`;
  await client.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(archiveName)}`);

  for (const { table_name: tableName } of rows) {
    await client.query(
      `ALTER TABLE ${quoteIdentifier(schemaName)}.${quoteIdentifier(tableName)}
       SET SCHEMA ${quoteIdentifier(archiveName)}`
    );
  }

  console.log(`Legacy tables archived in schema '${archiveName}'.`);
}

async function connectWithRetry(config) {
  const attempts = Math.max(1, Number(process.env.DB_CONNECT_ATTEMPTS || 5));
  const delayMs = Math.max(0, Number(process.env.DB_CONNECT_RETRY_DELAY_MS || 1000));
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const client = new Client(config);
    try {
      await client.connect();
      return client;
    } catch (err) {
      lastError = err;
      await client.end().catch(() => {});
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError;
}

async function initDatabase() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const schemaName = process.env.DB_SCHEMA || 'public';
  const connection = await connectWithRetry(getDbConfig());

  try {
    if (schemaName !== 'public') {
      await clientQuery(connection, `CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schemaName)}`);
    }
    await clientQuery(connection, `SET search_path TO ${quoteIdentifier(schemaName)}`);

    if (await hasLegacySchema(connection, schemaName)) {
      await archiveLegacySchema(connection, schemaName);
    }

    console.log('Executing schema.sql...');
    await clientQuery(connection, schemaSql);

    const { rows: wardens } = await clientQuery(connection, 'SELECT id, email FROM wardens LIMIT 1');
    if (wardens.length === 0) {
      const defaultName = process.env.DEFAULT_WARDEN_NAME || 'Chief Hostel Warden';
      const defaultEmail = process.env.DEFAULT_WARDEN_EMAIL;
      const defaultPassword = process.env.DEFAULT_WARDEN_PASSWORD;
      if (!defaultEmail || !defaultPassword) {
        throw new Error('Set DEFAULT_WARDEN_EMAIL and DEFAULT_WARDEN_PASSWORD in backend/.env before initializing the database.');
      }
      const passwordHash = await bcrypt.hash(defaultPassword, 12);

      await clientQuery(
        connection,
        'INSERT INTO wardens (name, email, password_hash) VALUES ($1, $2, $3)',
        [defaultName, defaultEmail, passwordHash]
      );
      console.log(`Seeded initial Warden account: ${defaultEmail}`);
    } else {
      console.log(`Warden account already exists: ${wardens[0].email}`);
    }

    const { rows: years } = await clientQuery(connection, 'SELECT id, name FROM academic_years LIMIT 1');
    if (years.length === 0) {
      await clientQuery(
        connection,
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

async function clientQuery(client, sql, values) {
  return values === undefined ? client.query(sql) : client.query(sql, values);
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
