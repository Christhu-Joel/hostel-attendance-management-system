const fs = require('fs');

function readCaCertificate() {
  const caPath = process.env.DB_SSL_CA_PATH;
  if (caPath) {
    if (!fs.existsSync(caPath)) {
      throw new Error(`DB_SSL_CA_PATH not found: ${caPath}`);
    }
    return fs.readFileSync(caPath, 'utf8');
  }

  const caBase64 = process.env.DB_SSL_CA_BASE64;
  if (caBase64) {
    return Buffer.from(caBase64, 'base64').toString('utf8');
  }

  return null;
}

function getDbSsl() {
  if (String(process.env.DB_SSL || '').toLowerCase() !== 'true') {
    return undefined;
  }

  const ca = readCaCertificate();
  return ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false };
}

module.exports = { getDbSsl };
