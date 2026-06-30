import axios from 'axios';
import { env } from '../config/env';

const PROPERTY_QUERIES = [
  'modern apartment interior',
  'luxury villa',
  'living room',
  'house exterior',
  'penthouse',
  'bedroom interior',
  'kitchen modern',
  'dubai building',
  'townhouse',
  'office space',
];

// Curated Unsplash fallbacks (no API key required) used when Pixabay key is
// absent or rate-limited. Pixabay rules: cache 24h, store URLs (no hotlinking
// of the API response beyond webformatURL), credit where galleries render.
const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80',
  'https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=800&q=80',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=800&q=80',
  'https://images.unsplash.com/photo-1565182999561-18d7dc61c393?w=800&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80',
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80',
  'https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6?w=800&q=80',
  'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=800&q=80',
  'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=800&q=80',
  'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=800&q=80',
  'https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=800&q=80',
  'https://images.unsplash.com/photo-1502005229762-cf1b2da7c5d6?w=800&q=80',
];

const cache = new Map<string, { urls: string[]; ts: number }>();
const TTL = 24 * 60 * 60 * 1000; // 24h, per Pixabay terms

async function fetchByQuery(query: string, perPage = 20): Promise<string[]> {
  if (!env.pixabayApiKey) return FALLBACK_IMAGES;

  const cached = cache.get(query);
  if (cached && Date.now() - cached.ts < TTL) return cached.urls;

  try {
    const { data } = await axios.get('https://pixabay.com/api/', {
      params: {
        key: env.pixabayApiKey,
        q: query,
        image_type: 'photo',
        per_page: perPage,
        safesearch: true,
      },
      timeout: 8000,
    });
    const urls: string[] = (data.hits ?? []).map(
      (h: { webformatURL: string }) => h.webformatURL
    );
    if (urls.length === 0) return FALLBACK_IMAGES;
    cache.set(query, { urls, ts: Date.now() });
    return urls;
  } catch (err) {
    console.warn('Pixabay fetch failed, using fallback images.');
    return FALLBACK_IMAGES;
  }
}

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => 0.5 - Math.random());
}

export async function getRandomPropertyImages(count = 5): Promise<string[]> {
  const q = PROPERTY_QUERIES[Math.floor(Math.random() * PROPERTY_QUERIES.length)];
  const pool = await fetchByQuery(q);
  const picked = shuffle(pool).slice(0, count);
  return picked.length ? picked : shuffle(FALLBACK_IMAGES).slice(0, count);
}
