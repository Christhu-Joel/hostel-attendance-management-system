
const pg = require('pg');
const { getDbSsl } = require('./dbSsl');

// PostgreSQL data type parsers
pg.types.setTypeParser(1082, (value) => value);
pg.types.setTypeParser(20, (value) =>
  value === null ? null : Number(value)
);
pg.types.setTypeParser(1700, (value) =>
  value === null ? null : Number(value)
);

function getDbConfig() {
  const ssl = getDbSsl();

  let config;

  if (process.env.DATABASE_URL) {
    const dbUrl = new URL(process.env.DATABASE_URL);

    // Safe diagnostic logging: never print the password.
    console.log('PostgreSQL connection configuration:', {
      host: dbUrl.hostname,
      port: dbUrl.port || '5432',
      username: decodeURIComponent(dbUrl.username),
      database: dbUrl.pathname,
      sslEnabled: Boolean(ssl)
    });

    config = {
      connectionString: process.env.DATABASE_URL
    };
  } else {
    config = {
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 5432),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'postgres'
    };

    console.log('PostgreSQL connection configuration:', {
      host: config.host,
      port: config.port,
      username: config.user,
      database: config.database,
      sslEnabled: Boolean(ssl)
    });
  }

  const schemaName = process.env.DB_SCHEMA || 'public';

  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(schemaName)) {
    config.options = `-c search_path=${schemaName}`;
  }

  return {
    ...config,
    ...(ssl ? { ssl } : {})
  };
}

// Create PostgreSQL connection pool
const rawPool = new pg.Pool({
  ...getDbConfig(),
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

// Handle unexpected idle connection errors
rawPool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

// Convert MySQL-style placeholders (?) into PostgreSQL placeholders ($1, $2)
function toPositionalSql(sql) {
  let output = '';
  let parameterIndex = 0;
  let inSingleQuote = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];

    if (char === "'") {
      if (inSingleQuote && sql[index + 1] === "'") {
        output += "''";
        index += 1;
        continue;
      }

      inSingleQuote = !inSingleQuote;
      output += char;
      continue;
    }

    if (char === '?' && !inSingleQuote) {
      parameterIndex += 1;
      output += `$${parameterIndex}`;
      continue;
    }

    output += char;
  }

  return output;
}

function normalizeResult(result) {
  const rows = result.rows || [];

  if (
    rows.length > 0 &&
    Object.prototype.hasOwnProperty.call(rows[0], 'id')
  ) {
    rows.insertId = rows[0].id;
  }

  return [rows, result];
}

// Database query wrapper
const pool = {
  async query(sql, values = []) {
    const result = await rawPool.query(
      toPositionalSql(sql),
      values
    );

    return normalizeResult(result);
  },

  async getConnection() {
    const client = await rawPool.connect();

    return {
      async query(sql, values = []) {
        const result = await client.query(
          toPositionalSql(sql),
          values
        );

        return normalizeResult(result);
      },

      beginTransaction() {
        return client.query('BEGIN');
      },

      commit() {
        return client.query('COMMIT');
      },

      rollback() {
        return client.query('ROLLBACK');
      },

      release() {
        client.release();
      }
    };
  },

  end() {
    return rawPool.end();
  }
};

// Transaction helper
async function withTransaction(callback) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const result = await callback(connection);

    await connection.commit();

    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  withTransaction,
  getDbConfig,
  toPositionalSql
};
