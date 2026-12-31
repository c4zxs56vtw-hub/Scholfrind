import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const canonicalPath = path.join(rootDir, 'contracts', 'openapi', 'scholarfind-api.yaml');
const publicMirrorPath = path.join(rootDir, 'public', 'scholarfind-api.yaml');

const checkOnly = process.argv.includes('--check');

if (!fs.existsSync(canonicalPath)) {
  console.error(`ERREUR: Contrat canonique introuvable: ${canonicalPath}`);
  process.exit(1);
}

const canonicalBytes = fs.readFileSync(canonicalPath);
const canonicalSha256 = crypto.createHash('sha256').update(canonicalBytes).digest('hex');
const yamlText = canonicalBytes.toString('utf8');
const lines = yamlText.split(/\r?\n/);

const openapiVersion = (yamlText.match(/^openapi:\s*(.+)$/m) || [])[1]?.trim();
const contractVersion = (yamlText.match(/^\s{2}version:\s*(.+)$/m) || [])[1]?.trim();

const pathsIdx = lines.findIndex((l) => l === 'paths:');
const compIdx = lines.findIndex((l) => l === 'components:');
if (pathsIdx === -1 || compIdx === -1 || compIdx <= pathsIdx) {
  console.error('ERREUR: Structure OpenAPI invalide (sections paths/components introuvables).');
  process.exit(1);
}

const pathLines = lines.slice(pathsIdx + 1, compIdx);
const paths = pathLines.filter((l) => /^  \/.+:$/.test(l));
const operations = pathLines.filter((l) => /^    (get|post|put|patch|delete|options|head):$/.test(l));

const componentTargets = new Set();
let currentCompSection = '';
for (let i = compIdx + 1; i < lines.length; i++) {
  const l = lines[i];
  const mSection = l.match(/^  ([a-zA-Z]+):$/);
  if (mSection) {
    currentCompSection = mSection[1];
    continue;
  }
  const mItem = l.match(/^    ([A-Za-z0-9_.-]+):$/);
  if (mItem && currentCompSection) {
    componentTargets.add(`#/components/${currentCompSection}/${mItem[1]}`);
  }
}

const schemas = [...componentTargets].filter((t) => t.startsWith('#/components/schemas/'));
const refs = [...yamlText.matchAll(/\$ref:\s*['"]?(#\/[^'"\s]+)['"]?/g)].map((m) => m[1]);
const brokenRefs = refs.filter((r) => !componentTargets.has(r));

const expected = {
  openapiVersion: '3.0.3',
  contractVersion: '1.2.15',
  paths: 110,
  operations: 135,
  schemas: 175,
  refs: 905,
  brokenRefs: 0,
};

const actual = {
  openapiVersion,
  contractVersion,
  paths: paths.length,
  operations: operations.length,
  schemas: schemas.length,
  refs: refs.length,
  brokenRefs: brokenRefs.length,
};

const mismatches = Object.entries(expected).filter(([k, v]) => actual[k] !== v);
if (mismatches.length > 0) {
  console.error('ERREUR: Validation structurelle du contrat canonique échouée:', { expected, actual, brokenRefs });
  process.exit(1);
}

if (checkOnly) {
  if (!fs.existsSync(publicMirrorPath)) {
    console.error(`ERREUR: Copie publique absente: ${publicMirrorPath}`);
    process.exit(1);
  }
  const mirrorSha256 = crypto
    .createHash('sha256')
    .update(fs.readFileSync(publicMirrorPath))
    .digest('hex');
  if (mirrorSha256 !== canonicalSha256) {
    console.error('ERREUR: Désynchronisation SHA-256 entre le contrat canonique et public/scholarfind-api.yaml', {
      canonicalSha256,
      mirrorSha256,
    });
    process.exit(1);
  }
  console.log('OK (--check): contrat canonique valide et synchronisé.', {
    ...actual,
    sha256: canonicalSha256,
  });
} else {
  fs.mkdirSync(path.dirname(publicMirrorPath), { recursive: true });
  fs.writeFileSync(publicMirrorPath, canonicalBytes);
  const mirrorSha256 = crypto
    .createHash('sha256')
    .update(fs.readFileSync(publicMirrorPath))
    .digest('hex');
  if (mirrorSha256 !== canonicalSha256) {
    console.error('ERREUR: Vérification SHA-256 post-copie échouée.');
    process.exit(1);
  }
  console.log('OK: public/scholarfind-api.yaml synchronisé depuis contracts/openapi/scholarfind-api.yaml.', {
    ...actual,
    sha256: canonicalSha256,
  });
}
