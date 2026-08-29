import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { LK21Scraper } from './scraper.js';
import { SamehadakuScraper } from './animeScraper.js';
import { NontonDramaScraper } from './seriesScraper.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || '80', 10);
const movieScraper = new LK21Scraper();
const animeScraper = new SamehadakuScraper();
const seriesScraper = new NontonDramaScraper();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory cache (15 minutes TTL)
const cache = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

function getCached(key) {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
  if (cache.size > 300) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

// Curl helper for upstream video player proxy (bypasses Cloudflare JA3 checks)
async function fetchWithCurl(url, referer = 'https://tv12.lk21official.cc/') {
  const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const args = [
    '-s',
    '-L',
    '--max-time', '10',
    url,
    '-H', 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    '-H', `Referer: ${referer}`,
  ];
  const { stdout } = await execFileAsync(curlBin, args, { maxBuffer: 15 * 1024 * 1024 });
  return stdout;
}

// ==========================================
// 1. MOVIE ENDPOINTS (LK21)
// ==========================================
app.get('/api/movies/latest', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `movies_latest_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await movieScraper.getLatest(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error fetching latest movies:', err);
    res.status(500).json({ error: 'Gagal mengambil film terbaru', message: err.message });
  }
});

app.get('/api/movies/popular', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `movies_popular_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await movieScraper.getPopular(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error fetching popular movies:', err);
    res.status(500).json({ error: 'Gagal mengambil film populer', message: err.message });
  }
});

app.get('/api/movies/top-rated', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `movies_top_rated_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await movieScraper.getPopular(page + 1);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error fetching top rated movies:', err);
    res.status(500).json({ error: 'Gagal mengambil film rating tertinggi', message: err.message });
  }
});

app.get('/api/movies/genre/:genre', async (req, res) => {
  try {
    const { genre } = req.params;
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `movies_genre_${genre.toLowerCase()}_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    if (genre.toLowerCase() === 'anime') {
      const data = await animeScraper.getAnimeList(page, 'popular');
      setCache(cacheKey, data);
      return res.json(data);
    }

    const data = await movieScraper.getByGenre(genre, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error fetching genre ${req.params.genre}:`, err);
    res.status(500).json({ error: 'Gagal mengambil film berdasarkan kategori', message: err.message });
  }
});

app.get('/api/movies/stream/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const cacheKey = `movie_stream_${slug}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = typeof movieScraper.getStreamUrl === 'function'
      ? await movieScraper.getStreamUrl(slug)
      : await movieScraper.getDetails(slug);

    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error fetching movie stream for ${req.params.slug}:`, err);
    res.status(500).json({ error: 'Gagal mengambil stream film', message: err.message });
  }
});

app.get('/api/movies/search', async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.status(400).json({ error: 'Parameter query q wajib diisi' });
    }
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `movie_search_${query.toLowerCase()}_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await movieScraper.search(query, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error searching movies:', err);
    res.status(500).json({ error: 'Gagal mencari film', message: err.message });
  }
});

app.get('/api/movies/detail/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const cacheKey = `movie_detail_${slug}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await movieScraper.getDetails(slug);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error fetching movie detail ${req.params.slug}:`, err);
    res.status(500).json({ error: 'Gagal mengambil detail film', message: err.message });
  }
});

// Player Proxy endpoint for LK21 / videonode
app.get('/api/player-proxy', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) {
    return res.status(400).send('Parameter url wajib disertakan');
  }

  try {
    let html = await fetchWithCurl(targetUrl, 'https://tv12.lk21official.cc/');

    const innerIframeMatch = html.match(/iframe\s+src=["'](https?:\/\/[^"']+)["']/i);
    let effectiveOrigin = new URL(targetUrl).origin;

    if (innerIframeMatch && innerIframeMatch[1].includes('playcdn.de')) {
      const playcdnUrl = innerIframeMatch[1].replace(/&amp;/g, '&');
      html = await fetchWithCurl(playcdnUrl, 'https://videonode.de/');
      effectiveOrigin = new URL(playcdnUrl).origin;
    }

    html = html.replace(/if\s*\(\s*window\.top\s*!==\s*window\.self\s*\)[^}]*}/gi, '');
    html = html.replace(/if\s*\(\s*top\.location\s*!==\s*self\.location\s*\)[^}]*}/gi, '');

    const baseTag = `<base href="${effectiveOrigin}/">`;
    html = html.replace(/<head[^>]*>/i, `$&${baseTag}`);

    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.send(html);
  } catch (err) {
    console.error('Player Proxy Error:', err.message);
    res.status(500).send(`Gagal memuat video player: ${err.message}`);
  }
});

// ==========================================
// 2. ANIME ENDPOINTS (Samehadaku)
// ==========================================
app.get('/api/anime/latest', async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const cacheKey = `anime_latest_${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await animeScraper.getLatestEpisodes(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/anime/latest:', err.message);
    res.status(500).json({ error: 'Gagal mengambil anime terbaru', message: err.message });
  }
});

app.get('/api/anime/popular', async (req, res) => {
  const cacheKey = 'anime_popular_all';
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const results = await animeScraper.getTopAnime();
    const data = { results };
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/anime/popular:', err.message);
    res.status(500).json({ error: 'Gagal mengambil anime populer', message: err.message });
  }
});

app.get('/api/anime/series', async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const order = req.query.order || 'popular';
  const cacheKey = `anime_series_${order}_p${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await animeScraper.getAnimeList(page, order);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/anime/series:', err.message);
    res.status(500).json({ error: 'Gagal mengambil katalog series anime', message: err.message });
  }
});

app.get('/api/anime/detail/:slug', async (req, res) => {
  const slug = req.params.slug;
  const cacheKey = `anime_detail_${slug}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await animeScraper.getAnimeDetail(slug);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error in /api/anime/detail/${slug}:`, err.message);
    res.status(500).json({ error: 'Gagal mengambil detail anime', message: err.message });
  }
});

app.get('/api/anime/episode/:slug', async (req, res) => {
  const slug = req.params.slug;
  const cacheKey = `anime_episode_${slug}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await animeScraper.getEpisodeStream(slug);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error in /api/anime/episode/${slug}:`, err.message);
    res.status(500).json({ error: 'Gagal mengambil streaming episode', message: err.message });
  }
});

app.get('/api/anime/search', async (req, res) => {
  const query = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  if (!query.trim()) {
    return res.json({ query: '', page: 1, count: 0, results: [] });
  }

  const cacheKey = `anime_search_${query.toLowerCase()}_p${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await animeScraper.search(query, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/anime/search:', err.message);
    res.status(500).json({ error: 'Gagal mencari anime', message: err.message });
  }
});

// ==========================================
// 3. TV SERIES & DRAMA ENDPOINTS (NontonDrama)
// ==========================================
app.get('/api/series/latest', async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const cacheKey = `series_latest_${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getLatest(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/series/latest:', err.message);
    res.status(500).json({ error: 'Gagal mengambil series terbaru', message: err.message });
  }
});

app.get('/api/series/popular', async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const cacheKey = `series_popular_${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getPopular(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/series/popular:', err.message);
    res.status(500).json({ error: 'Gagal mengambil drama/series populer', message: err.message });
  }
});

app.get('/api/series/asian', async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const cacheKey = `series_asian_${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getAsianDrama(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/series/asian:', err.message);
    res.status(500).json({ error: 'Gagal mengambil drama asia/korea', message: err.message });
  }
});

app.get('/api/series/west', async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const cacheKey = `series_west_${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getWesternSeries(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/series/west:', err.message);
    res.status(500).json({ error: 'Gagal mengambil serial barat', message: err.message });
  }
});

app.get('/api/series/genre/:genre', async (req, res) => {
  const { genre } = req.params;
  const page = parseInt(req.query.page || '1', 10);
  const cacheKey = `series_genre_${genre.toLowerCase()}_p${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getByGenre(genre, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error in /api/series/genre/${genre}:`, err.message);
    res.status(500).json({ error: 'Gagal mengambil series berdasarkan genre', message: err.message });
  }
});

app.get('/api/series/detail/:slug', async (req, res) => {
  const slug = req.params.slug;
  const cacheKey = `series_detail_${slug}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getDetails(slug);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error in /api/series/detail/${slug}:`, err.message);
    res.status(500).json({ error: 'Gagal mengambil detail series', message: err.message });
  }
});

app.get('/api/series/episode/:slug', async (req, res) => {
  const slug = req.params.slug;
  const cacheKey = `series_episode_${slug}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.getEpisodeStream(slug);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error in /api/series/episode/${slug}:`, err.message);
    res.status(500).json({ error: 'Gagal mengambil streaming episode series', message: err.message });
  }
});

app.get('/api/series/search', async (req, res) => {
  const query = req.query.q || '';
  const page = parseInt(req.query.page || '1', 10);
  if (!query.trim()) {
    return res.json({ query: '', page: 1, count: 0, results: [] });
  }

  const cacheKey = `series_search_${query.toLowerCase()}_p${page}`;
  const cached = getCached(cacheKey);
  if (cached) return res.json(cached);

  try {
    const data = await seriesScraper.search(query, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/series/search:', err.message);
    res.status(500).json({ error: 'Gagal mencari series', message: err.message });
  }
});

// Fallback index.html for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start listening on port 80 (Dual stack IPv4 & IPv6 for instant 0ms localhost response)
if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
  const serverInstance = app.listen(PORT, () => {
    const url = PORT === 80 ? 'http://localhost' : `http://localhost:${PORT}`;
    console.log(`🚀 SOBATFILM & ANIME Server berjalan di ${url} (Port ${PORT})`);
  });

  serverInstance.on('error', (err) => {
    if (err.code === 'EACCES' || err.code === 'EADDRINUSE') {
      console.error(`⚠️ Port ${PORT} sedang dipakai oleh program lain (misal Nginx / IIS / Skype) atau butuh hak akses Administrator.`);
    } else {
      console.error('Server error:', err);
    }
  });
}

export default app;
