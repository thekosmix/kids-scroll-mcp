#!/usr/bin/env node
/**
 * Integration test suite for Kids Scroll Remote MCP Server, MCP Apps Widget & Dynamic REST API.
 * Run with: npm test
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.mjs';
import { createNodeServer } from '../src/node-server.mjs';
import { processStdioLine } from '../src/stdio.mjs';
import { WIDGET_URI, WIDGET_MIME_TYPE } from '../src/widget.mjs';
import { CATALOG_META, GAMES, STORIES, QUESTIONS, BLOGS } from '../src/catalog-data.mjs';

async function callWorker(path, { method = 'GET', body = null, headers = {} } = {}) {
  const url = `https://mcp.offlinekidsgames.com${path}`;
  const init = {
    method,
    headers: {
      ...(body !== null ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    }
  };
  if (body !== null) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const req = new Request(url, init);
  const res = await handleRequest(req);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

test('GET /health and /.well-known/mcp.json return discovery metadata', async () => {
  const health = await callWorker('/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.status, 'ok');
  assert.equal(health.json.catalogs.gamesTotal, CATALOG_META.gamesTotal);
  assert.equal(health.json.catalogs.storiesTotal, CATALOG_META.storiesTotal);
  assert.equal(health.json.catalogs.questionsTotal, CATALOG_META.questionsTotal);
  assert.equal(health.json.catalogs.blogsTotal, CATALOG_META.blogsTotal);
  assert.equal(CATALOG_META.gamesTotal, GAMES.length);
  assert.equal(CATALOG_META.storiesTotal, STORIES.length);
  assert.equal(CATALOG_META.questionsTotal, QUESTIONS.length);
  assert.equal(CATALOG_META.blogsTotal, BLOGS.length);
  assert.ok(GAMES.length >= 59);

  const wellKnown = await callWorker('/.well-known/mcp.json');
  assert.equal(wellKnown.status, 200);
  assert.equal(wellKnown.json.mcp.transport, 'streamable-http');
  assert.equal(wellKnown.json.mcp.authentication, 'none');
  assert.equal(wellKnown.json.mcp.endpoint, 'https://mcp.offlinekidsgames.com/mcp');

  const apiIndex = await callWorker('/api/');
  assert.equal(apiIndex.status, 200);
  assert.ok(apiIndex.json.endpoints.games.includes('/api/games.json'));
  assert.ok(apiIndex.json.endpoints.search.includes('/api/search'));

  const openapiRedirect = await callWorker('/openapi.json');
  assert.equal(openapiRedirect.status, 302);
  assert.equal(openapiRedirect.headers.get('Location'), 'https://www.offlinekidsgames.com/openapi.json');
});

test('OPTIONS /mcp returns CORS headers with Mcp-Session-Id exposed', async () => {
  const res = await callWorker('/mcp', { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  assert.ok(res.headers.get('Access-Control-Expose-Headers').includes('Mcp-Session-Id'));
});

test('GET /api/* endpoints perform real server-side filtering', async () => {
  const gamesRes = await callWorker('/api/games.json?age=2+&query=drawing&limit=3');
  assert.equal(gamesRes.status, 200);
  assert.ok(gamesRes.json.games.length >= 1 && gamesRes.json.games.length <= 3);
  assert.ok(gamesRes.json.games.some(g => g.id === 'drawing-canvas'));

  const storiesRes = await callWorker('/api/stories.json?topic=brush+teeth&limit=3');
  assert.equal(storiesRes.status, 200);
  assert.ok(storiesRes.json.stories.length >= 1);
  assert.equal(storiesRes.json.stories[0].id, 'toothpaste-train');
  assert.ok(storiesRes.json.stories[0].snippet.length > 20);

  const questionsRes = await callWorker('/api/questions.json?topic=cat&limit=3');
  assert.equal(questionsRes.status, 200);
  assert.ok(questionsRes.json.questions.length >= 1);
  assert.equal(questionsRes.json.questions[0].id, 'cat');
  assert.ok(questionsRes.json.questions[0].answerSnippet.length > 20);

  const blogsRes = await callWorker('/api/blogs.json?query=airplane&limit=3');
  assert.equal(blogsRes.status, 200);
  assert.ok(blogsRes.json.blogs.length >= 1);
  assert.ok(blogsRes.json.blogs.some(b => b.id.includes('airplane')));

  const searchRes = await callWorker('/api/search?query=bedtime&age=2+&limit=2');
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.json.totalMatches > 0);
  assert.ok(searchRes.json.games.length <= 2);
  assert.ok(searchRes.json.stories.length <= 2);
});

test('MCP initialize, notifications/initialized, and GET /mcp 405 behavior', async () => {
  const getMcp = await callWorker('/mcp', { method: 'GET' });
  assert.equal(getMcp.status, 405);

  const init = await callWorker('/mcp', {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'test-client', version: '1.0.0' }
      }
    }
  });
  assert.equal(init.status, 200);
  assert.ok(init.headers.get('Mcp-Session-Id'));
  assert.equal(init.json.result.protocolVersion, '2025-03-26');
  assert.equal(init.json.result.serverInfo.name, 'kids-scroll');

  const notif = await callWorker('/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', method: 'notifications/initialized' }
  });
  assert.equal(notif.status, 202);
});

test('MCP tools/list includes titles, readOnlyHint annotations, and MCP App widget URI', async () => {
  const res = await callWorker('/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 2, method: 'tools/list' }
  });
  assert.equal(res.status, 200);
  const tools = res.json.result.tools;
  assert.equal(tools.length, 5);
  for (const tool of tools) {
    assert.ok(tool.title && tool.title.length > 3, `Missing title on ${tool.name}`);
    assert.equal(tool.annotations?.readOnlyHint, true, `readOnlyHint missing on ${tool.name}`);
    assert.equal(tool.annotations?.destructiveHint, false);
    assert.equal(tool._meta?.ui?.resourceUri, WIDGET_URI);
  }
});

test('MCP tools/call executes all 5 tools with text content and structuredContent', async () => {
  const cases = [
    { name: 'search_kids_games', args: { age: '3+', query: 'alphabet', limit: 3 } },
    { name: 'search_kids_games', args: { age: '2+', query: 'alphabet', limit: 2 } },
    { name: 'search_kids_stories', args: { topic: 'potty', limit: 2 } },
    { name: 'search_wonder_facts', args: { topic: 'rainbow', limit: 2 } },
    { name: 'search_parenting_guides', args: { query: 'youtube', limit: 2 } },
    { name: 'recommend_activity_bundle', args: { age: '3+', situation: 'airplane flight', limit_per_type: 2 } }
  ];

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    const res = await callWorker('/mcp', {
      method: 'POST',
      body: {
        jsonrpc: '2.0',
        id: 10 + i,
        method: 'tools/call',
        params: { name: c.name, arguments: c.args }
      }
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.result.isError, false);
    assert.ok(res.json.result.content[0].text.includes('https://www.offlinekidsgames.com/'));
    assert.ok(res.json.result.content[0].text.includes('https://play.google.com/store/apps/details?id=com.kidsscroll.www.twa'));
    assert.ok(res.json.result.structuredContent.androidAppUrl.includes('play.google.com/store/apps/details'));
    assert.ok(Array.isArray(res.json.result.structuredContent.items));
    assert.ok(res.json.result.structuredContent.items.length >= 1);
  }

  // Verify category-matched Play Store CSL slug routing on games, stories, and wonders
  const pottyRes = await callWorker('/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'search_kids_stories', arguments: { topic: 'potty', limit: 1 } } }
  });
  assert.ok(pottyRes.json.result.structuredContent.androidAppUrl.includes('listing=life-skills'));

  const rainbowRes = await callWorker('/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 19, method: 'tools/call', params: { name: 'search_wonder_facts', arguments: { topic: 'rainbow', limit: 1 } } }
  });
  assert.ok(rainbowRes.json.result.structuredContent.androidAppUrl.includes('listing=wonders'));
});

test('MCP resources/list and resources/read serve valid MCP Apps HTML widget', async () => {
  const listRes = await callWorker('/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 20, method: 'resources/list' }
  });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.json.result.resources[0].uri, WIDGET_URI);
  assert.equal(listRes.json.result.resources[0].mimeType, WIDGET_MIME_TYPE);

  const readRes = await callWorker('/mcp', {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 21,
      method: 'resources/read',
      params: { uri: WIDGET_URI }
    }
  });
  assert.equal(readRes.status, 200);
  const content = readRes.json.result.contents[0];
  assert.equal(content.mimeType, WIDGET_MIME_TYPE);
  assert.ok(content.text.includes('ui/notifications/tool-result'));
  assert.ok(content.text.includes('ui/open-link'));
  const scriptMatch = content.text.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'Widget HTML should contain a <script> block');
  assert.doesNotThrow(() => new Function(scriptMatch[1]), 'Widget inline JS must be syntactically valid');
});

test('MCP error handling for malformed JSON and unknown tools', async () => {
  const badJson = await callWorker('/mcp', { method: 'POST', body: '{bad json' });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.json.error.code, -32700);

  const unknownTool = await callWorker('/mcp', {
    method: 'POST',
    body: {
      jsonrpc: '2.0',
      id: 30,
      method: 'tools/call',
      params: { name: 'nonexistent_tool', arguments: {} }
    }
  });
  assert.equal(unknownTool.status, 200);
  assert.equal(unknownTool.json.error.code, -32602);
});

test('MCP security hardening: body cap, batch limit, session ID validation, and security headers', async () => {
  // 1. Oversized POST body (> 32KB) returns 413
  const bigBody = JSON.stringify({
    jsonrpc: '2.0',
    id: 40,
    method: 'tools/call',
    params: { name: 'search_kids_games', arguments: { query: 'a'.repeat(35000) } }
  });
  const bigRes = await callWorker('/mcp', { method: 'POST', body: bigBody });
  assert.equal(bigRes.status, 413);
  assert.equal(bigRes.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(bigRes.headers.get('Referrer-Policy'), 'no-referrer');
  assert.equal(bigRes.headers.get('Cache-Control'), 'no-store');

  // 2. Oversized batch (> 20) and empty batch return 400
  const hugeBatch = Array.from({ length: 21 }, (_, i) => ({
    jsonrpc: '2.0',
    id: i + 1,
    method: 'ping'
  }));
  const batchRes = await callWorker('/mcp', { method: 'POST', body: hugeBatch });
  assert.equal(batchRes.status, 400);

  const emptyBatchRes = await callWorker('/mcp', { method: 'POST', body: [] });
  assert.equal(emptyBatchRes.status, 400);

  // 3. Invalid Mcp-Session-Id is NOT echoed back
  const badSessionRes = await callWorker('/mcp', {
    method: 'POST',
    headers: { 'Mcp-Session-Id': 'bad<script>header' },
    body: { jsonrpc: '2.0', id: 41, method: 'ping' }
  });
  assert.equal(badSessionRes.status, 200);
  assert.equal(badSessionRes.headers.get('Mcp-Session-Id'), null);

  // 4. Widget enforces parent source check and safeAllowedUrl allowlist
  const readRes = await callWorker('/mcp', {
    method: 'POST',
    body: { jsonrpc: '2.0', id: 42, method: 'resources/read', params: { uri: WIDGET_URI } }
  });
  const html = readRes.json.result.contents[0].text;
  assert.ok(html.includes('event.source !== window.parent'));
  assert.ok(html.includes('function safeAllowedUrl('));
});

test('Standalone Node HTTP server serves /health and POST /mcp on Docker port', async () => {
  const server = createNodeServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.status, 'ok');

    const mcpRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 50, method: 'tools/list' })
    });
    assert.equal(mcpRes.status, 200);
    const mcpJson = await mcpRes.json();
    assert.equal(mcpJson.result.tools.length, 5);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('Stdio transport handles initialize, notifications, and tools/list', () => {
  const initOut = JSON.parse(
    processStdioLine(JSON.stringify({ jsonrpc: '2.0', id: 60, method: 'initialize', params: { protocolVersion: '2025-03-26' } }))
  );
  assert.equal(initOut.result.serverInfo.name, 'kids-scroll');

  const notifOut = processStdioLine(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }));
  assert.equal(notifOut, null);

  const toolsOut = JSON.parse(processStdioLine(JSON.stringify({ jsonrpc: '2.0', id: 61, method: 'tools/list' })));
  assert.equal(toolsOut.result.tools.length, 5);
});
