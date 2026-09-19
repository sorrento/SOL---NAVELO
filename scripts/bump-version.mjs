import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// 1. Read package.json
const packageJsonPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

// 2. Increment patch version (x.y.z -> x.y.(z+1))
const currentVersion = pkg.version || '1.0.0';
const parts = currentVersion.split('.').map(Number);
if (parts.length === 3 && parts.every(n => !isNaN(n))) {
  parts[2] += 1;
} else {
  parts[parts.length - 1] = (parts[parts.length - 1] || 0) + 1;
}
const nextVersion = parts.join('.');
pkg.version = nextVersion;

// Write updated package.json
fs.writeFileSync(packageJsonPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

// 3. Format current date & time
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const formattedDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

// 4. Write to src/config/version.ts
const versionFilePath = path.join(rootDir, 'src', 'config', 'version.ts');
const versionContent = `// Auto-generated file by scripts/bump-version.mjs. Do not edit directly.
export const APP_VERSION = '${nextVersion}';
export const BUILD_TIME = '${formattedDate}';
`;

fs.writeFileSync(versionFilePath, versionContent, 'utf8');

console.log(`🚀 [Version Bump] Version updated from ${currentVersion} to ${nextVersion} (${formattedDate})`);
