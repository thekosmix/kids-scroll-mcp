#!/usr/bin/env node
/**
 * Standalone Node.js Streamable HTTP server for Docker / Glama / local hosting.
 * Delegates all routing and MCP JSON-RPC handling to handleRequest() in ./index.mjs.
 */

import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { handleRequest } from './index.mjs';

const MAX_BODY_BYTES = 32 * 1024;

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on('data', chunk => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        aborted = true;
        reject(Object.assign(new Error('Payload Too Large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });

    req.on('error', err => {
      if (!aborted) reject(err);
    });
  });
}

export function createNodeServer() {
  return http.createServer(async (req, res) => {
    try {
      const method = (req.method || 'GET').toUpperCase();
      const host = req.headers.host || '127.0.0.1:8080';
      const url = `http://${host}${req.url || '/'}`;

      const headers = new Headers();
      for (const [key, val] of Object.entries(req.headers)) {
        if (val !== undefined) {
          headers.set(key, Array.isArray(val) ? val.join(', ') : val);
        }
      }

      const init = { method, headers };
      if (method !== 'GET' && method !== 'HEAD') {
        const body = await readRequestBody(req);
        if (body.length > 0) {
          init.body = body;
        }
      }

      const webReq = new Request(url, init);
      const webRes = await handleRequest(webReq);

      res.statusCode = webRes.status;
      for (const [key, val] of webRes.headers.entries()) {
        res.setHeader(key, val);
      }

      const buf = Buffer.from(await webRes.arrayBuffer());
      res.end(buf);
    } catch (err) {
      if (err && err.statusCode === 413) {
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload Too Large' } }));
        return;
      }
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    }
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number.parseInt(process.env.PORT || '8080', 10);
  const host = process.env.HOST || '0.0.0.0';
  const server = createNodeServer();
  server.listen(port, host, () => {
    console.error(`Kids Scroll MCP Node server listening on http://${host}:${port}/mcp`);
  });
}
