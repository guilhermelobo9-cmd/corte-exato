import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const variablesPath = path.join(root, 'android', 'variables.gradle');

const required = {
  minSdkVersion: 24,
  compileSdkVersion: 36,
  targetSdkVersion: 36,
};

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

if (!fs.existsSync(variablesPath)) {
  fail(`android/variables.gradle is missing. Generate the Android project first (npx cap add android).`);
  process.exit(1);
}

const text = fs.readFileSync(variablesPath, 'utf8');

for (const [key, expected] of Object.entries(required)) {
  const match = text.match(new RegExp(`${key}\\s*=\\s*(\\d+)`));
  if (!match) {
    fail(`${key} is not defined in android/variables.gradle`);
    continue;
  }
  const actual = Number(match[1]);
  if (actual !== expected) {
    fail(`${key} is ${actual}, expected ${expected} for Google Play`);
  } else {
    console.log(`PASS: ${key} = ${actual}`);
  }
}

if (process.exitCode) {
  process.exit(process.exitCode);
}
