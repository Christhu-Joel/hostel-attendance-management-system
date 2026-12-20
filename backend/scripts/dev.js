const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const HOST = process.env.DB_HOST || 'localhost';
const PORT = Number(process.env.DB_PORT || 3306);
const SERVICE = process.env.MYSQL_SERVICE || 'MySQL80_2';
const TIMEOUT_MS = Number(process.env.MYSQL_START_TIMEOUT_MS || 30000);

function isMySqlReachable() {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 1500);

    socket.once('connect', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(false);
    });

    socket.connect(PORT, HOST);
  });
}

async function waitForMySql() {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await isMySqlReachable()) return true;
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
  return false;
}

function startMySql() {
  if (process.platform === 'win32') {
    try {
      execFileSync('net', ['start', SERVICE], { stdio: 'pipe' });
      console.log(`MySQL service started: ${SERVICE}`);
      return;
    } catch (err) {
      console.log(`Could not start service ${SERVICE}: ${err.message.trim()}`);
    }

    const binary = process.env.MYSQL_BIN || 'C:\\xampp\\mysql\\bin\\mysqld.exe';
    if (fs.existsSync(binary)) {
      const iniPath = path.join(path.dirname(binary), 'my.ini');
      const args = fs.existsSync(iniPath) ? [`--defaults-file=${iniPath}`] : [];
      const child = spawn(binary, args, { detached: true, stdio: 'ignore' });
      child.unref();
      console.log(`MySQL started from ${binary}`);
      return;
    }

    console.log(`Set MYSQL_SERVICE or MYSQL_BIN in backend/.env to auto-start MySQL.`);
    return;
  }

  console.log('Start MySQL manually (for example: sudo systemctl start mysql).');
}

function runDevServer() {
  const child = spawn(process.execPath, [require.resolve('nodemon/bin/nodemon.js'), 'server.js'], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit'
  });

  ['SIGINT', 'SIGTERM'].forEach((signal) => {
    process.on(signal, () => child.kill(signal));
  });

  child.on('error', (err) => {
    console.error(`Failed to start backend server: ${err.message}`);
    process.exit(1);
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
    } else {
      process.exit(code === null ? 0 : code);
    }
  });
}

async function main() {
  if (await isMySqlReachable()) {
    console.log(`MySQL already running at ${HOST}:${PORT}`);
  } else {
    console.log(`MySQL not reachable at ${HOST}:${PORT}; starting it...`);
    startMySql();

    if (!(await waitForMySql())) {
      console.error(`MySQL did not become ready at ${HOST}:${PORT}. Start MySQL manually and retry.`);
      process.exit(1);
    }

    console.log(`MySQL is ready at ${HOST}:${PORT}`);
  }

  runDevServer();
}

main();
