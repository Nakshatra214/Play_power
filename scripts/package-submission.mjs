import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT_DIR = process.cwd();
const STAGING_DIR = path.join(ROOT_DIR, 'submission-staging');
const ZIP_OUTPUT = path.join(ROOT_DIR, 'playpower-airbnb-submission.zip');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.next',
  '.git',
  'test-results',
  'submission-staging',
  '.gemini',
]);

const EXCLUDED_FILES = new Set([
  '.env',
  '.env.local',
  'tsconfig.tsbuildinfo',
]);

const EXCLUDED_EXTENSIONS = new Set([
  '.zip',
  '.log',
]);

function shouldExclude(relPath, isDirectory) {
  const parts = relPath.split(path.sep);
  
  for (const part of parts) {
    if (EXCLUDED_DIRS.has(part)) {
      return true;
    }
  }

  if (!isDirectory) {
    const filename = path.basename(relPath);
    if (EXCLUDED_FILES.has(filename)) {
      return true;
    }
    const ext = path.extname(filename);
    if (EXCLUDED_EXTENSIONS.has(ext)) {
      return true;
    }
  }

  return false;
}

function copyDirectory(srcDir, destDir) {
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const relPath = path.relative(ROOT_DIR, srcPath);

    if (shouldExclude(relPath, entry.isDirectory())) {
      continue;
    }

    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('--- Step 1: Cleaning previous staging and zip ---');
if (fs.existsSync(STAGING_DIR)) {
  fs.rmSync(STAGING_DIR, { recursive: true, force: true });
}
if (fs.existsSync(ZIP_OUTPUT)) {
  fs.unlinkSync(ZIP_OUTPUT);
}

console.log('--- Step 2: Copying eligible files to staging ---');
copyDirectory(ROOT_DIR, STAGING_DIR);

console.log('--- Step 3: Verifying staging directory contents ---');
function checkForbiddenInStaging(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(STAGING_DIR, fullPath);

    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') {
      throw new Error(`CRITICAL VIOLATION: Found forbidden folder in staging: ${relPath}`);
    }
    if (entry.name === '.env' || entry.name === '.env.local') {
      throw new Error(`CRITICAL VIOLATION: Found secrets file in staging: ${relPath}`);
    }

    if (entry.isDirectory()) {
      checkForbiddenInStaging(fullPath);
    }
  }
}
checkForbiddenInStaging(STAGING_DIR);

// Verify required files exist in staging
const requiredFiles = [
  'package.json',
  'package-lock.json',
  '.env.example',
  'AGENTS.md',
  'CLAUDE.md',
  'schema.sql',
  'docs/ARCHITECTURE.md',
  'docs/architecture-diagram.png',
];

for (const req of requiredFiles) {
  const p = path.join(STAGING_DIR, req);
  if (!fs.existsSync(p)) {
    throw new Error(`CRITICAL VIOLATION: Required file missing in staging: ${req}`);
  }
}

// Verify .env.example contains placeholders only
const envExampleContent = fs.readFileSync(path.join(STAGING_DIR, '.env.example'), 'utf-8');
if (envExampleContent.includes('eyJh') || envExampleContent.includes('sk_live_')) {
  throw new Error('CRITICAL VIOLATION: .env.example appears to contain live credentials!');
}

console.log('--- Step 4: Creating ZIP package ---');
const topLevelEntries = fs.readdirSync(STAGING_DIR);
const escapedEntries = topLevelEntries.map(e => `"${e}"`).join(' ');

execSync(`tar -a -c -f "${ZIP_OUTPUT}" ${escapedEntries}`, {
  cwd: STAGING_DIR,
  stdio: 'inherit',
});

const zipStats = fs.statSync(ZIP_OUTPUT);
console.log(`ZIP file created: ${ZIP_OUTPUT} (${(zipStats.size / (1024 * 1024)).toFixed(2)} MB)`);

console.log('--- Step 5: Auditing ZIP archive contents ---');
const zipListing = execSync(`tar -tf "${ZIP_OUTPUT}"`, { encoding: 'utf-8' });
const lines = zipListing.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

let forbiddenFound = false;
for (const rawItem of lines) {
  const item = rawItem.replace(/\\/g, '/');
  
  if (item === 'node_modules' || item.startsWith('node_modules/') || item.includes('/node_modules/')) {
    console.error(`ERROR: node_modules found in zip: ${item}`);
    forbiddenFound = true;
  }
  if (item === '.next' || item.startsWith('.next/') || item.includes('/.next/')) {
    console.error(`ERROR: .next found in zip: ${item}`);
    forbiddenFound = true;
  }
  if (item === '.git' || item.startsWith('.git/') || item.includes('/.git/')) {
    console.error(`ERROR: .git directory found in zip: ${item}`);
    forbiddenFound = true;
  }
  if (item === '.env' || item === '.env.local' || item.endsWith('/.env') || item.endsWith('/.env.local')) {
    console.error(`ERROR: secrets file found in zip: ${item}`);
    forbiddenFound = true;
  }
}

if (forbiddenFound) {
  throw new Error('ZIP audit failed: Forbidden items found inside ZIP archive!');
}

console.log(`ZIP Audit PASSED! Verified ${lines.length} files/entries in archive.`);


console.log('--- Step 6: Cleaning up staging directory ---');
fs.rmSync(STAGING_DIR, { recursive: true, force: true });
console.log('Staging directory cleaned up.');
console.log('Packaging complete!');
