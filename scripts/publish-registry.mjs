#!/usr/bin/env node
/**
 * Validates version parity across manifests and publishes server.json
 * to the Official MCP Registry (registry.modelcontextprotocol.io) via DNS auth.
 *
 * Usage:
 *   node scripts/publish-registry.mjs --dry-run
 *   node scripts/publish-registry.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOMAIN = process.env.MCP_REGISTRY_DOMAIN || 'offlinekidsgames.com';
const KEY_PATH = process.env.MCP_REGISTRY_KEY_PATH
  ? path.resolve(ROOT, process.env.MCP_REGISTRY_KEY_PATH)
  : path.join(ROOT, 'credentials', 'mcp-registry-key.pem');
const dryRun = process.argv.includes('--dry-run');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function assertVersionSync() {
  const pkg = readJson('package.json');
  const server = readJson('server.json');
  const lhm = readJson('lhm.plugin.json');
  const mcpSrc = fs.readFileSync(path.join(ROOT, 'src', 'mcp.mjs'), 'utf8');
  const widgetSrc = fs.readFileSync(path.join(ROOT, 'src', 'widget.mjs'), 'utf8');

  const mcpVersionMatch = mcpSrc.match(/serverInfo:\s*\{[\s\S]*?version:\s*'([^']+)'/);
  const widgetVersionMatch = widgetSrc.match(/appInfo:\s*\{[^}]*version:\s*'([^']+)'/);

  const versions = {
    'package.json': pkg.version,
    'server.json': server.version,
    'lhm.plugin.json': lhm.version,
    'src/mcp.mjs': mcpVersionMatch ? mcpVersionMatch[1] : null,
    'src/widget.mjs': widgetVersionMatch ? widgetVersionMatch[1] : null
  };

  const unique = new Set(Object.values(versions));
  if (unique.size !== 1 || !pkg.version) {
    console.error('Version mismatch detected across files:', versions);
    process.exit(1);
  }
  console.log(`Version sync OK: ${pkg.version}`);
  return pkg.version;
}

function extractEd25519PrivateKeyHex(pemPath) {
  if (!fs.existsSync(pemPath)) {
    throw new Error(`Missing Ed25519 key file at ${path.relative(ROOT, pemPath)}`);
  }
  const keyObj = crypto.createPrivateKey(fs.readFileSync(pemPath, 'utf8'));
  const pkcs8Der = keyObj.export({ type: 'pkcs8', format: 'der' });
  // PKCS#8 Ed25519 DER ends with the 32-byte raw private key seed.
  return pkcs8Der.subarray(pkcs8Der.length - 32).toString('hex');
}

function runPublisher(args) {
  execFileSync('mcp-publisher', args, {
    cwd: ROOT,
    stdio: 'inherit'
  });
}

const version = assertVersionSync();

console.log('Validating server.json...');
runPublisher(['validate', 'server.json']);

if (dryRun) {
  const keyExists = fs.existsSync(KEY_PATH);
  console.log(`Dry run complete for v${version} (DNS key present: ${keyExists}).`);
  process.exit(0);
}

const privateKeyHex = extractEd25519PrivateKeyHex(KEY_PATH);
console.log(`Authenticating DNS domain ${DOMAIN} with mcp-publisher...`);
runPublisher(['login', 'dns', '--domain', DOMAIN, '--private-key', privateKeyHex]);

console.log(`Publishing com.offlinekidsgames/kids-scroll@${version} to Official MCP Registry...`);
runPublisher(['publish']);
console.log(`Published v${version} successfully.`);
