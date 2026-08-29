import * as cheerio from 'cheerio';

const BASE_URL = 'https://tv12.lk21official.cc';

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  'Referer': BASE_URL,
};

export class LK21Scraper {
  constructor(baseUrl = BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.searchApiUrl = null;
    this.thumbnailUrl = null;
  }

  async _fetchHtml(url) {
    const res = await fetch(url, {
      headers: DEFAULT_HEADERS,
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch ${url} - Status: ${res.status}`);
    }
    return await res.text();
  }

  _parseMovieCard($, el) {
    const card = $(el);
    const aTag = card.find('a[itemprop="url"]').length ? card.find('a[itemprop="url"]') : card.find('a').first();
    const href = aTag.attr('href') || '';
    const slug = href.replace(/^\/+|\/+$/g, '').split('/').pop() || '';
    const fullUrl = href.startsWith('http') ? href : `${this.baseUrl}/${slug}`;

    const titleEl = card.find('[itemprop="name"]').length ? card.find('[itemprop="name"]') : card.find('.poster-title, h3');
    const title = titleEl.text().trim();

    const rating = card.find('[itemprop="ratingValue"]').text().trim();
    const year = card.find('[itemprop="datePublished"], .year').text().trim();
    const quality = card.find('.label').text().trim();
    const duration = card.find('[itemprop="duration"], .duration').text().trim();

    const img = card.find('img');
    const poster = img.attr('src') || img.attr('data-src') || '';

    let genres = [];
    const genreMeta = card.find('meta[itemprop="genre"]').attr('content');
    if (genreMeta) {
      genres = genreMeta.split(',').map(g => g.trim()).filter(Boolean);
    } else {
      const genreDiv = card.find('.genre');
      if (genreDiv.length) {
        genres = genreDiv.text().split(',').map(g => g.trim()).filter(Boolean);
      }
    }

    return {
      title,
      slug,
      url: fullUrl,
      poster,
      rating,
      year,
      quality,
      duration,
      genres,
    };
  }

  _parseCardList(html) {
    const $ = cheerio.load(html);
    const articles = $('article');
    const movies = [];

    articles.each((_, el) => {
      const parsed = this._parseMovieCard($, el);
      if (parsed.slug) {
        movies.push(parsed);
      }
    });

    const pagination = {
      currentPage: 1,
      pages: [],
      hasNext: false,
    };

    const pagUl = $('ul.pagination');
    if (pagUl.length) {
      pagUl.find('li').each((_, li) => {
        const text = $(li).text().trim();
        const isActive = $(li).hasClass('active');
        const num = parseInt(text, 10);
        if (isActive && !isNaN(num)) {
          pagination.currentPage = num;
        }
        if (!isNaN(num)) {
          pagination.pages.push(num);
        }
      });
      pagination.hasNext = pagination.pages.some(p => p > pagination.currentPage);
    }

    return {
      count: movies.length,
      pagination,
      results: movies,
    };
  }

  async getLatest(page = 1) {
    const url = page <= 1 ? `${this.baseUrl}/latest` : `${this.baseUrl}/latest/page/${page}`;
    const html = await this._fetchHtml(url);
    return this._parseCardList(html);
  }

  async getPopular(page = 1) {
    const url = page <= 1 ? `${this.baseUrl}/populer` : `${this.baseUrl}/populer/page/${page}`;
    const html = await this._fetchHtml(url);
    return this._parseCardList(html);
  }

  async getByGenre(genre, page = 1) {
    const cleanGenre = encodeURIComponent(genre.toLowerCase().trim());
    const url = page <= 1 ? `${this.baseUrl}/genre/${cleanGenre}` : `${this.baseUrl}/genre/${cleanGenre}/page/${page}`;
    const html = await this._fetchHtml(url);
    return this._parseCardList(html);
  }

  async getByYear(year, page = 1) {
    const url = page <= 1 ? `${this.baseUrl}/year/${year}` : `${this.baseUrl}/year/${year}/page/${page}`;
    const html = await this._fetchHtml(url);
    return this._parseCardList(html);
  }

  async _discoverSearchApi() {
    try {
      const html = await this._fetchHtml(`${this.baseUrl}/search`);
      const $ = cheerio.load(html);
      const body = $('body');
      this.searchApiUrl = body.attr('data-search_url') || 'https://gudangvape.com/';
      this.thumbnailUrl = body.attr('data-thumbnail_url') || 'https://poster.assetsy.de/wp-content/uploads/';
    } catch {
      this.searchApiUrl = 'https://gudangvape.com/';
      this.thumbnailUrl = 'https://poster.assetsy.de/wp-content/uploads/';
    }
  }

  async search(query, page = 1) {
    if (!this.searchApiUrl) {
      await this._discoverSearchApi();
    }

    const apiUrl = `${this.searchApiUrl.replace(/\/+$/, '')}/search.php?s=${encodeURIComponent(query)}&page=${encodeURIComponent(page)}`;
    const headers = {
      'User-Agent': DEFAULT_HEADERS['User-Agent'],
      'Referer': `${this.baseUrl}/`,
      'Origin': this.baseUrl,
      'Accept': 'application/json, text/plain, */*',
    };

    const res = await fetch(apiUrl, { headers });
    if (!res.ok) {
      return {
        error: `Search API returned status ${res.status}`,
        totalPages: 0,
        currentPage: page,
        count: 0,
        results: [],
      };
    }

    let data;
    try {
      data = await res.json();
    } catch (err) {
      return {
        error: `Failed to parse search JSON: ${err.message}`,
        totalPages: 0,
        currentPage: page,
        count: 0,
        results: [],
      };
    }

    const items = data.data || data.items || [];
    const thumbBase = this.thumbnailUrl || 'https://poster.assetsy.de/wp-content/uploads/';

    const results = items.map(item => {
      const slug = (item.slug || '').replace(/^\/+|\/+$/g, '');
      const posterSub = (item.poster || '').replace(/^\/+/, '');
      const posterFull = posterSub ? `${thumbBase.replace(/\/+$/, '')}/${posterSub}` : '';

      return {
        title: item.title || '',
        slug,
        url: `${this.baseUrl}/${slug}`,
        poster: posterFull,
        rating: item.rating ? String(item.rating) : '',
        year: item.year ? String(item.year) : '',
        quality: item.quality || '',
        duration: item.runtime || '',
        isComplete: item.is_complete,
        episode: item.episode || '',
        season: item.season || '',
      };
    });

    return {
      totalPages: Number(data.totalPages || 1),
      currentPage: Number(page),
      count: results.length,
      results,
    };
  }

  async getDetails(slugOrUrl) {
    let slug = slugOrUrl;
    let url = slugOrUrl;
    if (slugOrUrl.startsWith('http')) {
      slug = slugOrUrl.replace(/\/+$/, '').split('/').pop();
    } else {
      slug = slugOrUrl.replace(/^\/+|\/+$/g, '');
      url = `${this.baseUrl}/${slug}`;
    }

    const html = await this._fetchHtml(url);
    const $ = cheerio.load(html);

    // Title
    const title = $('h1').first().text().trim();

    // High quality poster from og:image
    const ogImage = $('meta[property="og:image"]').attr('content') || '';

    // Specifications badges (e.g., 17+, WEBDL, 1080p, 1h 35m)
    const specs = [];
    $('.info-tag span').each((_, el) => {
      const text = $(el).text().trim();
      if (text) specs.push(text);
    });

    // Genres & Countries from .tag-list
    const genres = [];
    $('.tag-list a[href*="/genre/"]').each((_, el) => {
      const g = $(el).text().trim();
      if (g && !genres.includes(g)) genres.push(g);
    });

    const countries = [];
    $('.tag-list a[href*="/country/"]').each((_, el) => {
      const c = $(el).text().trim();
      if (c && !countries.includes(c)) countries.push(c);
    });

    // Synopsis
    const synopsis = $('.meta-info .synopsis, .synopsis, blockquote').first().text().trim();

    // Detail items in .meta-info .detail p
    const metadata = {
      subtitle: '',
      director: [],
      cast: [],
      votes: '',
      release: '',
      updated: '',
    };

    $('.meta-info .detail p').each((_, el) => {
      const text = $(el).text().trim();
      if (text.includes('Subtitle:')) {
        const subA = $(el).find('a');
        metadata.subtitle = subA.length ? subA.text().trim() : text.replace('Subtitle:', '').trim();
      } else if (text.includes('Sutradara:')) {
        $(el).find('a').each((_, a) => metadata.director.push($(a).text().trim()));
      } else if (text.includes('Bintang Film:')) {
        $(el).find('a').each((_, a) => metadata.cast.push($(a).text().trim()));
      } else if (text.includes('Votes:')) {
        metadata.votes = text.replace('Votes:', '').trim();
      } else if (text.includes('Release:')) {
        metadata.release = text.replace('Release:', '').trim();
      } else if (text.includes('Updated:')) {
        metadata.updated = text.replace('Updated:', '').trim();
      }
    });

    // Stream Players (P2P, TURBOVIP, CAST, HYDRAX)
    const streams = [];
    $('ul.player-list li a, .player-options a').each((_, el) => {
      const server = $(el).text().trim();
      const streamUrl = $(el).attr('href') || '';
      if (streamUrl && streamUrl.startsWith('http')) {
        streams.push({
          server,
          url: streamUrl,
        });
      }
    });

    // Download URL & Trailer URL
    const downloadA = $('a[href*="dadadidi"], a.btn-download');
    const downloadUrl = downloadA.length ? downloadA.attr('href') : '';

    const trailerA = $('a[href*="youtube.com/watch"]');
    const trailerUrl = trailerA.length ? trailerA.attr('href') : '';

    return {
      title,
      slug,
      url,
      poster: ogImage,
      specs,
      genres,
      countries,
      synopsis,
      metadata,
      streams,
      downloadUrl,
      trailerUrl,
    };
  }

  async getStreamUrl(slug) {
    return await this.getDetails(slug);
  }
}

export default LK21Scraper;
