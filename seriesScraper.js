import * as cheerio from 'cheerio';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

export class NontonDramaScraper {
  constructor(baseUrl = 'https://tv8.nontondrama.my') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async _fetchHtml(url) {
    const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
    const args = [
      '-s',
      '-L',
      '-k',
      '--max-time', '10',
      url,
      '-H', `User-Agent: ${DEFAULT_HEADERS['User-Agent']}`,
      '-H', `Accept: ${DEFAULT_HEADERS['Accept']}`,
      '-H', `Referer: ${this.baseUrl}/`,
    ];

    try {
      const { stdout } = await execFileAsync(curlBin, args, { maxBuffer: 10 * 1024 * 1024 });
      if (stdout && stdout.length > 500) {
        return stdout;
      }
    } catch (err) {
      console.warn(`Curl fetch warning for ${url}:`, err.message);
    }

    // Fallback standard fetch
    const res = await fetch(url, {
      headers: {
        ...DEFAULT_HEADERS,
        'Referer': `${this.baseUrl}/`,
      },
    });
    if (!res.ok) {
      throw new Error(`Fetch failed ${url}: Status ${res.status}`);
    }
    return await res.text();
  }

  _parseArticle(el, $) {
    const art = $(el);
    const a = art.find('a[itemprop="url"]').first().length > 0
      ? art.find('a[itemprop="url"]').first()
      : art.find('a').first();

    const href = a.attr('href') || '';
    const cleanSlug = href.replace(/^\/+|\/+$/g, '');

    let title = art.find('.poster-title').text().trim();
    if (!title) {
      const attrTitle = a.attr('title') || '';
      title = attrTitle.replace(/^Nonton\s*(series|film)?/i, '').replace(/streaming\s*gratis.*/i, '').trim();
    }
    if (!title) {
      title = art.find('h3, h2, h1').first().text().trim();
    }

    const img = art.find('img').first();
    const poster = img.attr('src') || img.attr('data-src') || '';
    const rating = art.find('.rating').first().text().trim() || '8.0';
    const episode = art.find('.episode, .label').first().text().trim() || '';
    const genres = art.find('meta[itemprop="genre"]').attr('content') || '';
    const year = art.find('.year').first().text().trim() || '';

    return {
      title: title || cleanSlug,
      slug: cleanSlug,
      url: href.startsWith('http') ? href : `${this.baseUrl}/${cleanSlug}`,
      poster,
      rating,
      episode,
      genres,
      year,
      type: 'series',
    };
  }

  // 1. Get Latest Uploaded Series (Episodes & Ongoing Releases)
  async getLatest(page = 1) {
    const url = page > 1 ? `${this.baseUrl}/latest/page/${page}/` : `${this.baseUrl}/latest`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('article').each((_, el) => {
      const item = this._parseArticle(el, $);
      if (item.slug && !results.some(r => r.slug === item.slug)) {
        results.push(item);
      }
    });

    const hasNext = $('.pagination .next, .pagination a:contains("Next")').length > 0;
    return {
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 2. Get Most Popular TV Series & Drama
  async getPopular(page = 1) {
    const url = page > 1 ? `${this.baseUrl}/populer/page/${page}/` : `${this.baseUrl}/populer`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('article').each((_, el) => {
      const item = this._parseArticle(el, $);
      if (item.slug && !results.some(r => r.slug === item.slug)) {
        results.push(item);
      }
    });

    const hasNext = $('.pagination .next').length > 0;
    return {
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 3. Get Asian Drama (Drakor, Dracin, Dorama)
  async getAsianDrama(page = 1) {
    const url = page > 1 ? `${this.baseUrl}/series/asian/page/${page}/` : `${this.baseUrl}/series/asian`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('article').each((_, el) => {
      const item = this._parseArticle(el, $);
      if (item.slug && !results.some(r => r.slug === item.slug)) {
        results.push(item);
      }
    });

    const hasNext = $('.pagination .next').length > 0;
    return {
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 4. Get Western TV Series (Hollywood / Netflix / HBO)
  async getWesternSeries(page = 1) {
    const url = page > 1 ? `${this.baseUrl}/series/west/page/${page}/` : `${this.baseUrl}/series/west`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('article').each((_, el) => {
      const item = this._parseArticle(el, $);
      if (item.slug && !results.some(r => r.slug === item.slug)) {
        results.push(item);
      }
    });

    const hasNext = $('.pagination .next').length > 0;
    return {
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 5. Get Series by Genre (e.g. drama, action, romance)
  async getByGenre(genre, page = 1) {
    const cleanGenre = genre.toLowerCase().replace(/[^a-z0-9-]/g, '');
    const url = page > 1 ? `${this.baseUrl}/genre/${cleanGenre}/page/${page}/` : `${this.baseUrl}/genre/${cleanGenre}`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('article').each((_, el) => {
      const item = this._parseArticle(el, $);
      if (item.slug && !results.some(r => r.slug === item.slug)) {
        results.push(item);
      }
    });

    const hasNext = $('.pagination .next').length > 0;
    return {
      genre: cleanGenre,
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 6. Get Complete Series Details with All Seasons & Episodes
  async getDetails(slug) {
    const cleanSlug = slug.replace(/^\/+|\/+$/g, '');
    const url = `${this.baseUrl}/${cleanSlug}`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);

    const title = $('h1').first().text().replace(/\(\d{4}\).*/, '').trim() || $('title').text().trim();
    const yearMatch = $('h1').text().match(/\((\d{4})\)/);
    const year = yearMatch ? yearMatch[1] : '';

    const poster = $('.poster img').first().attr('src') || $('.poster img').first().attr('data-src') || '';
    const rating = $('.rating, [itemprop="ratingValue"]').first().text().trim() || '8.0';

    let synopsis = $('blockquote, .desc, [itemprop="description"]').text().trim();
    if (!synopsis) {
      synopsis = $('.summary, .content-synopsis').text().trim();
    }
    synopsis = synopsis.replace(/\s+/g, ' ').slice(0, 500);

    const genres = [];
    $('meta[itemprop="genre"]').each((_, el) => {
      const content = $(el).attr('content');
      if (content) {
        content.split(',').forEach(g => {
          const t = g.trim();
          if (t && !genres.includes(t)) genres.push(t);
        });
      }
    });
    $('a[href*="/genre/"]').each((_, el) => {
      const gt = $(el).text().trim();
      if (gt && !genres.includes(gt)) genres.push(gt);
    });

    // Parse Season and Episode Data from JSON script
    let seasons = {};
    const seasonDataEl = $('#season-data');
    if (seasonDataEl.length > 0) {
      try {
        seasons = JSON.parse(seasonDataEl.text().trim());
      } catch (err) {
        console.warn('Failed to parse #season-data JSON:', err.message);
      }
    }

    // Fallback: If #season-data is empty, parse episode links from HTML
    if (Object.keys(seasons).length === 0) {
      const fallbackList = [];
      $('a[href*="-season-"], a[href*="-episode-"]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const epSlug = href.replace(/^\/+|\/+$/g, '');
        const epTitle = $(a).text().trim();
        if (epSlug && !fallbackList.some(e => e.slug === epSlug)) {
          fallbackList.push({
            s: 1,
            episode_no: fallbackList.length + 1,
            title: epTitle || `Episode ${fallbackList.length + 1}`,
            slug: epSlug,
          });
        }
      });
      if (fallbackList.length > 0) {
        seasons["1"] = fallbackList;
      }
    }

    const seasonKeys = Object.keys(seasons).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    let firstEpisodeSlug = '';
    if (seasonKeys.length > 0 && seasons[seasonKeys[0]].length > 0) {
      firstEpisodeSlug = seasons[seasonKeys[0]][0].slug;
    }

    // Trailer
    const trailerIframe = $('.trailer-series iframe, .trailer iframe').first();
    const trailerUrl = trailerIframe.attr('src') || '';

    return {
      title,
      slug: cleanSlug,
      year,
      poster,
      rating,
      synopsis,
      genres,
      trailerUrl,
      totalSeasons: seasonKeys.length,
      seasons,
      firstEpisodeSlug,
      type: 'series',
    };
  }

  // 7. Get Video Stream for an Episode (Extracts P2P, TURBOVIP, CAST, HYDRAX, etc.)
  async getEpisodeStream(epSlug) {
    const cleanSlug = epSlug.replace(/^\/+|\/+$/g, '');
    const url = `${this.baseUrl}/${cleanSlug}`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);

    const title = $('h1').text().trim() || $('title').text().trim();

    // Primary player iframe
    let mainIframe = $('#main-player').attr('src') || '';
    if (!mainIframe) {
      $('iframe').each((_, ifr) => {
        const src = $(ifr).attr('src') || $(ifr).attr('data-src') || '';
        if (src && !src.includes('youtube') && !src.includes('facebook') && !src.includes('googletagmanager')) {
          mainIframe = src;
          return false;
        }
      });
    }

    const streams = [];

    // 1. Extract all player servers (P2P, TURBOVIP, CAST, HYDRAX, etc.)
    $('#player-list li a, .player-options ul li a').each((_, a) => {
      const rawName = $(a).text().trim() || $(a).attr('data-server') || 'Server';
      const streamUrl = $(a).attr('data-url') || $(a).attr('href') || '';
      if (streamUrl && streamUrl.startsWith('http') && !streams.some(s => s.rawUrl === streamUrl)) {
        streams.push({
          server: rawName.toUpperCase(),
          rawUrl: streamUrl,
          url: `/api/player-proxy?url=${encodeURIComponent(streamUrl)}`,
        });
      }
    });

    // 2. Also check #player-select options as fallback
    $('#player-select option').each((_, opt) => {
      const rawName = $(opt).text().replace(/GANTI\s*PLAYER/i, '').trim() || $(opt).attr('data-server') || 'Server';
      const streamUrl = $(opt).val() || $(opt).attr('data-url') || '';
      if (streamUrl && streamUrl.startsWith('http') && !streams.some(s => s.rawUrl === streamUrl)) {
        streams.push({
          server: rawName.toUpperCase(),
          rawUrl: streamUrl,
          url: `/api/player-proxy?url=${encodeURIComponent(streamUrl)}`,
        });
      }
    });

    // Fallback if no server list matched but mainIframe exists
    if (streams.length === 0 && mainIframe) {
      streams.push({
        server: 'P2P (Server Utama)',
        rawUrl: mainIframe,
        url: `/api/player-proxy?url=${encodeURIComponent(mainIframe)}`,
      });
    }

    // Direct backup option
    if (mainIframe) {
      streams.push({
        server: 'Cadangan (Direct)',
        rawUrl: mainIframe,
        url: mainIframe,
      });
    }

    // Download URL
    const dlA = $('a[href*="dadadidi"], a.btn-download');
    const downloadUrl = dlA.length ? dlA.attr('href') : '';

    return {
      title,
      episodeSlug: cleanSlug,
      streamUrl: streams[0]?.url || '',
      streams,
      downloadUrl,
    };
  }

  // 8. Search Series
  async search(query, page = 1) {
    const url = `${this.baseUrl}/?s=${encodeURIComponent(query)}`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('article').each((_, el) => {
      const item = this._parseArticle(el, $);
      if (item.slug && !results.some(r => r.slug === item.slug)) {
        results.push(item);
      }
    });

    return {
      query,
      count: results.length,
      results,
    };
  }
}
