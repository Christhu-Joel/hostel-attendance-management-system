const pg = require('pg');
const { getDbSsl } = require('./dbSsl');

pg.types.setTypeParser(1082, (value) => value);
pg.types.setTypeParser(20, (value) => (value === null ? null : Number(value)));
pg.types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

function getDbConfig() {
  const ssl = getDbSsl();
  const config = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'postgres'
      };

  const schemaName = process.env.DB_SCHEMA || 'public';
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(schemaName)) {
    config.options = `-c search_path=${schemaName}`;
  }

  return {
    ...config,
    ...(ssl ? { ssl } : {})
  };
}

const rawPool = new pg.Pool({
  ...getDbConfig(),
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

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
  if (rows.length > 0 && Object.prototype.hasOwnProperty.call(rows[0], 'id')) {
    rows.insertId = rows[0].id;
  }
  return [rows, result];
}

const pool = {
  async query(sql, values = []) {
    const result = await rawPool.query(toPositionalSql(sql), values);
    return normalizeResult(result);
  },
  async getConnection() {
    const client = await rawPool.connect();
    return {
      async query(sql, values = []) {
        const result = await client.query(toPositionalSql(sql), values);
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
