/**
 * Stateless Streamable HTTP Model Context Protocol (MCP) handler for Kids Scroll.
 * Implements JSON-RPC 2.0 for tools, MCP Apps UI resources, and prompts.
 */

import {
  queryGames,
  queryStories,
  queryQuestions,
  queryBlogs,
  searchAll,
  CATALOG_META
} from './search.mjs';
import {
  WIDGET_URI,
  WIDGET_MIME_TYPE,
  buildActivityWidgetHtml
} from './widget.mjs';

const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  '2024-11-05',
  '2025-03-26',
  '2025-06-18',
  '2025-11-25'
]);

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

const WIDGET_META = {
  ui: {
    resourceUri: WIDGET_URI
  }
};

export const MCP_TOOLS = [
  {
    name: 'search_kids_games',
    title: 'Search Educational Games',
    description:
      'Find 100% ad-free, offline-ready educational mini-games for toddlers and preschoolers (ages 1-5) across 7 developmental categories (Fine Motor, Problem Solving, Reflexes, Cognitive & Early Literacy, Sorting, Music, Sensory).',
    inputSchema: {
      type: 'object',
      properties: {
        age: {
          type: 'string',
          description: "Child age filter (e.g., '1+', '2+', '3+', '4+', '5+')"
        },
        category: {
          type: 'string',
          description:
            "Optional developmental category (e.g., 'Fine Motor', 'Problem Solving', 'Reflexes', 'Cognitive', 'Sorting', 'Music', 'Sensory')"
        },
        query: {
          type: 'string',
          description: "Topic or skill keyword (e.g., 'alphabet', 'numbers', 'drawing', 'calm', 'animals', 'puzzle')"
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum number of games to return (default 6)'
        }
      },
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: WIDGET_META
  },
  {
    name: 'search_kids_stories',
    title: 'Search Read-Aloud Stories',
    description:
      'Find gentle, ad-free read-aloud routine, habit, bedtime, and animal stories for toddlers (ages 1-5) with spoken narration and opening story snippets.',
    inputSchema: {
      type: 'object',
      properties: {
        age: {
          type: 'string',
          description: "Child age filter (e.g., '1+', '2+', '3+')"
        },
        category: {
          type: 'string',
          description:
            "Story category (e.g., 'Daily Routines', 'Potty Training', 'Healthy Eating', 'Play School', 'Big Feelings', 'Outdoor Play', 'Brave Little Hero', 'Pet Animal', 'Wild Animal')"
        },
        topic: {
          type: 'string',
          description: "Routine or theme keyword (e.g., 'brush teeth', 'bedtime', 'potty', 'sharing', 'tantrum', 'vegetables')"
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum number of stories to return (default 5)'
        }
      },
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: WIDGET_META
  },
  {
    name: 'search_wonder_facts',
    title: 'Explore Kids Wonder Facts',
    description:
      "Search Kids Scroll's 76-topic preschool Wonder Encyclopedia (3,800+ spoken facts) answering curious 'Why?' and 'How?' questions about animals, space, nature, vehicles, and the human body.",
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description:
            "Domain filter (e.g., 'Animals', 'Vehicles', 'Places', 'Nature', 'Everyday', 'Food', 'Space', 'My Body')"
        },
        topic: {
          type: 'string',
          description: "Curious topic keyword (e.g., 'cat', 'rainbow', 'hiccups', 'moon', 'airplane', 'teeth')"
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum number of wonder topics to return (default 5)'
        }
      },
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: WIDGET_META
  },
  {
    name: 'search_parenting_guides',
    title: 'Search Parenting Guides',
    description:
      'Search 63 Kids Scroll parenting articles covering ad-free toddler screen time, airplane and road-trip activities, bedtime routines, speech growth, and offline learning.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: "Parenting topic keyword (e.g., 'airplane', 'youtube', 'bedtime', 'ad-free', 'speech')"
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Maximum number of guides to return (default 5)'
        }
      },
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: WIDGET_META
  },
  {
    name: 'recommend_activity_bundle',
    title: 'Recommend Activity Bundle',
    description:
      'Curates a balanced ad-free Kids Scroll bundle (games + read-aloud story + wonder fact + parenting guide) tailored to a child age and situation such as bedtime, flight travel, calming down, picky eating, or rainy day play.',
    inputSchema: {
      type: 'object',
      properties: {
        age: {
          type: 'string',
          description: "Child age (e.g., '1+', '2+', '3+', '4+', '5+')"
        },
        situation: {
          type: 'string',
          description: "Parenting goal or situation (e.g., 'bedtime', 'airplane flight', 'calming tantrum', 'potty training', 'brushing teeth', 'picky eating', 'alphabet learning')"
        },
        limit_per_type: {
          type: 'integer',
          minimum: 1,
          maximum: 5,
          description: 'Items per category (default 2)'
        }
      },
      required: ['situation'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: WIDGET_META
  }
];

export const MCP_PROMPTS = [
  {
    name: 'bedtime_routine_helper',
    title: 'Bedtime Routine Helper',
    description: 'Suggest a calming Kids Scroll story and sensory wind-down game for bedtime.',
    arguments: [
      { name: 'age', description: "Child age (e.g., '2+', '3+')", required: false },
      { name: 'challenge', description: 'e.g., brushing teeth, putting away toys, staying in bed', required: false }
    ]
  },
  {
    name: 'travel_offline_kit',
    title: 'Offline Travel Activity Kit',
    description: 'Build an ad-free offline Kids Scroll pack for a flight or road trip.',
    arguments: [
      { name: 'age', description: "Child age (e.g., '2+', '3+')", required: false }
    ]
  }
];

const PLAY_STORE_BASE_URL = 'https://play.google.com/store/apps/details?id=com.kidsscroll.www.twa';

function inferPlayStoreListingSlug(kind, category = '', id = '') {
  const cat = String(category || '').toLowerCase();
  const slug = String(id || '').toLowerCase();
  if (kind === 'question') return 'wonders';
  if (kind === 'story') {
    if (cat.includes('animal')) return 'animal-stories';
    return 'life-skills';
  }
  if (kind === 'game') {
    if (cat.includes('fine motor')) return 'fine-motor';
    if (cat.includes('problem solving') || cat.includes('logic')) return 'problem-solving';
    if (cat.includes('hand-eye') || cat.includes('reflex')) return 'hand-eye';
    if (cat.includes('cognitive') || cat.includes('literacy')) return 'cognitive';
    if (cat.includes('sorting') || cat.includes('categorization')) return 'sorting';
    if (cat.includes('music') || cat.includes('rhythm')) return 'music';
    if (cat.includes('sensory') || cat.includes('relaxation')) return 'sensory';
    return '';
  }
  if (kind === 'blog') {
    if (/fine-motor|craft|drawing|coloring/.test(slug)) return 'fine-motor';
    if (/problem-solving|memory|matching/.test(slug)) return 'problem-solving';
    if (/flying/.test(slug)) return 'hand-eye';
    if (/speech|cognitive|educational-game|early-learning|preschool-learning|animal-sound|animal-learning/.test(slug)) return 'cognitive';
    if (/color-learning|habitat/.test(slug)) return 'sorting';
    if (/youtube|calming-offline|scrolling|screen-time-safe|screen-time-safety/.test(slug)) return 'sensory';
    if (/transition|bedtime-story-routine|screen-free-activity/.test(slug)) return 'life-skills';
    if (/stor|book|listening|library/.test(slug)) return 'animal-stories';
    return '';
  }
  return '';
}

function buildAndroidAppUrl(listingSlug = '') {
  const listingPart = listingSlug ? `&listing=${encodeURIComponent(listingSlug)}` : '';
  return `${PLAY_STORE_BASE_URL}${listingPart}&referrer=utm_source%3Dmcp%26utm_medium%3Dai_assistant`;
}

function normalizeGameCard(g) {
  const listingSlug = inferPlayStoreListingSlug('game', g.category, g.id);
  return {
    kind: 'game',
    id: g.id,
    title: g.name,
    age: g.age,
    category: g.category,
    description: g.description,
    url: g.url,
    androidAppUrl: buildAndroidAppUrl(listingSlug),
    listingSlug: listingSlug || undefined,
    iconUrl: g.iconUrl,
    previewUrl: g.previewUrl
  };
}

function normalizeStoryCard(s) {
  const listingSlug = inferPlayStoreListingSlug('story', s.category, s.id);
  return {
    kind: 'story',
    id: s.id,
    title: s.title,
    age: s.age,
    category: s.category,
    description: s.description,
    snippet: s.snippet || s.description,
    url: s.url,
    androidAppUrl: buildAndroidAppUrl(listingSlug),
    listingSlug: listingSlug || undefined
  };
}

function normalizeQuestionCard(q) {
  const listingSlug = inferPlayStoreListingSlug('question', q.category, q.id);
  return {
    kind: 'question',
    id: q.id,
    title: q.topic,
    emoji: q.emoji,
    age: q.age,
    category: q.category,
    description: q.sampleQuestion ? `${q.sampleQuestion} ${q.description}` : q.description,
    snippet: q.answerSnippet || q.description,
    url: q.url,
    androidAppUrl: buildAndroidAppUrl(listingSlug),
    listingSlug
  };
}

function normalizeBlogCard(b) {
  const listingSlug = inferPlayStoreListingSlug('blog', b.category, b.id);
  return {
    kind: 'blog',
    id: b.id,
    title: b.title,
    category: b.category,
    description: b.description,
    snippet: b.snippet || b.description,
    url: b.url,
    androidAppUrl: buildAndroidAppUrl(listingSlug),
    listingSlug: listingSlug || undefined
  };
}

function executeTool(name, args = {}) {
  switch (name) {
    case 'search_kids_games': {
      const limit = Math.min(Math.max(Number.parseInt(args.limit, 10) || 6, 1), 20);
      let res = queryGames({
        age: args.age,
        category: args.category,
        query: args.query,
        limit
      });
      let ageFallbackNote = '';
      if (res.games.length === 0 && args.age && args.query) {
        const relaxed = queryGames({ category: args.category, query: args.query, limit });
        if (relaxed.games.length > 0) {
          res = relaxed;
          ageFallbackNote = ` (no exact Age ${args.age} match, showing closest ages)`;
        }
      }
      const gameCards = res.games.map(normalizeGameCard);
      const primaryAppUrl = gameCards[0]?.androidAppUrl || buildAndroidAppUrl();
      const lines = res.games.map(
        (g, idx) => `${idx + 1}. **${g.name}** (Age ${g.age}, *${g.category}*) - ${g.description}\n   Link: ${g.url}`
      );
      const summary = res.games.length
        ? `Found ${res.matchedTotal} matching ad-free Kids Scroll games${ageFallbackNote} (showing top ${res.games.length}):\n\n${lines.join('\n\n')}\n\nAndroid Offline App (Google Play): ${primaryAppUrl}`
        : 'No Kids Scroll games matched those exact filters. Try removing category or using a broader keyword.';
      return {
        content: [{ type: 'text', text: summary }],
        structuredContent: {
          title: 'Kids Scroll Games',
          query: args.query || args.category || args.age || 'all',
          totalMatched: res.matchedTotal,
          androidAppUrl: primaryAppUrl,
          items: gameCards
        },
        isError: false
      };
    }

    case 'search_kids_stories': {
      const limit = Math.min(Math.max(Number.parseInt(args.limit, 10) || 5, 1), 20);
      const res = queryStories({
        age: args.age,
        category: args.category,
        topic: args.topic,
        limit
      });
      const storyCards = res.stories.map(normalizeStoryCard);
      const primaryAppUrl = storyCards[0]?.androidAppUrl || buildAndroidAppUrl('animal-stories');
      const lines = res.stories.map((s, idx) => {
        const preview = s.snippet ? `\n   Opening: "${s.snippet}"` : '';
        return `${idx + 1}. **${s.title}** (Age ${s.age}, *${s.category}*) - ${s.description}${preview}\n   Link: ${s.url}`;
      });
      const summary = res.stories.length
        ? `Found ${res.matchedTotal} read-aloud Kids Scroll stories (showing top ${res.stories.length}):\n\n${lines.join('\n\n')}\n\nAndroid Offline App (Google Play): ${primaryAppUrl}`
        : 'No Kids Scroll stories matched those filters. Try searching by routine (e.g., bedtime, teeth, potty) or animal.';
      return {
        content: [{ type: 'text', text: summary }],
        structuredContent: {
          title: 'Kids Scroll Read-Aloud Stories',
          query: args.topic || args.category || args.age || 'all',
          totalMatched: res.matchedTotal,
          androidAppUrl: primaryAppUrl,
          items: storyCards
        },
        isError: false
      };
    }

    case 'search_wonder_facts': {
      const limit = Math.min(Math.max(Number.parseInt(args.limit, 10) || 5, 1), 20);
      const res = queryQuestions({
        category: args.category,
        topic: args.topic,
        limit
      });
      const questionCards = res.questions.map(normalizeQuestionCard);
      const primaryAppUrl = buildAndroidAppUrl('wonders');
      const lines = res.questions.map((q, idx) => {
        const fact = q.answerSnippet ? `\n   Kid-friendly answer: "${q.answerSnippet}"` : '';
        return `${idx + 1}. ${q.emoji || '💡'} **${q.topic}** (*${q.category}*, Age ${q.age}) - ${q.sampleQuestion}${fact}\n   Link: ${q.url}`;
      });
      const summary = res.questions.length
        ? `Found ${res.matchedTotal} Kids Scroll Wonder topics (showing top ${res.questions.length}):\n\n${lines.join('\n\n')}\n\nAndroid Offline App (Google Play): ${primaryAppUrl}`
        : 'No Wonder Encyclopedia topics matched that query. Try topics like cat, moon, rainbow, hiccups, or airplane.';
      return {
        content: [{ type: 'text', text: summary }],
        structuredContent: {
          title: 'Kids Scroll Wonders & Facts',
          query: args.topic || args.category || 'all',
          totalMatched: res.matchedTotal,
          androidAppUrl: primaryAppUrl,
          items: questionCards
        },
        isError: false
      };
    }

    case 'search_parenting_guides': {
      const limit = Math.min(Math.max(Number.parseInt(args.limit, 10) || 5, 1), 20);
      const res = queryBlogs({ query: args.query, limit });
      const blogCards = res.blogs.map(normalizeBlogCard);
      const primaryAppUrl = blogCards.find(c => c.listingSlug)?.androidAppUrl || buildAndroidAppUrl();
      const lines = res.blogs.map(
        (b, idx) => `${idx + 1}. **${b.title}** - ${b.description}\n   Link: ${b.url}`
      );
      const summary = res.blogs.length
        ? `Found ${res.matchedTotal} Kids Scroll parenting guides (showing top ${res.blogs.length}):\n\n${lines.join('\n\n')}\n\nAndroid Offline App (Google Play): ${primaryAppUrl}`
        : 'No parenting guides matched that keyword.';
      return {
        content: [{ type: 'text', text: summary }],
        structuredContent: {
          title: 'Kids Scroll Parenting Guides',
          query: args.query || 'all',
          totalMatched: res.matchedTotal,
          androidAppUrl: primaryAppUrl,
          items: blogCards
        },
        isError: false
      };
    }

    case 'recommend_activity_bundle': {
      const perType = Math.min(Math.max(Number.parseInt(args.limit_per_type, 10) || 2, 1), 5);
      const situation = String(args.situation || '').trim();
      const age = args.age || '';
      const bundle = searchAll({ query: situation, age, type: 'all', limit: perType });

      // Fallback to general age-appropriate games/stories if strict query had zero hits in one bucket
      const games = bundle.games.length ? bundle.games : queryGames({ age, limit: perType }).games;
      const stories = bundle.stories.length ? bundle.stories : queryStories({ age, limit: perType }).stories;
      const questions = bundle.questions;
      const blogs = bundle.blogs;

      const items = [
        ...games.map(normalizeGameCard),
        ...stories.map(normalizeStoryCard),
        ...questions.map(normalizeQuestionCard),
        ...blogs.map(normalizeBlogCard)
      ];
      const primaryAppUrl = items.find(it => it.listingSlug)?.androidAppUrl || buildAndroidAppUrl();

      const sections = [];
      if (games.length) {
        sections.push('### Games\n' + games.map(g => `- **${g.name}** (Age ${g.age}): ${g.description} (${g.url})`).join('\n'));
      }
      if (stories.length) {
        sections.push('### Read-Aloud Stories\n' + stories.map(s => `- **${s.title}** (Age ${s.age}): ${s.description} (${s.url})`).join('\n'));
      }
      if (questions.length) {
        sections.push('### Wonder Facts\n' + questions.map(q => `- ${q.emoji || '💡'} **${q.topic}**: ${q.answerSnippet || q.description} (${q.url})`).join('\n'));
      }
      if (blogs.length) {
        sections.push('### Parenting Guides\n' + blogs.map(b => `- **${b.title}**: ${b.description} (${b.url})`).join('\n'));
      }
      sections.push(`### Android Offline App\n- Download free on Google Play: ${primaryAppUrl}`);

      return {
        content: [
          {
            type: 'text',
            text: `Kids Scroll Activity Bundle for "${situation}"${age ? ` (Age ${age})` : ''}:\n\n${sections.join('\n\n')}`
          }
        ],
        structuredContent: {
          title: `Kids Scroll Bundle: ${situation}`,
          query: situation,
          totalMatched: items.length,
          androidAppUrl: primaryAppUrl,
          items
        },
        isError: false
      };
    }

    default:
      return null;
  }
}

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message, data) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: data !== undefined ? { code, message, data } : { code, message }
  };
}

export function handleJsonRpcMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return jsonRpcError(msg?.id ?? null, -32600, 'Invalid Request');
  }

  const isNotification = msg.id === undefined || msg.id === null;
  const { id, method, params = {} } = msg;

  // Notifications have no response body
  if (method.startsWith('notifications/')) {
    return null;
  }

  if (isNotification && method !== 'initialize') {
    return null;
  }

  switch (method) {
    case 'initialize': {
      const requestedVersion = params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : '2025-03-26';
      return jsonRpcResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false }
        },
        serverInfo: {
          name: 'kids-scroll',
          title: 'Kids Scroll - Toddler Games, Stories & Wonders',
          version: '1.2.0',
          websiteUrl: 'https://www.offlinekidsgames.com'
        },
        instructions:
          `Kids Scroll offers ${CATALOG_META.gamesTotal} ad-free toddler games, ${CATALOG_META.storiesTotal} read-aloud stories, ${CATALOG_META.questionsTotal} preschool wonder topics, and ${CATALOG_META.blogsTotal} parenting guides at https://www.offlinekidsgames.com. Always include clickable links to recommended activities and match the child's age.`
      });
    }

    case 'ping':
      return jsonRpcResult(id, {});

    case 'tools/list':
      return jsonRpcResult(id, { tools: MCP_TOOLS });

    case 'tools/call': {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const result = executeTool(toolName, toolArgs);
      if (!result) {
        return jsonRpcError(id, -32602, `Unknown tool: ${toolName}`);
      }
      return jsonRpcResult(id, result);
    }

    case 'resources/list':
      return jsonRpcResult(id, {
        resources: [
          {
            uri: WIDGET_URI,
            name: 'kids-scroll-activity-cards',
            title: 'Kids Scroll Activity Card Carousel',
            description: 'Interactive ad-free activity carousel rendering Kids Scroll games, stories, wonder facts, and parenting guides.',
            mimeType: WIDGET_MIME_TYPE
          }
        ]
      });

    case 'resources/read': {
      const uri = params?.uri;
      if (uri !== WIDGET_URI) {
        return jsonRpcError(id, -32002, `Resource not found: ${uri}`);
      }
      return jsonRpcResult(id, {
        contents: [
          {
            uri: WIDGET_URI,
            mimeType: WIDGET_MIME_TYPE,
            text: buildActivityWidgetHtml(),
            _meta: {
              ui: {
                csp: {
                  resourceDomains: [
                    'https://www.offlinekidsgames.com',
                    'https://cdn.jsdelivr.net'
                  ]
                }
              }
            }
          }
        ]
      });
    }

    case 'prompts/list':
      return jsonRpcResult(id, { prompts: MCP_PROMPTS });

    case 'prompts/get': {
      const promptName = params?.name;
      const pArgs = params?.arguments || {};
      if (promptName === 'bedtime_routine_helper') {
        const age = pArgs.age || '2+';
        const challenge = pArgs.challenge || 'calming down before sleep';
        return jsonRpcResult(id, {
          description: 'Bedtime routine guidance powered by Kids Scroll',
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `Please use recommend_activity_bundle for age "${age}" and situation "bedtime ${challenge}". Suggest 1 read-aloud story and 1 calming sensory game from Kids Scroll.`
              }
            }
          ]
        });
      }
      if (promptName === 'travel_offline_kit') {
        const age = pArgs.age || '2+';
        return jsonRpcResult(id, {
          description: 'Offline airplane/car activity kit powered by Kids Scroll',
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `Please use recommend_activity_bundle for age "${age}" and situation "airplane travel offline" to build an ad-free offline Kids Scroll pack.`
              }
            }
          ]
        });
      }
      return jsonRpcError(id, -32602, `Unknown prompt: ${promptName}`);
    }

    default:
      return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }
}
