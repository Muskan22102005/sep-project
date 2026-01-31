#!/usr/bin/env node
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Resolve repo root (location of this script is tools/)
const repoRoot = path.resolve(__dirname, '..');
const backendRun = path.join(repoRoot, 'backend', 'run.py');

// Candidate venv locations (repo-root .venv is preferred)
const candidates = [
  path.join(repoRoot, '.venv'),
  path.join(repoRoot, 'backend', '.venv'),
  path.join(repoRoot, 'backend', 'venv'),
  path.join(repoRoot, 'venv'),
];

function pythonFromVenv(venvPath) {
  if (!fs.existsSync(venvPath)) return null;
  if (process.platform === 'win32') {
    const p = path.join(venvPath, 'Scripts', 'python.exe');
    if (fs.existsSync(p)) return p;
  } else {
    const p = path.join(venvPath, 'bin', 'python');
    if (fs.existsSync(p)) return p;
  }
  return null;
}

let pythonCmd = null;
let pythonVenvPath = null;
for (const cand of candidates) {
  const p = pythonFromVenv(cand);
  if (p) { pythonCmd = p; pythonVenvPath = cand; break; }
}

// Fallback to system python
if (!pythonCmd) {
  pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
}

if (!fs.existsSync(backendRun)) {
  console.error(`Backend run script not found at ${backendRun}`);
  process.exit(1);
}

// Print environment and python details for easier debugging
console.log('--- Backend startup info ---');
console.log(`Platform: ${process.platform}`);
console.log(`Repo root: ${repoRoot}`);
console.log(`Backend run script: ${backendRun}`);
console.log(`Detected venv path: ${pythonVenvPath || '<none>'}`);
console.log(`Python command to use: ${pythonCmd}`);
console.log(`VIRTUAL_ENV: ${process.env.VIRTUAL_ENV || '<not set>'}`);
console.log(`PATH (truncated): ${String(process.env.PATH || '').slice(0,200)}${(String(process.env.PATH || '').length>200)?'...':''}`);

// Ensure Python subprocesses run in UTF-8 mode on Windows (avoid cp1252 encode errors
// when paths contain non-ASCII characters, e.g. OneDrive with Japanese characters).
const childEnv = Object.assign({}, process.env, {
  PYTHONUTF8: '1',
  PYTHONIOENCODING: 'utf-8'
});

try {
  const { spawnSync } = require('child_process');
  const ver = spawnSync(pythonCmd, ['--version'], { encoding: 'utf8', env: childEnv });
  if (ver.error) {
    console.warn(`Failed to run '${pythonCmd} --version': ${ver.error.message}`);
  } else {
    console.log(`Python --version output: ${ver.stdout || ver.stderr}`);
  }
} catch (e) {
  console.warn('Error while probing python version:', e.message);
}

console.log('--- starting backend ---');
// If probing indicated a broken venv python (spawnSync produced an error),
// try falling back to system python (python / python3) before giving up.
try {
  const { spawnSync } = require('child_process');
  const probe = spawnSync(pythonCmd, ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8', env: childEnv });
  if (probe.error || probe.status !== 0) {
    console.warn(`Probe of venv python failed (${probe.error ? probe.error.message : 'non-zero exit'}). Attempting fallback to system python.`);
    // Try 'python' then 'python3'
  const trySys = spawnSync('python', ['--version'], { encoding: 'utf8', env: childEnv });
    if (!trySys.error && trySys.status === 0) {
      pythonCmd = 'python';
      console.log(`Falling back to system python: python (${trySys.stdout || trySys.stderr})`);
    } else {
  const tryPy3 = spawnSync('python3', ['--version'], { encoding: 'utf8', env: childEnv });
      if (!tryPy3.error && tryPy3.status === 0) {
        pythonCmd = 'python3';
        console.log(`Falling back to system python3: python3 (${tryPy3.stdout || tryPy3.stderr})`);
      } else {
        console.error('No usable python interpreter found (venv probe failed and system python/python3 not available).');
        process.exit(1);
      }
    }
  }
} catch (e) {
  console.warn('Error during python probe/fallback:', e.message);
}

// Before launching backend, check for missing dependencies listed in backend/requirements.txt
try {
  const reqPath = path.join(repoRoot, 'backend', 'requirements.txt');
  if (fs.existsSync(reqPath)) {
    const reqText = fs.readFileSync(reqPath, 'utf8');
    const reqLines = reqText.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    const missing = [];
    const { spawnSync } = require('child_process');
    for (const line of reqLines) {
      // Extract package name before any version specifier
      const pkg = line.split(/[@<=>~]/)[0].trim();
      // map package to probable module name (replace - with _)
      const mod = pkg.replace(/-/g, '_');
      try {
        const test = spawnSync(pythonCmd, ['-c', `import ${mod}`], { encoding: 'utf8', env: childEnv });
        if (test.error || test.status !== 0) {
          missing.push(pkg);
        }
      } catch (e) {
        missing.push(pkg);
      }
    }

    if (missing.length > 0) {
      console.log(`Missing backend packages detected: ${missing.join(', ')}`);
      console.log('Installing backend requirements into selected python environment...');
  const install = spawnSync(pythonCmd, ['-m', 'pip', 'install', '-r', reqPath], { stdio: 'inherit', env: childEnv });
      if (install.error || install.status !== 0) {
        console.error('Failed to install backend requirements. Please install them manually:');
        console.error(`  ${pythonCmd} -m pip install -r ${reqPath}`);
        process.exit(1);
      }
      console.log('Backend requirements installed successfully.');
    }
  }
} catch (e) {
  console.warn('Error while checking/installing backend requirements:', e.message);
}



const requirementsFile = path.join(repoRoot, 'backend', 'requirements.txt');

function spawnBackend(stdioMode = 'pipe') {
  const stdio = stdioMode === 'inherit' ? 'inherit' : ['ignore', 'pipe', 'pipe'];
  const child = spawn(pythonCmd, [backendRun], { stdio, cwd: path.dirname(backendRun), env: childEnv });
  return child;
}

function tryInstallRequirementsAndRetry(stderrBuffer) {
  if (!fs.existsSync(requirementsFile)) {
    console.error('requirements.txt not found, cannot auto-install backend dependencies.');
    process.exit(1);
  }

  console.log('\nDetected missing modules in backend output. Attempting to install backend requirements now...');
  const spawnSync = require('child_process').spawnSync;
  const pipArgs = ['-m', 'pip', 'install', '-r', requirementsFile];
  console.log(`Running: ${pythonCmd} ${pipArgs.join(' ')}`);
  const res = spawnSync(pythonCmd, pipArgs, { stdio: 'inherit', env: childEnv });
  if (res.error || res.status !== 0) {
    console.error('Automatic pip install failed. Please activate your venv or install required packages manually:');
    console.error(`  ${pythonCmd} -m pip install -r ${requirementsFile}`);
    process.exit(1);
  }

  console.log('Dependencies installed. Restarting backend...');
  // Restart backend with inherited stdio so user sees logs directly
  const restart = spawnBackend('inherit');
  restart.on('exit', (code, signal) => {
    if (signal) {
      console.log(`Backend process killed with signal ${signal}`);
      process.exit(1);
    }
    process.exit(code);
  });
}

// Start backend and watch stderr for ModuleNotFoundError / No module named
const child = spawnBackend('pipe');

let stderrBuffer = '';
if (child.stdout) child.stdout.on('data', (d) => process.stdout.write(d));
if (child.stderr) child.stderr.on('data', (d) => { stderrBuffer += d.toString(); process.stderr.write(d); });

child.on('exit', (code, signal) => {
  if (signal) {
    console.log(`Backend process killed with signal ${signal}`);
    process.exit(1);
  }

  const missingModule = /ModuleNotFoundError|No module named/i.test(stderrBuffer);
  if (code !== 0 && missingModule) {
    // Attempt auto-install once
    tryInstallRequirementsAndRetry(stderrBuffer);
    return;
  }

  process.exit(code);
});
