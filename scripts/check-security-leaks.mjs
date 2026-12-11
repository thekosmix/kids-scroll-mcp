#!/usr/bin/env node
/**
 * scripts/check-security-leaks.mjs
 * Zero-dependency security & privacy guardrail for kids-scroll-mcp (public repo).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
let mode = 'all';
let rangeSpec = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--staged') mode = 'staged';
  else if (args[i] === '--all') mode = 'all';
  else if (args[i] === '--range' && args[i + 1]) {
    mode = 'range';
    rangeSpec = args[++i];
  }
}

const SKIP_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.zip', '.woff', '.woff2']);
const SECRET_RULES = [
  { name: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: 'Google API Key (AIza)', regex: /AIza[0-9A-Za-z\-_]{35}/ },
  { name: 'GCP Service Account private_key_id', regex: /"private_key_id"\s*:\s*"[0-9a-f]{20,}"/i },
  { name: 'GitHub Token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Slack Token', regex: /\bxox[baprs]-[0-9A-Za-z\-]{10,}\b/ },
  { name: 'Telegram Bot Token', regex: /\b\d{8,11}:AA[A-Za-z0-9_-]{33}\b/ },
  { name: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'OpenAI / Anthropic API Key', regex: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: 'JWT Token', regex: /\beyJ[A-Za-z0-9_-]{18,}\.eyJ[A-Za-z0-9_-]{18,}\.[A-Za-z0-9_-]{18,}\b/ },
  { name: 'Cloudflare API Token/Key', regex: /(?:cloudflare|cf)[_-]?(?:api[_-]?)?(?:key|token)\s*[:=]\s*['"`]?[A-Za-z0-9_\-]{20,}/i },
  { name: 'Hardcoded Bearer/Basic Auth Header', regex: /Authorization['"]?\s*[:=]\s*['"](?:Bearer|Basic)\s+[A-Za-z0-9_\-.=]{16,}['"]/i }
];

function gitExec(gitArgs) {
  try {
    return execFileSync('git', ['-C', repoDir, ...gitArgs], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch {
    return '';
  }
}

function getTargetFiles() {
  if (mode === 'staged') return gitExec(['diff', '--cached', '--name-only', '--diff-filter=ACM']).split('\n').filter(Boolean);
  if (mode === 'range' && rangeSpec) return gitExec(['diff', '--name-only', '--diff-filter=ACM', rangeSpec]).split('\n').filter(Boolean);
  return gitExec(['ls-files']).split('\n').filter(Boolean);
}

function readContent(relPath) {
  if (mode === 'staged') {
    try {
      return execFileSync('git', ['-C', repoDir, 'show', `:${relPath}`], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    } catch {
      return null;
    }
  }
  const abs = path.join(repoDir, relPath);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile() || fs.statSync(abs).size > 5 * 1024 * 1024) return null;
  return fs.readFileSync(abs, 'utf8');
}

const errors = [];
const files = getTargetFiles();

for (const relPath of files) {
  const base = path.basename(relPath);
  const ext = path.extname(relPath).toLowerCase();

  if (
    ((base === '.env' || base.startsWith('.env.')) && base !== '.env.example') ||
    base === '.dev.vars' ||
    ['.key', '.pem', '.keystore', '.jks', '.p12', '.pfx', '.aab', '.apk'].includes(ext) ||
    relPath.startsWith('credentials/') ||
    relPath.startsWith('.auth/')
  ) {
    errors.push(`Forbidden file in public repo: ${relPath}`);
    continue;
  }

  if (SKIP_EXT.has(ext) || relPath === 'scripts/check-security-leaks.mjs') continue;
  const content = readContent(relPath);
  if (content === null) continue;

  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('security-ignore')) continue;
    for (const rule of SECRET_RULES) {
      if (rule.regex.test(line)) errors.push(`[${rule.name}] in ${relPath}:${i + 1}`);
    }
    if (/(\/home\/[a-zA-Z0-9_-]+\/|\/Users\/[a-zA-Z0-9_-]+\/)/.test(line)) {
      errors.push(`[Local Path Leak] in public repo ${relPath}:${i + 1}`);
    }
  }

  if (['.js', '.mjs', '.html'].includes(ext) && !relPath.startsWith('tests/')) {
    if (/window\.addEventListener\s*\(\s*['"]message['"]/.test(content)) {
      const hasCheck = /event\.origin|event\.source\s*[!=]==\s*window\.parent/.test(content);
      if (!hasCheck && !content.includes('security-ignore')) {
        errors.push(`[Unvalidated message listener] in ${relPath}`);
      }
    }
  }
}

// Enforce GitHub noreply email on public repo commits/pushes
if (mode === 'staged') {
  const email = gitExec(['config', '--get', 'user.email']);
  if (email && !email.endsWith('@users.noreply.github.com')) {
    errors.push(`[Public Repo Email Privacy] git user.email is "${email}". Set a @users.noreply.github.com email first.`);
  }
} else if (mode === 'range' && rangeSpec) {
  const rows = gitExec(['log', rangeSpec, '--format=%h %ae %ce']).split('\n').filter(Boolean);
  for (const row of rows) {
    const [hash, ae, ce] = row.split(/\s+/);
    if (ae && !ae.endsWith('@users.noreply.github.com')) {
      errors.push(`[Public Repo Email Privacy] Commit ${hash} exposes author email "${ae}"`);
    }
    if (ce && !ce.endsWith('@users.noreply.github.com')) {
      errors.push(`[Public Repo Email Privacy] Commit ${hash} exposes committer email "${ce}"`);
    }
  }
}

console.log(`🛡️  Running kids-scroll-mcp Security & Privacy Guardrail (mode=${mode})...`);
if (errors.length > 0) {
  console.error(`\n❌ SECURITY GUARDRAIL FAILED (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
  errors.forEach((e, idx) => console.error(`  ${idx + 1}. ${e}`));
  process.exit(1);
}
console.log(`✅ Security & Privacy Guardrail PASSED (${files.length} files checked).`);
