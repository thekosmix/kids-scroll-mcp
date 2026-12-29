# Kids Scroll MCP Server

Public, read-only **Model Context Protocol (MCP)** server (with **MCP Apps** interactive card carousel UI) and filtered REST API for [Kids Scroll](https://www.offlinekidsgames.com) - helping parents, caregivers, and early childhood educators discover safe, 100% ad-free, offline-ready activities for toddlers and preschoolers (ages 1-5).

- **Remote MCP Endpoint (Streamable HTTP):** `https://mcp.offlinekidsgames.com/mcp`
- **Authentication:** None required (public read-only catalogs, zero PII)
- **OpenAPI 3.1 Spec:** `https://www.offlinekidsgames.com/openapi.json`
- **Health Check:** `https://mcp.offlinekidsgames.com/health`

---

## Features & Tools

All 5 tools declare `readOnlyHint: true` and bind to the interactive MCP Apps UI resource (`ui://kids-scroll/activity-cards.html`, `text/html;profile=mcp-app`):

| Tool | Title | Description |
| :--- | :--- | :--- |
| `search_kids_games` | Search Educational Games | Filter 59 ad-free mini-games by age (`1+`-`5+`), developmental skill category, or topic keyword. |
| `search_kids_stories` | Search Read-Aloud Stories | Filter 60 read-aloud routine, habit, bedtime, and animal stories with opening snippets. |
| `search_wonder_facts` | Explore Kids Wonder Facts | Search 76 preschool science wonder topics (3,800+ spoken facts) answering everyday "Why?" questions. |
| `search_parenting_guides` | Search Parenting Guides | Search 63 parenting articles on screen-time safety, travel, bedtime, and speech growth. |
| `recommend_activity_bundle` | Recommend Activity Bundle | Curate a balanced bundle of games, a story, wonder facts, and parenting guides for a child's age and situation. |

### Interactive MCP Apps Carousel
![Kids Scroll Activity Bundle Widget](docs/screenshots/04-activity-bundle-flight.png)

---

## Connect Your AI Client

### Claude / ChatGPT / MCP Clients (Streamable HTTP)
Add a custom remote MCP connector pointing to:
```text
https://mcp.offlinekidsgames.com/mcp
```
*(Authentication: None)*

### JSON Client Configuration (Cursor, VS Code, Windsurf, etc.)
```json
{
  "mcpServers": {
    "kids-scroll": {
      "type": "streamable-http",
      "url": "https://mcp.offlinekidsgames.com/mcp"
    }
  }
}
```

---

## Example Prompts
1. *Find 3 calming, ad-free sensory games on Kids Scroll for a 2-year-old.*
2. *Suggest a gentle read-aloud Kids Scroll story about brushing teeth.*
3. *Why do cats purr and have whiskers? Answer for a toddler using Kids Scroll Wonder Facts.*
4. *Search Kids Scroll parenting guides for ad-free alternatives to YouTube.*
5. *Build an offline Kids Scroll activity bundle for a 3-year-old on an airplane flight.*

---

## Development & Testing

```bash
# Run unit & MCP protocol tests (Node.js >= 20, zero runtime dependencies)
npm test

# Run locally with Cloudflare Wrangler
npm run dev

# Deploy to Cloudflare Workers
npm run deploy

# Validate and publish server.json to Official MCP Registry
npm run publish:registry:dry-run
npm run publish:registry
```

## Featured at
[![Kids Scroll - Toddler Games, Stories & Wonders MCP server](https://mcprush.com/badge/kids-scroll-toddler-games-stories-wonders-mcp/card.svg)](https://mcprush.com/to/kids-scroll-toddler-games-stories-wonders-mcp?ref=badge)

## License
[MIT](LICENSE)
