import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const artifact = process.argv[2];
if (!artifact) {
  console.error('Usage: node scripts/dump-android-sdk.mjs <app.apk|app.aab>');
  process.exit(1);
}

const abs = path.resolve(artifact);
if (!fs.existsSync(abs)) {
  console.error(`Artifact not found: ${abs}`);
  process.exit(1);
}

function commandExists(name) {
  const result = spawnSync('which', [name], { encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
}

function findBuildTool(name) {
  const direct = commandExists(name);
  if (direct) return direct;
  const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '';
  if (!sdkRoot) return null;
  const buildTools = path.join(sdkRoot, 'build-tools');
  if (!fs.existsSync(buildTools)) return null;
  const versions = fs.readdirSync(buildTools).sort().reverse();
  for (const version of versions) {
    const candidate = path.join(buildTools, version, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function parseSdk(text) {
  const min = text.match(/sdkVersion:'(\d+)'/)
    || text.match(/minSdkVersion:'(\d+)'/)
    || text.match(/android:minSdkVersion\([^)]*\)=(\d+)/)
    || text.match(/android:minSdkVersion="(\d+)"/)
    || text.match(/minSdkVersion:\s*(\d+)/);
  const target = text.match(/targetSdkVersion:'(\d+)'/)
    || text.match(/android:targetSdkVersion\([^)]*\)=(\d+)/)
    || text.match(/android:targetSdkVersion="(\d+)"/)
    || text.match(/targetSdkVersion:\s*(\d+)/);
  const compile = text.match(/compileSdkVersion='(\d+)'/)
    || text.match(/android:compileSdkVersion\([^)]*\)=(\d+)/)
    || text.match(/android:compileSdkVersion="(\d+)"/)
    || text.match(/compileSdkVersion:\s*(\d+)/);
  return {
    minSdk: min ? min[1] : null,
    targetSdk: target ? target[1] : null,
    compileSdk: compile ? compile[1] : null,
  };
}

function run(cmd, args, options = {}) {
  return spawnSync(cmd, args, { encoding: 'utf8', ...options });
}

let dump = '';

if (abs.endsWith('.apk')) {
  const aapt = findBuildTool('aapt2') || findBuildTool('aapt');
  if (!aapt) {
    console.error('aapt2/aapt not found');
    process.exit(1);
  }
  const result = run(aapt, ['dump', 'badging', abs]);
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout);
    process.exit(result.status || 1);
  }
  dump = result.stdout;
} else if (abs.endsWith('.aab')) {
  const bundletool = commandExists('bundletool') || process.env.BUNDLETOOL_JAR;
  if (bundletool) {
    const result = bundletool.endsWith('.jar')
      ? run('java', ['-jar', bundletool, 'dump', 'manifest', '--bundle', abs])
      : run(bundletool, ['dump', 'manifest', '--bundle', abs]);
    if (result.status === 0) dump = result.stdout;
  }

  if (!dump) {
    const aapt2 = findBuildTool('aapt2');
    if (aapt2) {
      const result = run(aapt2, ['dump', 'xmltree', '--file', 'base/manifest/AndroidManifest.xml', abs]);
      if (result.status === 0) dump = result.stdout;
    }
  }

  if (!dump) {
    const mergedCandidates = [
      'android/app/build/intermediates/bundle_manifest/release/processApplicationManifestReleaseForBundle/AndroidManifest.xml',
      'android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml',
      'android/app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml',
    ];
    for (const candidate of mergedCandidates) {
      if (fs.existsSync(candidate)) {
        dump = fs.readFileSync(candidate, 'utf8');
        break;
      }
    }
  }
} else {
  console.error('Artifact must be an .apk or .aab');
  process.exit(1);
}

if (!dump) {
  console.error('Unable to dump the merged Android manifest from the artifact.');
  process.exit(1);
}

const parsed = parseSdk(dump);
if (!parsed.compileSdk && fs.existsSync('android/variables.gradle')) {
  const vars = fs.readFileSync('android/variables.gradle', 'utf8');
  const compile = vars.match(/compileSdkVersion\s*=\s*(\d+)/);
  if (compile) parsed.compileSdk = compile[1];
}

console.log(dump);
console.log('---');
console.log(`minSdkVersion=${parsed.minSdk ?? 'unknown'}`);
console.log(`targetSdkVersion=${parsed.targetSdk ?? 'unknown'}`);
console.log(`compileSdkVersion=${parsed.compileSdk ?? 'unknown'}`);

if (parsed.minSdk !== '24' || parsed.targetSdk !== '36' || parsed.compileSdk !== '36') {
  console.error('SDK levels do not meet Google Play requirements (minSdk 24, targetSdk 36, compileSdk 36).');
  process.exit(1);
}
