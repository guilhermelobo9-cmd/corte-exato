import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const variablesPath = path.join(root, 'android', 'variables.gradle');
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');

const replacements = {
  minSdkVersion: 24,
  compileSdkVersion: 36,
  targetSdkVersion: 36,
};

if (!fs.existsSync(variablesPath)) {
  console.error('android/variables.gradle is missing. Run npx cap add android first.');
  process.exit(1);
}

let variables = fs.readFileSync(variablesPath, 'utf8');
for (const [key, value] of Object.entries(replacements)) {
  const pattern = new RegExp(`${key}\\s*=\\s*\\d+`);
  if (!pattern.test(variables)) {
    console.error(`${key} is not defined in android/variables.gradle`);
    process.exit(1);
  }
  variables = variables.replace(pattern, `${key} = ${value}`);
}
fs.writeFileSync(variablesPath, variables);

if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  if (!manifest.includes('|density')) {
    manifest = manifest.replace(
      /android:configChanges="([^"]+)"/,
      'android:configChanges="$1|density"',
    );
    fs.writeFileSync(manifestPath, manifest);
  }
}

console.log('Patched Android SDK levels: minSdk 24, compileSdk 36, targetSdk 36');
