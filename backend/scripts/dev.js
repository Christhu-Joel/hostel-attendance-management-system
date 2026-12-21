const path = require('path');
const { spawn } = require('child_process');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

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

runDevServer();
