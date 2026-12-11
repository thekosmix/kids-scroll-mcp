/**
 * Interactive MCP Apps HTML widget for Kids Scroll.
 * Compatible with ChatGPT Apps SDK & Claude Connectors (text/html;profile=mcp-app).
 */

export const WIDGET_URI = 'ui://kids-scroll/activity-cards.html';
export const WIDGET_MIME_TYPE = 'text/html;profile=mcp-app';

export function buildActivityWidgetHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Kids Scroll Activity Cards</title>
  <style>
    :root {
      --bg: #f7f8fc;
      --card: #ffffff;
      --ink: #1e2433;
      --muted: #5a6478;
      --brand: #6a11cb;
      --brand-2: #2575fc;
      --badge-bg: #eef2ff;
      --badge-ink: #4338ca;
      --border: rgba(30, 36, 51, 0.1);
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #151822;
        --card: #1e2230;
        --ink: #f3f5fa;
        --muted: #a6b0c3;
        --badge-bg: rgba(99, 102, 241, 0.22);
        --badge-ink: #c7d2fe;
        --border: rgba(255, 255, 255, 0.12);
      }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      padding: 12px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 14px;
    }
    .pill {
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 999px;
      background: linear-gradient(135deg, var(--brand), var(--brand-2));
      color: #fff;
    }
    .filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }
    .filter-btn {
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--muted);
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      cursor: pointer;
    }
    .filter-btn.active {
      background: var(--brand);
      border-color: var(--brand);
      color: #fff;
    }
    .carousel {
      display: flex;
      gap: 12px;
      overflow-x: auto;
      padding-bottom: 6px;
      scroll-snap-type: x mandatory;
    }
    .card {
      flex: 0 0 250px;
      scroll-snap-align: start;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
    }
    .card-top {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .thumb {
      width: 46px;
      height: 46px;
      border-radius: 10px;
      background: var(--badge-bg);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      flex-shrink: 0;
      overflow: hidden;
    }
    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .meta-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 4px;
    }
    .badge {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--badge-bg);
      color: var(--badge-ink);
    }
    .title {
      font-size: 14px;
      font-weight: 700;
      line-height: 1.25;
    }
    .cat {
      font-size: 11px;
      color: var(--muted);
      margin-top: 2px;
    }
    .desc {
      font-size: 12px;
      color: var(--muted);
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .cta {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      padding: 8px 12px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--brand), var(--brand-2));
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      text-decoration: none;
      border: none;
      cursor: pointer;
    }
    .empty {
      padding: 18px;
      text-align: center;
      color: var(--muted);
      font-size: 13px;
      background: var(--card);
      border-radius: 12px;
      border: 1px dashed var(--border);
    }
  </style>
</head>
<body>
  <div id="root">
    <div class="empty">Loading Kids Scroll recommendations...</div>
  </div>
  <script>
    (function () {
      var root = document.getElementById('root');
      var state = { title: 'Kids Scroll Picks', items: [], filter: 'all' };

      function esc(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function typeEmoji(kind) {
        if (kind === 'game') return '🎮';
        if (kind === 'story') return '📖';
        if (kind === 'question') return '💡';
        return '📝';
      }

      function typeLabel(kind) {
        if (kind === 'game') return 'Game';
        if (kind === 'story') return 'Story';
        if (kind === 'question') return 'Wonder';
        return 'Guide';
      }

      function safeAllowedUrl(raw) {
        if (typeof raw !== 'string' || !raw) return '';
        try {
          var parsed = new URL(raw);
          if (parsed.protocol !== 'https:') return '';
          if (parsed.hostname !== 'www.offlinekidsgames.com' && parsed.hostname !== 'cdn.jsdelivr.net') {
            return '';
          }
          return parsed.href;
        } catch (e) {
          return '';
        }
      }

      function openUrl(url) {
        var safeUrl = safeAllowedUrl(url);
        if (!safeUrl) return;
        try {
          window.parent.postMessage({
            jsonrpc: '2.0',
            id: Date.now(),
            method: 'ui/open-link',
            params: { url: safeUrl }
          }, '*'); // security-ignore: MCP Apps iframe communicates with unknown AI client host
        } catch (e) {}
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
      }

      function render() {
        var items = state.items || [];
        var types = [];
        items.forEach(function (it) {
          if (it.kind && types.indexOf(it.kind) === -1) types.push(it.kind);
        });

        var filtered = state.filter === 'all'
          ? items
          : items.filter(function (it) { return it.kind === state.filter; });

        if (!items.length) {
          root.innerHTML = '<div class="empty">No matching Kids Scroll activities found. Try broadening your search!</div>';
          return;
        }

        var filterHtml = '';
        if (types.length > 1) {
          filterHtml = '<div class="filters">' +
            '<button class="filter-btn ' + (state.filter === 'all' ? 'active' : '') + '" data-filter="all">All (' + items.length + ')</button>' +
            types.map(function (t) {
              var count = items.filter(function (i) { return i.kind === t; }).length;
              return '<button class="filter-btn ' + (state.filter === t ? 'active' : '') + '" data-filter="' + esc(t) + '">' +
                esc(typeLabel(t)) + ' (' + count + ')</button>';
            }).join('') +
            '</div>';
        }

        var cardsHtml = filtered.map(function (item) {
          var fallback = item.emoji || typeEmoji(item.kind);
          var safeImgUrl = safeAllowedUrl(item.iconUrl) || safeAllowedUrl(item.previewUrl);
          var safeItemUrl = safeAllowedUrl(item.url) || 'https://www.offlinekidsgames.com/';
          var iconHtml = safeImgUrl
            ? '<img src="' + esc(safeImgUrl) + '" alt="" data-fallback="' + esc(fallback) + '" />'
            : esc(fallback);

          return '<article class="card">' +
            '<div>' +
              '<div class="card-top">' +
                '<div class="thumb">' + iconHtml + '</div>' +
                '<div>' +
                  '<div class="meta-row">' +
                    '<span class="badge">' + esc(typeLabel(item.kind)) + '</span>' +
                    (item.age ? '<span class="badge">Age ' + esc(item.age) + '</span>' : '') +
                  '</div>' +
                  '<div class="title">' + esc(item.title) + '</div>' +
                  '<div class="cat">' + esc(item.category || '') + '</div>' +
                '</div>' +
              '</div>' +
              '<p class="desc" style="margin-top:8px;">' + esc(item.snippet || item.description) + '</p>' +
            '</div>' +
            '<a class="cta" href="' + esc(safeItemUrl) + '" target="_blank" rel="noopener noreferrer" data-open-url="' + esc(safeItemUrl) + '">Open Activity ↗</a>' +
          '</article>';
        }).join('');

        root.innerHTML =
          '<div class="header">' +
            '<div class="brand">✨ ' + esc(state.title || 'Kids Scroll Picks') + '</div>' +
            '<span class="pill">100% Ad-Free • Offline PWA</span>' +
          '</div>' +
          filterHtml +
          '<div class="carousel">' + cardsHtml + '</div>';

        root.querySelectorAll('[data-filter]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            state.filter = btn.getAttribute('data-filter') || 'all';
            render();
          });
        });

        root.querySelectorAll('img[data-fallback]').forEach(function (img) {
          img.addEventListener('error', function () {
            var parent = img.parentNode;
            if (parent) {
              parent.textContent = img.getAttribute('data-fallback') || '';
            }
          });
        });

        root.querySelectorAll('[data-open-url]').forEach(function (link) {
          link.addEventListener('click', function (ev) {
            ev.preventDefault();
            openUrl(link.getAttribute('data-open-url'));
          });
        });
      }

      function applyToolData(payload) {
        if (!payload) return;
        if (Array.isArray(payload.items)) {
          state.title = payload.title || state.title;
          state.items = payload.items;
          state.filter = 'all';
          render();
        }
      }

      window.addEventListener('message', function (event) {
        if (event.source !== window.parent) return;
        var msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.method === 'ui/notifications/tool-result' && msg.params) {
          applyToolData(msg.params.structuredContent || msg.params);
        }
      });

      // Notify MCP Apps host we are ready
      try {
        window.parent.postMessage({
          jsonrpc: '2.0',
          id: 1,
          method: 'ui/initialize',
          params: {
            appInfo: { name: 'kids-scroll-cards', version: '1.1.0' },
            appCapabilities: {},
            protocolVersion: '2026-01-26'
          }
        }, '*'); // security-ignore: MCP Apps iframe communicates with unknown AI client host
      } catch (e) {}

      if (window.openai && window.openai.toolOutput) {
        applyToolData(window.openai.toolOutput);
      } else {
        render();
      }
    })();
  </script>
</body>
</html>`;
}
