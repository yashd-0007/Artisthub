import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const LOCALES_DIR = path.join(ROOT, 'locales');

const REQUIRED_LOCALES = ['en', 'mr', 'hi'];

function flattenKeys(obj, prefix = '') {
  const result = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return result;
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(result, flattenKeys(v, nextKey));
    } else {
      result[nextKey] = v;
    }
  }
  return result;
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', 'venv', '__pycache__', '.git'].includes(entry.name)) continue;
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

const maps = {};
for (const code of REQUIRED_LOCALES) {
  const filePath = path.join(LOCALES_DIR, `${code}.json`);
  if (!fs.existsSync(filePath)) {
    console.error(`[i18n:check] Missing locale file: ${filePath}`);
    process.exit(1);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    maps[code] = flattenKeys(parsed);
  } catch (err) {
    console.error(`[i18n:check] Invalid JSON in ${filePath}:`, err.message);
    process.exit(1);
  }
}

const enKeys = Object.keys(maps.en);
let hasErrors = false;

for (const target of ['mr', 'hi']) {
  const missing = [];
  const empty = [];
  for (const key of enKeys) {
    if (!(key in maps[target])) {
      missing.push(key);
    } else if (typeof maps[target][key] === 'string' && maps[target][key].trim() === '') {
      empty.push(key);
    }
  }
  if (missing.length > 0 || empty.length > 0) {
    hasErrors = true;
    console.error(`[i18n:check] Locale '${target}' parity failure:`);
    if (missing.length > 0) console.error(`  Missing (${missing.length}): ${missing.slice(0, 20).join(', ')}${missing.length > 20 ? ' ...' : ''}`);
    if (empty.length > 0) console.error(`  Empty (${empty.length}): ${empty.slice(0, 20).join(', ')}`);
  }
}

if (hasErrors) {
  process.exit(1);
}

// Warn on unused keys across frontend/src and backend/app
const sourceFiles = [
  ...walkFiles(path.join(ROOT, 'frontend/src'), ['.js', '.jsx']),
  ...walkFiles(path.join(ROOT, 'backend/app'), ['.py']),
];
const corpus = sourceFiles.map((f) => fs.readFileSync(f, 'utf-8')).join('\n');

const unused = [];
for (const key of enKeys) {
  // Check exact key or namespace subkey (e.g. labels.* may be dynamically resolved via prefix)
  if (key.startsWith('labels.') || key.startsWith('emails.') || key.startsWith('errors.') || key.startsWith('validation.')) {
    const leaf = key.split('.').slice(1).join('.');
    if (corpus.includes(key) || corpus.includes(leaf)) continue;
  }
  if (!corpus.includes(key)) {
    unused.push(key);
  }
}

console.log(`[i18n:check] Verified ${enKeys.length} keys across en, mr, hi (0 missing).`);
if (unused.length > 0) {
  console.warn(`[i18n:check] Warning: ${unused.length} potentially unused keys: ${unused.slice(0, 15).join(', ')}${unused.length > 15 ? ' ...' : ''}`);
}
