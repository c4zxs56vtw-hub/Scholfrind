import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const canonicalPath = path.join(rootDir, 'contracts', 'openapi', 'scholarfind-api.yaml');
const generatedOutPath = path.join(rootDir, 'src', 'api', 'openapi.generated.ts');
const checkOnly = process.argv.includes('--check');

const yamlBytes = fs.readFileSync(canonicalPath);
const yamlSha256 = crypto.createHash('sha256').update(yamlBytes).digest('hex');
const rawLines = yamlBytes.toString('utf8').split(/\r?\n/);

/**
 * Parseur YAML déterministe sans dépendance externe pour spécifications OpenAPI 3.0.3
 * validées Redocly (sans ancres ni alias YAML).
 */
function unquoteYamlScalar(raw) {
  const s = raw.trim();
  if (s === '' || s === '~' || s === 'null') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === '[]') return [];
  if (s === '{}') return {};
  if (/^-?\d+$/.test(s)) return Number.parseInt(s, 10);
  if (/^-?\d+\.\d+$/.test(s)) return Number.parseFloat(s);
  if (s.startsWith("'") && s.endsWith("'")) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith('"') && s.endsWith('"')) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((p) => unquoteYamlScalar(p));
  }
  return s;
}

function countUnescapedSingleQuotes(str) {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === "'") {
      if (str[i + 1] === "'") {
        i++;
      } else {
        count++;
      }
    }
  }
  return count;
}

function countUnescapedDoubleQuotes(str) {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '"' && str[i - 1] !== '\\') {
      count++;
    }
  }
  return count;
}

function preprocessLines(lines) {
  const tokens = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    if (!raw.trim() || raw.trim().startsWith('#')) {
      i++;
      continue;
    }
    const indent = raw.match(/^ */)[0].length;
    let content = raw.slice(indent);

    // Block scalar (>- | > | | | |-)
    const blockMatch = content.match(/^([^:#]+):\s*([>|][-+]?)\s*$/);
    if (blockMatch) {
      const key = unquoteYamlScalar(blockMatch[1]);
      i++;
      const blockParts = [];
      let blockIndent = null;
      while (i < lines.length) {
        const nextRaw = lines[i];
        if (!nextRaw.trim()) {
          blockParts.push('');
          i++;
          continue;
        }
        const nextIndent = nextRaw.match(/^ */)[0].length;
        if (nextIndent <= indent) break;
        if (blockIndent === null) blockIndent = nextIndent;
        blockParts.push(nextRaw.slice(Math.min(blockIndent, nextIndent)));
        i++;
      }
      tokens.push({ indent, type: 'kv_scalar', key, value: blockParts.join(' ').trim() });
      continue;
    }

    // Fold multiline single-quoted or double-quoted values (e.g. description: '...\n ...')
    const kv = splitKeyVal(content);
    if (kv && kv[1].startsWith("'") && countUnescapedSingleQuotes(kv[1]) % 2 === 1) {
      i++;
      while (i < lines.length) {
        const part = lines[i].trim();
        content += ' ' + part;
        i++;
        if (countUnescapedSingleQuotes(content.slice(kv[0].length + 1).trim()) % 2 === 0) {
          break;
        }
      }
      tokens.push({ indent, raw: content });
      continue;
    }
    if (kv && kv[1].startsWith('"') && countUnescapedDoubleQuotes(kv[1]) % 2 === 1) {
      i++;
      while (i < lines.length) {
        const part = lines[i].trim();
        content += ' ' + part;
        i++;
        if (countUnescapedDoubleQuotes(content.slice(kv[0].length + 1).trim()) % 2 === 0) {
          break;
        }
      }
      tokens.push({ indent, raw: content });
      continue;
    }

    tokens.push({ indent, raw: content });
    i++;
  }
  return tokens;
}

function splitKeyVal(str) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && str[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === ':' && !inSingle && !inDouble && (i === str.length - 1 || str[i + 1] === ' ')) {
      return [str.slice(0, i), str.slice(i + 1).trim()];
    }
  }
  return null;
}

function parseYamlTokens(tokens, startIdx = 0, minIndent = 0) {
  if (startIdx >= tokens.length || tokens[startIdx].indent < minIndent) {
    return [null, startIdx];
  }

  const baseIndent = tokens[startIdx].indent;
  const first = tokens[startIdx];

  if (first.raw && (first.raw === '-' || first.raw.startsWith('- '))) {
    const arr = [];
    let idx = startIdx;
    while (idx < tokens.length && tokens[idx].indent === baseIndent) {
      const t = tokens[idx];
      if (!t.raw || !(t.raw === '-' || t.raw.startsWith('- '))) break;
      const rest = t.raw === '-' ? '' : t.raw.slice(2).trim();
      if (!rest) {
        const [child, nextIdx] = parseYamlTokens(tokens, idx + 1, baseIndent + 1);
        arr.push(child);
        idx = nextIdx;
      } else {
        const kv = splitKeyVal(rest);
        if (kv) {
          const obj = {};
          const k = String(unquoteYamlScalar(kv[0]));
          if (kv[1] === '') {
            const [child, nextIdx] = parseYamlTokens(tokens, idx + 1, baseIndent + 2);
            obj[k] = child;
            idx = nextIdx;
          } else {
            obj[k] = unquoteYamlScalar(kv[1]);
            idx++;
          }
          while (idx < tokens.length && tokens[idx].indent > baseIndent) {
            const subIndent = tokens[idx].indent;
            const [extraMap, nextIdx] = parseYamlTokens(tokens, idx, subIndent);
            if (extraMap && typeof extraMap === 'object' && !Array.isArray(extraMap)) {
              Object.assign(obj, extraMap);
            }
            idx = nextIdx;
          }
          arr.push(obj);
        } else {
          // Multi-line continuation of plain string item
          let scalarText = rest;
          idx++;
          while (
            idx < tokens.length &&
            tokens[idx].indent > baseIndent &&
            tokens[idx].raw &&
            !tokens[idx].raw.startsWith('- ') &&
            !splitKeyVal(tokens[idx].raw)
          ) {
            scalarText += ' ' + tokens[idx].raw.trim();
            idx++;
          }
          arr.push(unquoteYamlScalar(scalarText));
        }
      }
    }
    return [arr, idx];
  }

  const map = {};
  let idx = startIdx;
  while (idx < tokens.length && tokens[idx].indent === baseIndent) {
    const t = tokens[idx];
    if (t.type === 'kv_scalar') {
      map[String(t.key)] = t.value;
      idx++;
      continue;
    }
    if (!t.raw || t.raw === '-' || t.raw.startsWith('- ')) break;
    const kv = splitKeyVal(t.raw);
    if (!kv) {
      idx++;
      continue;
    }
    const key = String(unquoteYamlScalar(kv[0]));
    const valStr = kv[1];
    if (valStr === '') {
      const nextTok = tokens[idx + 1];
      const isSameIndentSeq =
        nextTok &&
        nextTok.indent === baseIndent &&
        nextTok.raw &&
        (nextTok.raw === '-' || nextTok.raw.startsWith('- '));
      const [child, nextIdx] = parseYamlTokens(
        tokens,
        idx + 1,
        isSameIndentSeq ? baseIndent : baseIndent + 1
      );
      map[key] = child;
      idx = nextIdx;
    } else {
      let fullVal = valStr;
      idx++;
      // Plain scalar wrapped across multiple indented lines
      while (
        idx < tokens.length &&
        tokens[idx].indent > baseIndent &&
        tokens[idx].raw &&
        !tokens[idx].raw.startsWith('- ') &&
        !splitKeyVal(tokens[idx].raw)
      ) {
        fullVal += ' ' + tokens[idx].raw.trim();
        idx++;
      }
      map[key] = unquoteYamlScalar(fullVal);
    }
  }
  return [map, idx];
}

const tokens = preprocessLines(rawLines);
const [spec] = parseYamlTokens(tokens, 0, 0);

if (!spec || !spec.paths || !spec.components || !spec.components.schemas) {
  console.error('ERREUR: Impossible de parser contracts/openapi/scholarfind-api.yaml');
  process.exit(1);
}

function toTsIdent(schemaName) {
  return `OpenApi${schemaName.replace(/[^A-Za-z0-9_]/g, '_')}`;
}

function refToTsType(refStr) {
  const m = String(refStr).match(/^#\/components\/schemas\/(.+)$/);
  if (m) return toTsIdent(m[1]);
  return 'unknown';
}

function schemaToTs(schema, indent = '') {
  if (!schema || typeof schema !== 'object') return 'unknown';

  const wrapNullable = (ts) => (schema.nullable === true ? `(${ts}) | null` : ts);

  if (schema.$ref) {
    return wrapNullable(refToTsType(schema.$ref));
  }

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const parts = schema.allOf.map((sub) => schemaToTs(sub, indent));
    return wrapNullable(parts.join(' & '));
  }

  if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    const parts = schema.oneOf.map((sub) => schemaToTs(sub, indent));
    return wrapNullable(parts.join(' | '));
  }

  if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    const parts = schema.anyOf.map((sub) => schemaToTs(sub, indent));
    return wrapNullable(parts.join(' | '));
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const union = schema.enum.map((v) => JSON.stringify(v)).join(' | ');
    return wrapNullable(union);
  }

  const t = schema.type;
  if (t === 'string') {
    if (schema.format === 'binary') return wrapNullable('Blob | File | Uint8Array');
    return wrapNullable('string');
  }
  if (t === 'integer' || t === 'number') {
    return wrapNullable('number');
  }
  if (t === 'boolean') {
    return wrapNullable('boolean');
  }
  if (t === 'array') {
    const itemTs = schema.items ? schemaToTs(schema.items, indent) : 'unknown';
    const needsParens = itemTs.includes('|') || itemTs.includes('&');
    return wrapNullable(`${needsParens ? `(${itemTs})` : itemTs}[]`);
  }
  if (t === 'object' || schema.properties || schema.additionalProperties) {
    const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : null;
    const reqSet = new Set(Array.isArray(schema.required) ? schema.required.map(String) : []);
    if (!props || Object.keys(props).length === 0) {
      if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        const valTs = schemaToTs(schema.additionalProperties, indent);
        return wrapNullable(`Record<string, ${valTs}>`);
      }
      return wrapNullable('Record<string, unknown>');
    }
    const nextIndent = indent + '  ';
    const propLines = Object.entries(props).map(([propName, propSchema]) => {
      const opt = reqSet.has(propName) ? '' : '?';
      const safeKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(propName)
        ? propName
        : JSON.stringify(propName);
      return `${nextIndent}${safeKey}${opt}: ${schemaToTs(propSchema, nextIndent)};`;
    });
    return wrapNullable(`{\n${propLines.join('\n')}\n${indent}}`);
  }

  return wrapNullable('unknown');
}

const schemasObj = spec.components.schemas;
const schemaNames = Object.keys(schemasObj);

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
const operations = [];
for (const [routePath, pathItem] of Object.entries(spec.paths)) {
  if (!pathItem || typeof pathItem !== 'object') continue;
  for (const method of HTTP_METHODS) {
    const op = pathItem[method];
    if (!op || typeof op !== 'object') continue;
    operations.push({
      method: method.toUpperCase(),
      path: routePath,
      operationId: op.operationId ? String(op.operationId) : `${method}_${routePath}`,
      tag: Array.isArray(op.tags) && op.tags.length > 0 ? String(op.tags[0]) : 'Untagged',
      requiredRoles: Array.isArray(op['x-required-roles'])
        ? op['x-required-roles'].map(String)
        : [],
      publicEndpoint: Array.isArray(op.security) && op.security.length === 0,
    });
  }
}

const out = [];
out.push('/* eslint-disable */');
out.push('/**');
out.push(' * FICHIER GÉNÉRÉ AUTOMATIQUEMENT — NE PAS MODIFIER MANUELLEMENT.');
out.push(' * Source unique de vérité : contracts/openapi/scholarfind-api.yaml');
out.push(` * OpenAPI : ${spec.openapi} | Version contrat : ${spec.info?.version} | SHA-256 : ${yamlSha256}`);
out.push(` * Schémas générés : ${schemaNames.length} | Opérations générées : ${operations.length}`);
out.push(' * Commande : npm run openapi:types');
out.push(' */');
out.push('');
out.push(`export const OPENAPI_GENERATED_META = {`);
out.push(`  openapiVersion: ${JSON.stringify(String(spec.openapi))},`);
out.push(`  contractVersion: ${JSON.stringify(String(spec.info?.version))},`);
out.push(`  sha256: ${JSON.stringify(yamlSha256)},`);
out.push(`  schemaCount: ${schemaNames.length},`);
out.push(`  operationCount: ${operations.length},`);
out.push(`} as const;`);
out.push('');
out.push('export const OPENAPI_CONTRACT_SCHEMA_NAMES = [');
for (const name of schemaNames) {
  out.push(`  ${JSON.stringify(name)},`);
}
out.push('] as const;');
out.push('');
out.push('export type OpenApiSchemaName = (typeof OPENAPI_CONTRACT_SCHEMA_NAMES)[number];');
out.push('');

for (const name of schemaNames) {
  const tsBody = schemaToTs(schemasObj[name], '');
  out.push(`export type ${toTsIdent(name)} = ${tsBody};`);
  out.push('');
}

out.push('export interface OpenApiContractOperationMeta {');
out.push("  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';");
out.push('  path: string;');
out.push('  operationId: string;');
out.push('  tag: string;');
out.push('  requiredRoles: readonly string[];');
out.push('  publicEndpoint: boolean;');
out.push('}');
out.push('');
out.push('export const OPENAPI_CONTRACT_OPERATIONS: readonly OpenApiContractOperationMeta[] = [');
for (const op of operations) {
  out.push(
    `  { method: ${JSON.stringify(op.method)}, path: ${JSON.stringify(op.path)}, operationId: ${JSON.stringify(op.operationId)}, tag: ${JSON.stringify(op.tag)}, requiredRoles: ${JSON.stringify(op.requiredRoles)}, publicEndpoint: ${op.publicEndpoint} },`
  );
}
out.push('] as const;');
out.push('');

const rendered = out.join('\n');

if (checkOnly) {
  if (!fs.existsSync(generatedOutPath)) {
    console.error(`ERREUR: Fichier généré absent: ${generatedOutPath}`);
    process.exit(1);
  }
  const existing = fs.readFileSync(generatedOutPath, 'utf8').replace(/\r\n/g, '\n');
  if (existing !== rendered) {
    console.error('ERREUR: src/api/openapi.generated.ts n’est pas synchronisé avec contracts/openapi/scholarfind-api.yaml. Exécutez npm run openapi:types.');
    process.exit(1);
  }
  console.log('OK (--check): src/api/openapi.generated.ts est synchronisé.', {
    contractVersion: spec.info?.version,
    schemas: schemaNames.length,
    operations: operations.length,
    sha256: yamlSha256,
  });
} else {
  fs.writeFileSync(generatedOutPath, rendered, 'utf8');
  console.log('OK: src/api/openapi.generated.ts généré avec succès.', {
    contractVersion: spec.info?.version,
    schemas: schemaNames.length,
    operations: operations.length,
    sha256: yamlSha256,
  });
}
