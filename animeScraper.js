import * as cheerio from 'cheerio';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const BASE_URL = 'https://v2.samehadaku.how';

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  'Referer': `${BASE_URL}/anime-terbaru/`,
};

export class SamehadakuScraper {
  constructor(baseUrl = BASE_URL) {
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
      '-H', `Referer: ${this.baseUrl}/anime-terbaru/`,
    ];

    try {
      const { stdout } = await execFileAsync(curlBin, args, { maxBuffer: 15 * 1024 * 1024 });
      if (stdout && !stdout.includes('Just a moment...')) {
        return stdout;
      }
      throw new Error('Cloudflare challenge detected');
    } catch (err) {
      // Fallback to fetch
      const res = await fetch(url, { headers: DEFAULT_HEADERS, signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`Fetch failed ${url}: Status ${res.status}`);
      const text = await res.text();
      if (text.includes('Just a moment...')) throw new Error('Cloudflare challenge detected');
      return text;
    }
  }

  async _fetchPost(url, postData, referer = this.baseUrl) {
    const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
    const postBody = new URLSearchParams(postData).toString();
    const args = [
      '-s',
      '-L',
      '-k',
      '-X', 'POST',
      '--max-time', '6',
      url,
      '-d', postBody,
      '-e', referer,
    ];

    try {
      const { stdout } = await execFileAsync(curlBin, args, { maxBuffer: 10 * 1024 * 1024 });
      return stdout;
    } catch (err) {
      return '';
    }
  }

  // 1. Get Latest Anime Episodes (from /anime-terbaru/ which is 100% CF-free)
  async getLatestEpisodes(page = 1) {
    const url = page <= 1 
      ? `${this.baseUrl}/anime-terbaru/` 
      : `${this.baseUrl}/anime-terbaru/page/${page}/`;

    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('li[itemtype*="CreativeWork"]').each((_, el) => {
      const item = $(el);
      const titleLink = item.find('.entry-title a').first();
      const title = titleLink.text().trim();
      const href = titleLink.attr('href') || item.find('.thumb a').attr('href') || '';
      
      const img = item.find('.thumb img');
      const poster = img.attr('src') || img.attr('data-src') || '';

      // Episode number
      let episode = '';
      const epSpan = item.find('span:contains("Episode")');
      if (epSpan.length) {
        episode = epSpan.find('author').text().trim() || epSpan.text().replace(/.*Episode\s*/i, '').trim();
      }

      const released = item.find('span:contains("Released on")').text().replace(/.*Released on\s*:\s*/i, '').trim();

      const cleanHref = href.replace(/\/+$/, '');
      const parts = cleanHref.split('/');
      const slug = parts[parts.length - 1] || '';

      if (title && slug) {
        results.push({
          title,
          slug,
          url: href,
          poster,
          episode: episode ? `Episode ${episode}` : 'Terbaru',
          episodeNum: episode,
          released: released || 'Sub Indo',
          isEpisode: !cleanHref.includes('/anime/'),
        });
      }
    });

    const pagination = $('.pagination, .hpage');
    const hasNext = pagination.find('a.next, .nextpostslink').length > 0;

    return {
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 2. Get Top / Popular Anime (from /daftar-anime-2/?order=popular which is 100% CF-free)
  async getTopAnime() {
    const results = [];
    try {
      const popHtml = await this._fetchHtml(`${this.baseUrl}/daftar-anime-2/?order=popular`);
      const $ = cheerio.load(popHtml);
      $('.animposx, article, .animepost').each((_, el) => {
        const item = $(el);
        const a = item.find('a').first();
        let title = a.attr('title') || item.find('.title, h2, h3, .entry-title').first().text().trim() || '';
        title = title.split('\n')[0].trim();
        const href = a.attr('href') || '';
        const img = item.find('img');
        const poster = img.attr('src') || img.attr('data-src') || '';
        const score = item.find('.score, .rating').first().text().trim();

        const cleanHref = href.replace(/\/+$/, '');
        const slug = cleanHref.split('/').pop() || '';

        if (title && slug && !results.some(r => r.slug === slug)) {
          results.push({
            title,
            slug,
            url: href,
            poster,
            score: score || '8.5',
            isEpisode: false,
          });
        }
      });
    } catch (err) {
      console.warn('Popular anime scrape warning:', err.message);
    }

    return results.slice(0, 18);
  }

  // 2b. Get Anime Series Catalog (Full pagination: page 1, 2, 3...)
  async getAnimeList(page = 1, order = 'popular') {
    let url = `${this.baseUrl}/daftar-anime-2/`;
    if (page > 1) {
      url = `${this.baseUrl}/daftar-anime-2/page/${page}/`;
    }
    if (order === 'popular') {
      url += (url.includes('?') ? '&' : '?') + 'order=popular';
    }

    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('.animposx, article, .animepost').each((_, el) => {
      const item = $(el);
      const a = item.find('a').first();
      let title = a.attr('title') || item.find('.title, h2, h3, .entry-title').first().text().trim() || '';
      title = title.split('\n')[0].trim();
      const href = a.attr('href') || '';
      const img = item.find('img');
      const poster = img.attr('src') || img.attr('data-src') || '';
      const score = item.find('.score, .rating').first().text().trim();

      const cleanHref = href.replace(/\/+$/, '');
      const slug = cleanHref.split('/').pop() || '';

      if (title && slug && !results.some(r => r.slug === slug)) {
        results.push({
          title,
          slug,
          url: href,
          poster,
          score: score || '8.5',
          isEpisode: false,
        });
      }
    });

    const pagination = $('.pagination, .hpage');
    const hasNext = pagination.find('a.next, .nextpostslink').length > 0;

    return {
      currentPage: page,
      hasNext,
      count: results.length,
      results,
    };
  }

  // 3. Get Anime Detail & Episode List (Uses Episode 1 page or Episode page directly to bypass CF)
  async getAnimeDetail(slug) {
    const cleanSlug = slug.replace(/^anime\//, '').replace(/\/+$/, '');

    // Determine target URL:
    // If it already has '-episode-', fetch directly.
    // If not, fetch `${this.baseUrl}/${cleanSlug}-episode-1/` which bypasses Cloudflare entirely!
    let targetUrl = `${this.baseUrl}/${cleanSlug}/`;
    if (!cleanSlug.includes('-episode-')) {
      targetUrl = `${this.baseUrl}/${cleanSlug}-episode-1/`;
    }

    let html = '';
    try {
      html = await this._fetchHtml(targetUrl);
    } catch (err) {
      try {
        html = await this._fetchHtml(`${this.baseUrl}/${cleanSlug}/`);
      } catch (err2) {
        throw new Error(`Detail anime tidak dapat dibuka: ${err.message}`);
      }
    }

    const $ = cheerio.load(html);

    // Title
    const title = $('.entry-title').first().text().replace(/\s*Episode\s*\d+.*/i, '').replace(/\s*Sub\s*Indo.*/i, '').trim() || $('h1').text().trim();
    
    // Poster
    const thumbImg = $('.thumb img, .infoanime .thumb img').first();
    const poster = thumbImg.attr('src') || thumbImg.attr('data-src') || '';

    // Score
    const score = $('span[itemprop="ratingValue"]').text().trim() || $('.rating-area, .rtg, .score').text().trim() || '8.5';

    // Synopsis
    let synopsis = $('.entry-content, .desc, [itemprop="description"], .entry-content-single').text().trim();
    synopsis = synopsis.replace(/\s+/g, ' ').slice(0, 450);

    // Genres
    const genres = [];
    $('.genre-info a, .genres a, .infox .genre-info a').each((_, g) => {
      const gt = $(g).text().trim();
      if (gt && !genres.includes(gt)) genres.push(gt);
    });

    // Metadata
    const metadata = {
      season: '2026',
      status: 'Ongoing',
      studio: 'Animation Studio',
      country: 'Jepang',
    };
    $('.spe span, .infoanime .spe span').each((_, sp) => {
      const text = $(sp).text().trim();
      if (text.includes('Season:')) metadata.season = text.replace(/Season:\s*/i, '');
      if (text.includes('Status:')) metadata.status = text.replace(/Status:\s*/i, '');
      if (text.includes('Studio:')) metadata.studio = text.replace(/Studio:\s*/i, '');
    });

    // Extract episodes from `.lstepsiode li` or `.episodelist li`
    const episodes = [];
    $('.lstepsiode li, .episodelist li, .listeps li').each((_, el) => {
      const a = $(el).find('a').first();
      const href = a.attr('href') || '';
      const epTitle = a.text().trim() || $(el).find('.entry-title').text().trim();
      const epSlug = href.replace(/\/+$/, '').split('/').pop() || '';
      const numMatch = epTitle.match(/Episode\s*(\d+)/i) || epSlug.match(/episode-(\d+)/i);
      const epNum = numMatch ? numMatch[1] : '';

      if (epSlug && !episodes.some(e => e.slug === epSlug)) {
        episodes.push({
          title: epTitle || `Episode ${epNum}`,
          slug: epSlug,
          url: href,
          episodeNum: epNum,
        });
      }
    });

    // Fallback: If no episode list found, at least return this single episode
    if (episodes.length === 0) {
      episodes.push({
        title: title || 'Episode 1',
        slug: cleanSlug.includes('-episode-') ? cleanSlug : `${cleanSlug}-episode-1`,
        url: targetUrl,
        episodeNum: '1',
      });
    }

    return {
      title,
      slug: cleanSlug,
      poster,
      score,
      synopsis: synopsis || 'Nonton streaming anime kualitas HD subtitle Indonesia terbaru di SOBATFILM & ANIME.',
      genres: genres.length ? genres : ['Action', 'Animation'],
      metadata,
      episodes,
    };
  }

  // 4. Get Episode Stream & Downloads (100% CF-free)
  async getEpisodeStream(episodeSlug) {
    let cleanSlug = episodeSlug.replace(/^anime\//, '').replace(/\/+$/, '');
    if (!cleanSlug.includes('-episode-')) {
      cleanSlug = `${cleanSlug}-episode-1`;
    }
    const url = `${this.baseUrl}/${cleanSlug}/`;
    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);

    const title = $('.entry-title, h1').first().text().trim();

    // Find previous and next episode links
    const prevA = $('a:contains("Previous"), a:contains("Sebelumnya"), a[rel="prev"]');
    const nextA = $('a:contains("Next"), a:contains("Selanjutnya"), a[rel="next"]');
    
    let prevEpisodeSlug = null;
    let nextEpisodeSlug = null;

    if (prevA.length && prevA.attr('href')) {
      prevEpisodeSlug = prevA.attr('href').replace(/\/+$/, '').split('/').pop();
    }
    if (nextA.length && nextA.attr('href')) {
      nextEpisodeSlug = nextA.attr('href').replace(/\/+$/, '').split('/').pop();
    }

    // Parse Server Options from AJAX player
    const serverOptions = [];
    $('#server ul li div, .server_option li div, .east_player_option').each((_, el) => {
      const div = $(el);
      const post = div.attr('data-post');
      const nume = div.attr('data-nume');
      const type = div.attr('data-type') || 'schtml';
      const serverName = div.text().trim() || `Server ${nume}`;

      if (post && nume) {
        serverOptions.push({ post, nume, type, serverName });
      }
    });

    // Parse Download Links first so we can also extract Acefile streaming players
    const downloads = [];
    $('.download-eps, .download-link, .download-area').each((_, area) => {
      const $area = $(area);
      $area.find('ul li, .dl-item').each((_, li) => {
        const $li = $(li);
        const quality = $li.find('strong, b, .quality').first().text().trim();
        const links = [];

        $li.find('a').each((_, a) => {
          const $a = $(a);
          const href = $a.attr('href');
          const provider = $a.text().trim();
          if (href && href.startsWith('http')) {
            links.push({ provider, url: href });
          }
        });

        if (quality && links.length > 0) {
          downloads.push({ quality, links });
        }
      });
    });

    // Check direct iframe on page (exclude facebook or analytics)
    const streams = [];
    $('iframe').each((_, ifr) => {
      const src = $(ifr).attr('src') || $(ifr).attr('data-src');
      if (src && !src.includes('facebook') && !src.includes('like.php') && (src.includes('blogger.com') || src.includes('filedon') || src.includes('embed') || src.includes('player'))) {
        streams.push({ server: 'Server Utama', url: src });
      }
    });

    // Query active server options from Samehadaku (Blogspot, VIP, Wibufile, Mega)
    const ajaxUrl = `${this.baseUrl}/wp-admin/admin-ajax.php`;
    const topServers = serverOptions.slice(0, 5);

    const streamPromises = topServers.map(async (opt) => {
      try {
        const resText = await this._fetchPost(ajaxUrl, {
          action: 'player_ajax',
          post: opt.post,
          nume: opt.nume,
          type: opt.type,
        }, url);

        const iframeMatch = resText.match(/<iframe[^>]+src=["']([^"']+)["']/i);
        if (iframeMatch && iframeMatch[1] && !iframeMatch[1].includes('facebook')) {
          return {
            server: opt.serverName,
            url: iframeMatch[1],
          };
        }
      } catch (err) {
        // Continue if single server fails
      }
      return null;
    });

    const resolvedStreams = await Promise.all(streamPromises);
    resolvedStreams.forEach(s => {
      if (s && !streams.some(existing => existing.url === s.url)) {
        streams.push(s);
      }
    });

    // Add Acefile streaming players from downloads (Very fast & reliable HD)
    downloads.forEach(d => {
      (d.links || []).forEach(l => {
        if (l.provider && l.provider.toLowerCase().includes('acefile') && l.url.includes('/f/')) {
          const match = l.url.match(/\/f\/(\d+)/);
          if (match && match[1]) {
            const playerUrl = `https://acefile.co/player/${match[1]}`;
            const serverLabel = `Acefile ${d.quality || 'HD'}`.trim();
            if (!streams.some(s => s.url === playerUrl)) {
              streams.push({ server: serverLabel, url: playerUrl });
            }
          }
        }
      });
    });

    return {
      title,
      episodeSlug: cleanSlug,
      prevEpisodeSlug,
      nextEpisodeSlug,
      streams,
      downloads,
    };
  }

  // 5. Search Anime (Uses /daftar-anime-2/?title= which is 100% CF-free)
  async search(query, page = 1) {
    const cleanQuery = encodeURIComponent(query.trim());
    const url = `${this.baseUrl}/daftar-anime-2/?title=${cleanQuery}`;

    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);
    const results = [];

    $('.animposx, article, .animepost').each((_, el) => {
      const item = $(el);
      const a = item.find('a').first();
      const title = item.find('.title, h2, h3, .entry-title').text().trim() || a.attr('title') || '';
      const href = a.attr('href') || '';
      const img = item.find('img');
      const poster = img.attr('src') || img.attr('data-src') || '';
      const score = item.find('.score, .rating').text().trim();

      const cleanHref = href.replace(/\/+$/, '');
      const slug = cleanHref.split('/').pop() || '';

      if (title && slug && !results.some(r => r.slug === slug)) {
        results.push({
          title,
          slug,
          url: href,
          poster,
          score: score || '8.5',
        });
      }
    });

    return {
      query,
      page,
      count: results.length,
      results,
    };
  }
}
