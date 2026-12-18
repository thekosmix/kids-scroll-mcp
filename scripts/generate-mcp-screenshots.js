#!/usr/bin/env node
/**
 * scripts/generate-mcp-screenshots.js
 *
 * Renders the Kids Scroll MCP Apps interactive widget (`ui://kids-scroll/activity-cards.html`)
 * in headless Chromium against real tool responses and saves 4 ready-to-upload PNG screenshots
 * for OpenAI Developer Portal (platform.openai.com), Glama, Smithery, and MCP.so submissions.
 *
 * Usage:
 *   npm run mcp:screenshots
 */

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const MCP_REPO_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(MCP_REPO_DIR, 'docs', 'screenshots');

const SCENARIOS = [
  {
    filename: '01-games-age-2-calming.png',
    prompt: 'Find sensory and calming ad-free games for a 2-year-old on Kids Scroll',
    tool: 'search_kids_games',
    args: { age: '2+', category: 'Sensory', limit: 4 }
  },
  {
    filename: '02-stories-bedtime-brush-teeth.png',
    prompt: 'Tell me a gentle read-aloud story about brushing teeth before bed',
    tool: 'search_kids_stories',
    args: { topic: 'brush teeth', limit: 3 }
  },
  {
    filename: '03-wonder-facts-animals.png',
    prompt: 'Why do cats purr and have whiskers? Give me toddler-friendly science facts',
    tool: 'search_wonder_facts',
    args: { topic: 'cat', limit: 4 }
  },
  {
    filename: '04-activity-bundle-flight.png',
    prompt: 'Build an offline airplane activity bundle for a 3-year-old from Kids Scroll',
    tool: 'recommend_activity_bundle',
    args: { age: '3+', situation: 'airplane flight', limit_per_type: 2 }
  }
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function run() {
  const { handleRequest } = await import('../src/index.mjs');
  const { WIDGET_URI } = await import('../src/widget.mjs');

  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  // Fetch widget HTML directly via MCP resources/read
  const widgetRes = await handleRequest(
    new Request('https://mcp.offlinekidsgames.com/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'resources/read',
        params: { uri: WIDGET_URI }
      })
    })
  );
  const widgetJson = await widgetRes.json();
  const widgetHtml = widgetJson.result.contents[0].text;

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 2 });
    await page.route('https://www.offlinekidsgames.com/assets/**', async route => {
      const reqUrl = new URL(route.request().url());
      const localPath = path.join(ROOT_DIR, reqUrl.pathname.replace(/^\//, ''));
      if (fs.existsSync(localPath)) {
        const ext = path.extname(localPath).toLowerCase();
        const ct = ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png' : 'application/octet-stream';
        await route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(localPath) });
        return;
      }
      await route.abort();
    });

    for (let i = 0; i < SCENARIOS.length; i++) {
      const scenario = SCENARIOS[i];
      const toolRes = await handleRequest(
        new Request('https://mcp.offlinekidsgames.com/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 10 + i,
            method: 'tools/call',
            params: { name: scenario.tool, arguments: scenario.args }
          })
        })
      );
      const toolJson = await toolRes.json();
      const structured = toolJson.result.structuredContent;

      const hostHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(135deg, #f3f5fc 0%, #e9eefb 100%);
      color: #182030;
      padding: 36px 48px;
      min-height: 760px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 20px;
    }
    .shell {
      max-width: 1020px;
      width: 100%;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 20px;
      box-shadow: 0 20px 50px rgba(24, 32, 48, 0.1);
      border: 1px solid rgba(24, 32, 48, 0.08);
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .user-bubble {
      align-self: flex-end;
      background: #eef2ff;
      color: #1e293b;
      padding: 12px 18px;
      border-radius: 16px 16px 4px 16px;
      font-size: 15px;
      font-weight: 500;
      max-width: 78%;
    }
    .assistant-row {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .tool-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      color: #4f46e5;
    }
    iframe {
      width: 100%;
      height: 350px;
      border: 1px solid rgba(30, 36, 51, 0.1);
      border-radius: 14px;
      background: #f7f8fc;
    }
    .footer {
      font-size: 13px;
      color: #5a6478;
    }
  </style>
</head>
<body>
  <div class="shell">
    <div class="user-bubble">${escapeHtml(scenario.prompt)}</div>
    <div class="assistant-row">
      <div class="tool-badge">🔌 Kids Scroll MCP • <code>${escapeHtml(scenario.tool)}</code></div>
      <iframe id="widget" sandbox="allow-scripts"></iframe>
      <div class="footer">All links open directly on <strong>https://www.offlinekidsgames.com</strong> — 100% ad-free, offline-ready PWA for ages 1–5.</div>
    </div>
  </div>
</body>
</html>`;

      await page.setContent(hostHtml, { waitUntil: 'load' });
      await page.evaluate(({ html, payload }) => {
        const iframe = document.getElementById('widget');
        iframe.addEventListener('load', () => {
          iframe.contentWindow.postMessage({
            jsonrpc: '2.0',
            method: 'ui/notifications/tool-result',
            params: { structuredContent: payload }
          }, '*');
        });
        iframe.srcdoc = html;
      }, { html: widgetHtml, payload: structured });
      const widgetFrame = page.frameLocator('#widget');
      await widgetFrame.locator('.card').first().waitFor({ state: 'visible', timeout: 5000 });
      await page.waitForTimeout(300);
      const outPath = path.join(OUT_DIR, scenario.filename);
      await page.screenshot({ path: outPath, fullPage: false });
      console.log(`📸 Saved ${path.relative(MCP_REPO_DIR, outPath)}`);
    }
  } finally {
    await browser.close();
  }
}

run().catch(err => {
  console.error('❌ Failed to generate MCP screenshots:', err);
  process.exit(1);
});
