import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { LK21Scraper } from './scraper.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const scraper = new LK21Scraper();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple in-memory cache to avoid repeated LK21 scraping within 3 minutes
const cache = new Map();
const CACHE_TTL_MS = 3 * 60 * 1000;

function getCached(key) {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
}

// Curl helper for upstream video player proxy (bypasses Cloudflare JA3 checks)
async function fetchWithCurl(url, referer = 'https://tv12.lk21official.cc/') {
  const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const args = [
    '-s',
    url,
    '-H', 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    '-H', `Referer: ${referer}`,
  ];
  const { stdout } = await execFileAsync(curlBin, args, { maxBuffer: 15 * 1024 * 1024 });
  return stdout;
}

// Player Proxy endpoint (bypasses X-Frame-Options and CSP frame-ancestors)
app.get('/api/player-proxy', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) {
    return res.status(400).send('Parameter url wajib disertakan');
  }

  try {
    let html = await fetchWithCurl(targetUrl, 'https://tv12.lk21official.cc/');

    // Check if target is a videonode outer wrapper that embeds playcdn.de
    const innerIframeMatch = html.match(/iframe\s+src=["'](https?:\/\/[^"']+)["']/i);
    let effectiveOrigin = new URL(targetUrl).origin;

    if (innerIframeMatch && innerIframeMatch[1].includes('playcdn.de')) {
      const playcdnUrl = innerIframeMatch[1].replace(/&amp;/g, '&');
      html = await fetchWithCurl(playcdnUrl, 'https://videonode.de/');
      effectiveOrigin = new URL(playcdnUrl).origin;
    }

    // Inject base href so relative assets (js/jwplayer.js, style.css, etc.) load correctly
    if (!html.includes('<base')) {
      html = html.replace('<head>', `<head>\n    <base href="${effectiveOrigin}/">`);
    }

    // Disable frame-busting scripts (e.g. window.self === window.top)
    html = html.replace(/if\s*\(\s*window\.self\s*===\s*window\.top\s*\)\s*\{[^}]*\}/gi, '/* frame-busting disabled */');
    html = html.replace(/if\s*\(\s*window\.self\s*===\s*window\.top\s*\)/gi, 'if (false)');
    html = html.replace(/window\.location\.replace\([^)]*\)/gi, 'console.log("blocked redirect")');
    html = html.replace(/devtoolIsOpening\(\)/gi, '/* devtools check disabled */');

    // Remove anti-embedding headers and send back HTML
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(html);
  } catch (err) {
    console.error('Player proxy error:', err);
    res.status(500).send(`
      <div style="background:#0a0d14;color:#f8fafc;font-family:sans-serif;padding:30px;text-align:center;border-radius:10px;">
        <h3 style="color:#ff3366;">Gagal Memuat Player</h3>
        <p style="color:#94a3b8;margin-top:10px;">Server streaming sedang sibuk atau dibatasi oleh provider: ${err.message}</p>
        <p style="margin-top:15px;"><a href="${targetUrl}" target="_blank" style="color:#00f0ff;text-decoration:underline;">Klik di sini untuk membuka player langsung di tab baru</a></p>
      </div>
    `);
  }
});

// API Routes
app.get('/api/movies/latest', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `latest_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await scraper.getLatest(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error fetching latest movies:', err);
    res.status(500).json({ error: 'Gagal mengambil data film terbaru', message: err.message });
  }
});

app.get('/api/movies/popular', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `popular_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await scraper.getPopular(page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error('Error fetching popular movies:', err);
    res.status(500).json({ error: 'Gagal mengambil film populer', message: err.message });
  }
});

app.get('/api/movies/genre/:genre', async (req, res) => {
  try {
    const { genre } = req.params;
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `genre_${genre}_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await scraper.getByGenre(genre, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error fetching genre ${req.params.genre}:`, err);
    res.status(500).json({ error: `Gagal mengambil film genre ${req.params.genre}`, message: err.message });
  }
});

app.get('/api/movies/year/:year', async (req, res) => {
  try {
    const { year } = req.params;
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `year_${year}_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await scraper.getByYear(year, page);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error fetching year ${req.params.year}:`, err);
    res.status(500).json({ error: `Gagal mengambil film tahun ${req.params.year}`, message: err.message });
  }
});

app.get('/api/movies/search', async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.status(400).json({ error: 'Parameter query q wajib diisi' });
    }
    const page = parseInt(req.query.page, 10) || 1;
    const cacheKey = `search_${query.toLowerCase()}_${page}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await scraper.search(query, page);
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
    const cacheKey = `detail_${slug}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const data = await scraper.getDetails(slug);
    setCache(cacheKey, data);
    res.json(data);
  } catch (err) {
    console.error(`Error fetching movie detail ${req.params.slug}:`, err);
    res.status(500).json({ error: 'Gagal mengambil detail film', message: err.message });
  }
});

// Fallback index.html for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 LK21 Stream Server berjalan di http://localhost:${PORT}`);
  });
}

export default app;
