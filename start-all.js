const { spawn } = require('child_process');
const path = require('path');

console.log('Starting PayHub API Server and Mokhatlo SILC App...\n');

const payhubDir = path.resolve(__dirname, '..', 'payhub');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

// 1. Start PayHub API
const payhubProcess = spawn(npmCmd, ['start'], {
  cwd: payhubDir,
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PORT: '3000' },
});

payhubProcess.on('error', (err) => {
  console.error('[PayHub Error]', err.message);
});

// 2. Start Mokhatlo App
const mokhatloProcess = spawn('node', ['server.js'], {
  cwd: __dirname,
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PORT: '5000', PAYHUB_URL: 'http://localhost:3000' },
});

mokhatloProcess.on('error', (err) => {
  console.error('[Mokhatlo Error]', err.message);
});

function cleanup() {
  console.log('\nShutting down both servers...');
  payhubProcess.kill();
  mokhatloProcess.kill();
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
