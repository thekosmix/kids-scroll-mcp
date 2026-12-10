/**
 * Search, filtering, and scoring helpers for Kids Scroll catalogs.
 * Runs completely in-memory in <1ms per request inside Cloudflare Workers.
 */

import { GAMES, STORIES, QUESTIONS, BLOGS, CATALOG_META } from './catalog-data.mjs';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'how',
  'in', 'is', 'it', 'kids', 'my', 'of', 'on', 'or', 'the', 'to', 'toddler',
  'toddlers', 'what', 'when', 'where', 'who', 'why', 'with', 'year', 'old'
]);

const SYNONYMS = {
  brush: ['teeth', 'toothpaste', 'brushing', 'dentist'],
  teeth: ['brush', 'toothpaste', 'pearly'],
  bedtime: ['sleep', 'bed', 'night', 'calm', 'breathing', 'stars', 'moon'],
  sleep: ['bedtime', 'bed', 'calm', 'night'],
  potty: ['toilet', 'underwear', 'diaper', 'tummy'],
  airplane: ['flight', 'travel', 'plane', 'flying', 'offline', 'no-wifi'],
  flight: ['airplane', 'travel', 'plane', 'flying', 'offline'],
  travel: ['airplane', 'car', 'road', 'offline', 'flight'],
  tantrum: ['calm', 'feelings', 'breathing', 'candle', 'emotions', 'mad'],
  calm: ['breathing', 'sensory', 'relax', 'sand', 'bedtime', 'candle'],
  angry: ['feelings', 'candle', 'calm', 'emotions'],
  picky: ['eating', 'vegetables', 'rainbow', 'food', 'soup', 'fruit'],
  eat: ['eating', 'food', 'soup', 'vegetables', 'fruit', 'manners'],
  letters: ['alphabet', 'letter', 'abc', 'phonics', 'literacy'],
  alphabet: ['letters', 'letter', 'abc', 'phonics', 'literacy'],
  abc: ['letters', 'letter', 'alphabet', 'phonics'],
  numbers: ['count', 'counting', 'math', '123'],
  counting: ['numbers', 'count', 'math']
};

export function parseAgeNumber(ageStr) {
  if (!ageStr) return null;
  const match = String(ageStr).match(/(\d+)/);
  return match ? Number.parseInt(match[1], 10) : null;
}

export function tokenizeQuery(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const baseTokens = raw
    .toLowerCase()
    .replace(/[^a-z0-9+\s-]/g, ' ')
    .split(/[\s-]+/)
    .map(t => t.trim())
    .filter(t => t.length >= 2 && !STOP_WORDS.has(t));

  const expanded = new Set(baseTokens);
  for (const token of baseTokens) {
    const syns = SYNONYMS[token];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

function matchesAge(itemAge, requestedAge) {
  const reqNum = parseAgeNumber(requestedAge);
  if (reqNum === null) return { match: true, boost: 0 };
  const itemNum = parseAgeNumber(itemAge);
  if (itemNum === null) return { match: true, boost: 0 };
  if (itemNum === reqNum) return { match: true, boost: 4 };
  if (itemNum < reqNum) return { match: true, boost: 1 };
  return { match: false, boost: -1 };
}

function scoreItem(item, { category, query, age }, fields) {
  const ageEval = matchesAge(item.age, age);
  if (!ageEval.match) return -1;

  if (category) {
    const catNeedle = category.toLowerCase().trim();
    const itemCat = (item.category || '').toLowerCase();
    if (!itemCat.includes(catNeedle)) return -1;
  }

  let score = ageEval.boost + 1;
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    return score;
  }

  const titleText = String(item[fields.title] || '').toLowerCase();
  const idText = String(item.id || '').toLowerCase();
  const catText = String(item.category || '').toLowerCase();
  const tagsText = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
  const bodyText = fields.body
    .map(key => String(item[key] || '').toLowerCase())
    .join(' ');

  const rawPhrase = String(query || '').toLowerCase().trim();
  if (rawPhrase && titleText.includes(rawPhrase)) {
    score += 12;
  }

  let matchedTokens = 0;
  for (const token of tokens) {
    let tokenHit = false;
    if (titleText.includes(token) || idText.includes(token)) {
      score += 6;
      tokenHit = true;
    }
    if (tagsText.includes(token) || catText.includes(token)) {
      score += 3;
      tokenHit = true;
    }
    if (bodyText.includes(token)) {
      score += 2;
      tokenHit = true;
    }
    if (tokenHit) matchedTokens++;
  }

  if (matchedTokens === 0) return -1;
  return score;
}

function filterAndRank(items, params, fields, defaultLimit = 12, maxLimit = 80) {
  const limitRaw = Number.parseInt(params.limit, 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0
    ? Math.min(limitRaw, maxLimit)
    : defaultLimit;

  const scored = [];
  for (const item of items) {
    const s = scoreItem(item, params, fields);
    if (s >= 0) {
      scored.push({ item, s });
    }
  }

  scored.sort((a, b) => b.s - a.s);
  return {
    matchedTotal: scored.length,
    items: scored.slice(0, limit).map(entry => entry.item)
  };
}

export function queryGames(params = {}) {
  const { age, category, query, topic, limit } = params;
  const res = filterAndRank(
    GAMES,
    { age, category, query: query || topic, limit },
    { title: 'name', body: ['description'] },
    params.limit === undefined && !age && !category && !query && !topic ? GAMES.length : 12,
    GAMES.length
  );
  return {
    total: res.items.length,
    matchedTotal: res.matchedTotal,
    catalogTotal: GAMES.length,
    updatedAt: CATALOG_META.updatedAt,
    games: res.items
  };
}

export function queryStories(params = {}) {
  const { age, category, query, topic, limit } = params;
  const search = query || topic;
  const res = filterAndRank(
    STORIES,
    { age, category, query: search, limit },
    { title: 'title', body: ['description', 'snippet'] },
    params.limit === undefined && !age && !category && !search ? STORIES.length : 12,
    STORIES.length
  );
  return {
    total: res.items.length,
    matchedTotal: res.matchedTotal,
    catalogTotal: STORIES.length,
    updatedAt: CATALOG_META.updatedAt,
    stories: res.items
  };
}

export function queryQuestions(params = {}) {
  const { age, category, query, topic, limit } = params;
  const search = query || topic;
  const res = filterAndRank(
    QUESTIONS,
    { age, category, query: search, limit },
    { title: 'topic', body: ['sampleQuestion', 'answerSnippet', 'description'] },
    params.limit === undefined && !age && !category && !search ? QUESTIONS.length : 12,
    QUESTIONS.length
  );
  return {
    total: res.items.length,
    matchedTotal: res.matchedTotal,
    catalogTotal: QUESTIONS.length,
    updatedAt: CATALOG_META.updatedAt,
    questions: res.items
  };
}

export function queryBlogs(params = {}) {
  const { query, topic, limit } = params;
  const search = query || topic;
  const res = filterAndRank(
    BLOGS,
    { query: search, limit },
    { title: 'title', body: ['description', 'snippet'] },
    params.limit === undefined && !search ? BLOGS.length : 10,
    BLOGS.length
  );
  return {
    total: res.items.length,
    matchedTotal: res.matchedTotal,
    catalogTotal: BLOGS.length,
    updatedAt: CATALOG_META.updatedAt,
    blogs: res.items
  };
}

export function searchAll({ query = '', age = '', type = 'all', limit = 5 } = {}) {
  const lim = Math.min(Math.max(Number.parseInt(limit, 10) || 5, 1), 20);
  const want = (t) => type === 'all' || type === t;

  const games = want('games') ? queryGames({ query, age, limit: lim }).games : [];
  const stories = want('stories') ? queryStories({ query, age, limit: lim }).stories : [];
  const questions = want('questions') ? queryQuestions({ query, age, limit: lim }).questions : [];
  const blogs = want('blogs') ? queryBlogs({ query, limit: lim }).blogs : [];

  return {
    query,
    age: age || null,
    totalMatches: games.length + stories.length + questions.length + blogs.length,
    games,
    stories,
    questions,
    blogs
  };
}

export { CATALOG_META };
