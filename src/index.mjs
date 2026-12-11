/**
 * Cloudflare Worker Entrypoint for Kids Scroll:
 * - Remote MCP Server (Streamable HTTP at POST /mcp)
 * - Dynamic Filtered REST API (/api/games.json, /api/stories.json, /api/questions.json, /api/blogs.json, /api/search)
 * - Health & Discovery endpoints (/, /health, /.well-known/mcp.json)
 */

import {
  queryGames,
  queryStories,
  queryQuestions,
  queryBlogs,
  searchAll,
  CATALOG_META
} from './search.mjs';
import { handleJsonRpcMessage, MCP_TOOLS } from './mcp.mjs';

const MAX_BODY_BYTES = 32 * 1024;
const MAX_BATCH_SIZE = 20;
const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer'
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
  ...SECURITY_HEADERS
};

function sanitizeSessionId(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return SESSION_ID_REGEX.test(trimmed) ? trimmed : null;
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function paramsFromUrl(url) {
  const obj = {};
  for (const [k, v] of url.searchParams.entries()) {
    obj[k] = v;
  }
  return obj;
}

async function handleMcpPost(request) {
  const mcpBaseHeaders = { 'Cache-Control': 'no-store' };

  const contentLength = Number.parseInt(request.headers.get('Content-Length') || '', 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload Too Large' } },
      413,
      mcpBaseHeaders
    );
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: unreadable body' } },
      400,
      mcpBaseHeaders
    );
  }

  if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload Too Large' } },
      413,
      mcpBaseHeaders
    );
  }

  let payload;
  try {
    payload = JSON.parse(rawText);
  } catch {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } },
      400,
      mcpBaseHeaders
    );
  }

  const incomingSessionId = sanitizeSessionId(request.headers.get('Mcp-Session-Id'));
  const sessionHeaders = { ...mcpBaseHeaders };

  if (Array.isArray(payload)) {
    if (payload.length === 0 || payload.length > MAX_BATCH_SIZE) {
      return jsonResponse(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: `Invalid Request: batch size must be between 1 and ${MAX_BATCH_SIZE}` }
        },
        400,
        mcpBaseHeaders
      );
    }
    const responses = [];
    for (const item of payload) {
      if (item?.method === 'initialize' && !incomingSessionId) {
        sessionHeaders['Mcp-Session-Id'] = crypto.randomUUID();
      }
      const res = handleJsonRpcMessage(item);
      if (res !== null) responses.push(res);
    }
    if (responses.length === 0) {
      return new Response(null, { status: 202, headers: { ...CORS_HEADERS, ...sessionHeaders } });
    }
    return jsonResponse(responses, 200, sessionHeaders);
  }

  if (payload?.method === 'initialize') {
    sessionHeaders['Mcp-Session-Id'] = incomingSessionId || crypto.randomUUID();
  } else if (incomingSessionId) {
    sessionHeaders['Mcp-Session-Id'] = incomingSessionId;
  }

  const response = handleJsonRpcMessage(payload);
  if (response === null) {
    return new Response(null, { status: 202, headers: { ...CORS_HEADERS, ...sessionHeaders } });
  }
  return jsonResponse(response, 200, sessionHeaders);
}

export async function handleRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // Remote MCP Streamable HTTP endpoint
  if (path === '/mcp') {
    if (method === 'POST') {
      return handleMcpPost(request);
    }
    if (method === 'DELETE') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    return new Response(JSON.stringify({ error: 'Use POST /mcp for Streamable HTTP JSON-RPC requests.' }), {
      status: 405,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Allow: 'POST, DELETE, OPTIONS',
        ...CORS_HEADERS
      }
    });
  }

  if (method !== 'GET') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'GET, OPTIONS' });
  }

  const queryParams = paramsFromUrl(url);

  // Health & discovery
  if (path === '/' || path === '/health') {
    return jsonResponse({
      name: 'Kids Scroll Remote MCP & Filtered API',
      status: 'ok',
      website: 'https://www.offlinekidsgames.com',
      mcpEndpoint: `${url.origin}/mcp`,
      openapiSpec: 'https://www.offlinekidsgames.com/openapi.json',
      catalogs: CATALOG_META,
      tools: MCP_TOOLS.map(t => t.name)
    });
  }

  if (path === '/.well-known/mcp.json') {
    return jsonResponse({
      name: 'Kids Scroll',
      description: 'Ad-free educational games, read-aloud stories, preschool wonder facts, and parenting guides for ages 1-5.',
      mcp: {
        transport: 'streamable-http',
        endpoint: `${url.origin}/mcp`,
        authentication: 'none'
      },
      privacyPolicy: 'https://www.offlinekidsgames.com/pages/privacy-policy.html',
      termsOfService: 'https://www.offlinekidsgames.com/pages/terms-conditions.html',
      website: 'https://www.offlinekidsgames.com'
    });
  }

  if (path === '/openapi.json') {
    return new Response(null, {
      status: 302,
      headers: {
        Location: 'https://www.offlinekidsgames.com/openapi.json',
        ...CORS_HEADERS
      }
    });
  }

  // API index for browser / developer discovery
  if (path === '/api') {
    return jsonResponse({
      name: 'Kids Scroll Dynamic Filtered API',
      openapiSpec: 'https://www.offlinekidsgames.com/openapi.json',
      mcpEndpoint: `${url.origin}/mcp`,
      catalogs: CATALOG_META,
      endpoints: {
        games: `${url.origin}/api/games.json?age=2+&category=Sensory&query=calm&limit=6`,
        stories: `${url.origin}/api/stories.json?age=2+&topic=bedtime&limit=5`,
        questions: `${url.origin}/api/questions.json?topic=cat&limit=5`,
        blogs: `${url.origin}/api/blogs.json?query=airplane&limit=5`,
        search: `${url.origin}/api/search?query=bedtime&age=2+&limit=3`
      }
    });
  }

  // Dynamic filtered REST endpoints (both clean & .json paths for full OpenAPI compatibility)
  if (path === '/api/games' || path === '/api/games.json') {
    return jsonResponse(queryGames(queryParams), 200, {
      'Cache-Control': 'public, max-age=300'
    });
  }

  if (path === '/api/stories' || path === '/api/stories.json') {
    return jsonResponse(queryStories(queryParams), 200, {
      'Cache-Control': 'public, max-age=300'
    });
  }

  if (path === '/api/questions' || path === '/api/questions.json') {
    return jsonResponse(queryQuestions(queryParams), 200, {
      'Cache-Control': 'public, max-age=300'
    });
  }

  if (path === '/api/blogs' || path === '/api/blogs.json') {
    return jsonResponse(queryBlogs(queryParams), 200, {
      'Cache-Control': 'public, max-age=300'
    });
  }

  if (path === '/api/search') {
    return jsonResponse(searchAll(queryParams), 200, {
      'Cache-Control': 'public, max-age=300'
    });
  }

  return jsonResponse({ error: 'Not Found', path }, 404);
}

export default {
  async fetch(request) {
    return handleRequest(request);
  }
};
