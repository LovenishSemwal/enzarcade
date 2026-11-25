const GENRES = [
  'Action', 'Adventure', 'Arcade', 'Casual', 'Platformer', 'Puzzle',
  'Racing', 'Shooter', 'Simulation', 'Sports', 'Strategy', '3D',
];
const genreSlug = (g) => String(g).toLowerCase();
const RESERVED_SLUGS = new Set(['site', 'new', 'admin', 'api', 'genre', 'g']);

const slugify = (s) =>
  String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '')
    .trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const clean = (v, max) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max);

function parseTags(v) {
  const arr = Array.isArray(v) ? v : String(v || '').split(',');
  return [...new Set(arr.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10).map((t) => t.slice(0, 24));
}

const bool = (v) => v === true || v === 'true' || v === '1' || v === 'on';

// Validates editable text fields from the admin form. Returns { data } or { error }.
function parseGameFields(b, { partial = false } = {}) {
  const data = {};
  const has = (k) => b[k] !== undefined;

  if (!partial || has('title')) {
    data.title = clean(b.title, 80);
    if (!data.title) return { error: 'Title is required.' };
  }
  if (!partial || has('genre')) {
    data.genre = GENRES.find((g) => g.toLowerCase() === String(b.genre || '').toLowerCase());
    if (!data.genre) return { error: 'Pick a genre from the list.' };
  }
  if (!partial || has('shortDescription')) {
    data.shortDescription = clean(b.shortDescription, 160);
    if (!data.shortDescription) return { error: 'Short description is required (it is the search result snippet).' };
  }
  if (!partial || has('description')) data.description = clean(b.description, 5000);
  if (!partial || has('controls')) data.controls = clean(b.controls, 600);
  if (!partial || has('tags')) data.tags = parseTags(b.tags);
  if (!partial || has('orientation')) data.orientation = ['landscape', 'portrait'].includes(b.orientation) ? b.orientation : 'landscape';
  if (!partial || has('status')) data.status = b.status === 'published' ? 'published' : 'draft';
  if (!partial || has('featured')) data.featured = bool(b.featured);
  if (!partial || has('prerollAds')) data.prerollAds = has('prerollAds') ? bool(b.prerollAds) : true;
  if (!partial || has('midrollAds')) data.midrollAds = has('midrollAds') ? bool(b.midrollAds) : true;
  if (!partial || has('seoTitle')) data.seoTitle = clean(b.seoTitle, 70);
  if (!partial || has('seoDescription')) data.seoDescription = clean(b.seoDescription, 170);
  return { data };
}

// What the public site sees. Drafts never reach this.
function publicGame(g) {
  const { id, slug, title, shortDescription, description, controls, genre, tags, orientation, featured,
    cover, video, screenshots, seoTitle, seoDescription, plays, engine, prerollAds, midrollAds, builds, createdAt, updatedAt } = g;
  return {
    id, slug, title, shortDescription, description, controls, genre, genreSlug: genreSlug(genre), tags, orientation,
    featured: !!featured, cover, video: video || '', screenshots: screenshots || [], seoTitle, seoDescription,
    plays: plays || 0, engine, prerollAds: prerollAds !== false, midrollAds: midrollAds !== false,
    builds: (builds || []).map(({ id, label, platform, file, size }) => ({ id, label, platform, file, size })),
    createdAt, updatedAt,
  };
}

module.exports = { GENRES, genreSlug, slugify, parseGameFields, parseTags, publicGame, RESERVED_SLUGS };
