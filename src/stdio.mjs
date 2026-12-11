#!/usr/bin/env node
/**
 * Standard I/O (stdio) JSON-RPC transport entrypoint for local MCP clients.
 */

import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import { handleJsonRpcMessage } from './mcp.mjs';

export function processStdioLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return null;

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    return JSON.stringify({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: invalid JSON' }
    });
  }

  if (Array.isArray(msg)) {
    const out = msg.map(item => handleJsonRpcMessage(item)).filter(Boolean);
    return out.length > 0 ? JSON.stringify(out) : null;
  }

  const res = handleJsonRpcMessage(msg);
  return res !== null ? JSON.stringify(res) : null;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', line => {
    const out = processStdioLine(line);
    if (out !== null) {
      process.stdout.write(out + '\n');
    }
  });
}
