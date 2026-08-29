// SOBATFILM, ANIME & SERIES Unified Client Application
const API_MOVIES = '/api/movies';
const API_ANIME = '/api/anime';
const API_SERIES = '/api/series';

// Application State
const state = {
  activeView: 'home',
  featuredItem: null,
  activeStreams: [],
  currentServerIndex: 0,
  currentAnimeDetail: null,
  currentAnimeStream: null,
  currentSeriesData: null,
  currentSeriesSeason: '1',
  currentSeriesEpisodeSlug: '',
  watchlist: JSON.parse(localStorage.getItem('sobat_unified_watchlist') || '[]'),
};

// Client memory cache for instant 0ms transitions
const clientCache = {
  animeEpisodes: new Map(),
  animeDetails: new Map(),
  movieStreams: new Map(),
};

// DOM Elements
const siteHeader = document.getElementById('site-header');
const brandLogo = document.getElementById('brand-logo');
const searchWrapper = document.getElementById('search-wrapper');
const searchTrigger = document.getElementById('search-trigger');
const searchInput = document.getElementById('idlix-search-input');
const searchClose = document.getElementById('search-close');
const watchlistCountEl = document.getElementById('watchlist-count');

// Hero Elements
const heroBackdrop = document.getElementById('hero-backdrop');
const heroTitle = document.getElementById('hero-title');
const heroSynopsis = document.getElementById('hero-synopsis');
const heroYear = document.getElementById('hero-year');
const heroDuration = document.getElementById('hero-duration');
const heroQuality = document.getElementById('hero-quality');
const heroImdb = document.getElementById('hero-imdb');
const heroPlayBtn = document.getElementById('hero-play-btn');
const heroInfoBtn = document.getElementById('hero-info-btn');
const heroShuffleBtn = document.getElementById('hero-shuffle-btn');
const navShuffleBtn = document.getElementById('nav-shuffle');

// Containers
const mainRowsContainer = document.getElementById('main-rows-container');
const gridViewSection = document.getElementById('grid-view-section');
const gridViewContainer = document.getElementById('grid-view-container');
const gridTitle = document.getElementById('grid-title');
const btnBackHome = document.getElementById('btn-back-home');

// Modal Elements
const playerModal = document.getElementById('player-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const videoIframe = document.getElementById('video-iframe');
const playerLoader = document.getElementById('player-loader');
const playerLoaderText = document.getElementById('player-loader-text');
const serverButtons = document.getElementById('server-buttons');
const directPlayerBtn = document.getElementById('direct-player-btn');
const modalDownloadBtn = document.getElementById('modal-download-btn');
const modalTitle = document.getElementById('modal-title');
const modalSynopsis = document.getElementById('modal-synopsis');
const modalCast = document.getElementById('modal-cast');
const modalDirector = document.getElementById('modal-director');
const modalGenres = document.getElementById('modal-genres');
const modalCountry = document.getElementById('modal-country');
const modalSubtitle = document.getElementById('modal-subtitle');
const modalImdb = document.getElementById('modal-imdb');
const modalQuality = document.getElementById('modal-quality');
const modalReleaseYear = document.getElementById('modal-release-year');
const modalTypeBadge = document.getElementById('modal-type-badge');

// Anime-Specific Modal Elements
const modalAnimeBox = document.getElementById('modal-anime-box');
const modalAnimeCount = document.getElementById('modal-anime-count');
const modalAnimeEpScroller = document.getElementById('modal-anime-ep-scroller');
const modalAnimeDownloads = document.getElementById('modal-anime-downloads');
const btnAnimePrev = document.getElementById('btn-anime-prev');
const btnAnimeNext = document.getElementById('btn-anime-next');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupNavbar();
  setupSearch();
  setupNavButtons();
  setupModalEvents();
  setupShuffleEvents();
  updateWatchlistBadge();
  loadAllUnifiedRows();
});

// 1. Header Scroll Effect
function setupNavbar() {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 30) {
      siteHeader.classList.add('scrolled');
    } else {
      siteHeader.classList.remove('scrolled');
    }
  });

  brandLogo.addEventListener('click', (e) => {
    e.preventDefault();
    switchToHomeView();
  });

  const watchlistBtn = document.getElementById('header-watchlist-btn');
  if (watchlistBtn) {
    watchlistBtn.addEventListener('click', openWatchlistView);
  }
}

// 2. Search Box Interactions
function setupSearch() {
  searchTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (searchWrapper.classList.contains('active') && !searchInput.value.trim()) {
      searchWrapper.classList.remove('active');
    } else {
      searchWrapper.classList.add('active');
      searchInput.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (!searchWrapper.contains(e.target) && !searchInput.value.trim()) {
      searchWrapper.classList.remove('active');
      searchClose.classList.add('hidden');
    }
  });

  let searchTimeout = null;
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    searchClose.classList.toggle('hidden', !query);

    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      if (query.length >= 2) {
        performUnifiedSearch(query);
      } else if (query.length === 0) {
        switchToHomeView();
      }
    }, 450);
  });

  searchClose.addEventListener('click', () => {
    searchInput.value = '';
    searchClose.classList.add('hidden');
    searchWrapper.classList.remove('active');
    switchToHomeView();
  });

  btnBackHome.addEventListener('click', switchToHomeView);
}

// 3. Navigation Buttons
function setupNavButtons() {
  const navLinks = document.querySelectorAll('.nav-link[data-tab]');
  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      const tab = link.dataset.tab;
      if (tab === 'home') {
        switchToHomeView();
      } else if (tab === 'movies') {
        loadCategoryGrid('🎬 Katalog Film Bioskop Terbaru', `${API_MOVIES}/latest?page=1`);
      } else if (tab === 'series') {
        loadSeriesGrid('📺 Katalog Serial TV & Drama Korea Lengkap', `${API_SERIES}/latest?page=1`);
      } else if (tab === 'anime') {
        loadAnimeGrid('⚡ Katalog Serial Anime Lengkap (Sub Indo)', `${API_ANIME}/series?page=1&order=popular`);
      } else if (tab === 'popular') {
        loadCategoryGrid('🔥 Trending Film Populer', `${API_MOVIES}/popular?page=1`);
      }
    });
  });
}

function switchToHomeView() {
  state.activeView = 'home';
  mainRowsContainer.classList.remove('hidden');
  document.getElementById('idlix-hero').classList.remove('hidden');
  gridViewSection.classList.add('hidden');

  document.querySelectorAll('.nav-link[data-tab]').forEach(link => {
    link.classList.toggle('active', link.dataset.tab === 'home');
  });

  searchInput.value = '';
  searchClose.classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 4. Load All Homepage Rows (Movies + Anime + TV Series)
async function loadAllUnifiedRows() {
  renderRowSkeletons('row-popular', 7);
  renderRowSkeletons('row-series-latest', 7);
  renderRowSkeletons('row-anime-latest', 7);
  renderRowSkeletons('row-latest', 7);
  renderRowSkeletons('row-series-popular', 7);
  renderRowSkeletons('row-anime-popular', 7);
  renderRowSkeletons('row-top', 7);

  // 1. Trending Movies (LK21)
  fetch(`${API_MOVIES}/popular?page=1`)
    .then(r => r.json())
    .then(data => {
      const movies = data.results || [];
      renderMovieRow('row-popular', movies);
      if (movies.length > 0 && !state.featuredItem) {
        setHeroFeatured(movies[0], 'movie');
      }
    })
    .catch(console.error);

  // 2. Latest TV Series & Drama (NontonDrama)
  fetch(`${API_SERIES}/latest?page=1`)
    .then(r => r.json())
    .then(data => {
      renderSeriesRow('row-series-latest', data.results || []);
    })
    .catch(console.error);

  // 3. Latest Anime Episodes (Samehadaku)
  fetch(`${API_ANIME}/latest?page=1`)
    .then(r => r.json())
    .then(data => {
      const animeList = data.results || [];
      renderAnimeRow('row-anime-latest', animeList);
    })
    .catch(console.error);

  // 4. Latest Movies (LK21)
  fetch(`${API_MOVIES}/latest?page=1`)
    .then(r => r.json())
    .then(data => {
      renderMovieRow('row-latest', data.results || []);
    })
    .catch(console.error);

  // 5. Popular TV Series & Drama (NontonDrama)
  fetch(`${API_SERIES}/popular?page=1`)
    .then(r => r.json())
    .then(data => {
      renderSeriesRow('row-series-popular', data.results || []);
    })
    .catch(console.error);

  // 6. Popular Anime (Samehadaku)
  fetch(`${API_ANIME}/popular`)
    .then(r => r.json())
    .then(data => {
      renderAnimeRow('row-anime-popular', data.results || []);
    })
    .catch(console.error);

  // 7. Top Rated Movies
  fetch(`${API_MOVIES}/top-rated?page=1`)
    .then(r => r.json())
    .then(data => {
      renderMovieRow('row-top', data.results || []);
    })
    .catch(console.error);
}

function renderRowSkeletons(rowId, count) {
  const container = document.getElementById(rowId);
  if (!container) return;
  container.innerHTML = Array(count).fill(0).map(() => `
    <div class="cine-card-skeleton"></div>
  `).join('');
}

function renderMovieRow(rowId, movies) {
  const container = document.getElementById(rowId);
  if (!container) return;
  if (!movies.length) {
    container.innerHTML = `<p style="color:var(--text-muted);padding:20px;">Konten sedang dimuat...</p>`;
    return;
  }
  container.innerHTML = movies.map(movie => createMovieCardHtml(movie)).join('');
}

function renderAnimeRow(rowId, animeList) {
  const container = document.getElementById(rowId);
  if (!container) return;
  if (!animeList.length) {
    container.innerHTML = `<p style="color:var(--text-muted);padding:20px;">Anime sedang dimuat...</p>`;
    return;
  }
  container.innerHTML = animeList.map(anime => createAnimeCardHtml(anime)).join('');
}

function renderSeriesRow(rowId, seriesList) {
  const container = document.getElementById(rowId);
  if (!container) return;
  if (!seriesList.length) {
    container.innerHTML = `<p style="color:var(--text-muted);padding:20px;">Series sedang dimuat...</p>`;
    return;
  }
  container.innerHTML = seriesList.map(s => createSeriesCardHtml(s)).join('');
}

// 5. Card Generators
function createMovieCardHtml(movie) {
  const poster = movie.poster || 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400';
  const rating = movie.rating ? `★ ${movie.rating}` : '★ 7.5';
  const quality = movie.quality || 'HD 1080p';
  const year = movie.year || '2026';
  const duration = movie.duration || 'Sub Indo';
  const isSaved = state.watchlist.some(w => w.slug === movie.slug);

  return `
    <div class="cine-card" onclick="openMoviePlayer('${movie.slug}')" title="${escapeHtml(movie.title)}">
      <div class="cine-poster-wrapper">
        <img class="cine-poster-img" src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400'">
        
        <div class="cine-badge-quality">${quality}</div>
        <div class="cine-badge-rating">${rating}</div>

        <div class="cine-card-overlay">
          <div class="cine-play-btn">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>

          <div class="cine-overlay-footer">
            <button class="btn-play-mini" onclick="event.stopPropagation(); openMoviePlayer('${movie.slug}')">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Putar
            </button>
            <button class="btn-fav-mini ${isSaved ? 'active' : ''}" title="Simpan" onclick="event.stopPropagation(); toggleWatchlist(this, '${escapeHtml(movie.title)}', '${movie.slug}', '${poster}', 'movie')">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">${isSaved ? '<polyline points="20 6 9 17 4 12"></polyline>' : '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>'}</svg>
            </button>
          </div>
        </div>
      </div>

      <div class="cine-card-details">
        <div class="cine-movie-title">${escapeHtml(movie.title)}</div>
        <div class="cine-movie-meta">
          <span>${year}</span>
          <span>${duration}</span>
        </div>
      </div>
    </div>
  `;
}

function createAnimeCardHtml(anime) {
  const poster = anime.poster || 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400';
  const epText = anime.episode || (anime.episodeNum ? `EP ${anime.episodeNum}` : 'ANIME');
  const score = anime.score ? `★ ${anime.score}` : '★ 8.2';
  const released = anime.released || 'Sub Indo';
  const isSaved = state.watchlist.some(w => w.slug === anime.slug);

  return `
    <div class="cine-card" onclick="openAnimePlayer('${anime.slug}')" title="${escapeHtml(anime.title)}">
      <div class="cine-poster-wrapper">
        <img class="cine-poster-img" src="${poster}" alt="${escapeHtml(anime.title)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400'">
        
        <div class="cine-badge-quality badge-ep-tag">${epText}</div>
        <div class="cine-badge-rating" style="color:#00f0ff; border-color:rgba(0,240,255,0.4);">${score}</div>

        <div class="cine-card-overlay">
          <div class="cine-play-btn" style="background:#00f0ff; color:#000;">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>

          <div class="cine-overlay-footer">
            <button class="btn-play-mini" style="background:linear-gradient(135deg,#00f0ff 0%,#8b5cf6 100%); color:#000;" onclick="event.stopPropagation(); openAnimePlayer('${anime.slug}')">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Putar
            </button>
            <button class="btn-fav-mini ${isSaved ? 'active' : ''}" title="Simpan" onclick="event.stopPropagation(); toggleWatchlist(this, '${escapeHtml(anime.title)}', '${anime.slug}', '${poster}', 'anime')">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">${isSaved ? '<polyline points="20 6 9 17 4 12"></polyline>' : '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>'}</svg>
            </button>
          </div>
        </div>
      </div>

      <div class="cine-card-details">
        <div class="cine-movie-title" style="color:#f8fafc;">${escapeHtml(anime.title)}</div>
        <div class="cine-movie-meta">
          <span>${released}</span>
          <span style="color:#00f0ff; font-weight:700;">Anime</span>
        </div>
      </div>
    </div>
  `;
}

function createSeriesCardHtml(series) {
  const poster = series.poster || 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=400';
  const rating = series.rating ? `★ ${series.rating}` : '★ 8.0';
  const epLabel = series.episode || 'SERIES';
  const year = series.year || '2026';
  const isSaved = state.watchlist.some(w => w.slug === series.slug);

  return `
    <div class="cine-card" onclick="openSeriesPlayer('${series.slug}')" title="${escapeHtml(series.title)}">
      <div class="cine-poster-wrapper">
        <img class="cine-poster-img" src="${poster}" alt="${escapeHtml(series.title)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=400'">
        
        <div class="cine-badge-series">${epLabel}</div>
        <div class="cine-badge-rating">${rating}</div>

        <div class="cine-card-overlay">
          <div class="cine-play-btn" style="background: rgba(16, 185, 129, 0.85); box-shadow: 0 0 20px rgba(16, 185, 129, 0.6);">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>

          <div class="cine-overlay-footer">
            <button class="btn-play-mini" style="background: #10b981; color: #000;" onclick="event.stopPropagation(); openSeriesPlayer('${series.slug}')">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Nonton
            </button>
            <button class="btn-fav-mini ${isSaved ? 'active' : ''}" title="Simpan" onclick="event.stopPropagation(); toggleWatchlist(this, '${escapeHtml(series.title)}', '${series.slug}', '${poster}', 'series')">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5">${isSaved ? '<polyline points="20 6 9 17 4 12"></polyline>' : '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>'}</svg>
            </button>
          </div>
        </div>
      </div>

      <div class="cine-card-details">
        <div class="cine-movie-title">${escapeHtml(series.title)}</div>
        <div class="cine-movie-meta">
          <span style="color:#10b981;">📺 TV Series</span>
          <span>${year}</span>
        </div>
      </div>
    </div>
  `;
}

// 6. Hero Billboard Setup
function setHeroFeatured(item, type = 'movie') {
  state.featuredItem = item;
  heroTitle.textContent = item.title;
  heroSynopsis.textContent = item.synopsis || `Tonton tayangan seru ${item.title} kualitas HD subtitle Indonesia terlengkap di SOBATFILM & ANIME.`;
  heroYear.textContent = item.year || '2026';
  heroDuration.textContent = type === 'anime' ? 'Sub Indo' : (item.duration || 'Full Movie');
  heroQuality.textContent = type === 'anime' ? 'Full HD' : (item.quality || 'HD 1080p');
  heroImdb.textContent = item.rating ? `★ ${item.rating}` : '★ 8.5';

  if (item.poster) {
    heroBackdrop.style.backgroundImage = `url('${item.poster}')`;
  }

  heroPlayBtn.onclick = () => {
    if (type === 'anime') openAnimePlayer(item.slug);
    else openMoviePlayer(item.slug);
  };

  heroInfoBtn.onclick = () => {
    if (type === 'anime') openAnimePlayer(item.slug);
    else openMoviePlayer(item.slug);
  };
}

// ==========================================
// 7. MOVIE PLAYER (LK21)
// ==========================================
window.openMoviePlayer = async function(slug) {
  playerModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Menghubungkan ke Server SOBATFILM...';
  videoIframe.src = '';
  serverButtons.innerHTML = '';
  modalAnimeBox.classList.add('hidden');
  const modalSeriesBox = document.getElementById('modal-series-box');
  if (modalSeriesBox) modalSeriesBox.classList.add('hidden');

  modalTitle.textContent = 'Memuat Film...';
  modalSynopsis.textContent = 'Mengambil link pemutar video...';
  modalImdb.textContent = '★ 7.5';
  modalTypeBadge.textContent = 'FILM BIOSKOP';
  modalTypeBadge.style.color = '#00bb7f';

  try {
    let streamData = clientCache.movieStreams.get(slug);
    if (!streamData) {
      const res = await fetch(`${API_MOVIES}/stream/${slug}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      streamData = await res.json();
      clientCache.movieStreams.set(slug, streamData);
    }

    state.activeStreams = streamData.streams || [];
    modalTitle.textContent = streamData.title || 'Nonton Film';

    if (streamData.streams && streamData.streams.length > 0) {
      renderMovieServerButtons(streamData.streams);
      switchMovieServer(0);
    } else {
      playerLoaderText.textContent = 'Video stream tidak ditemukan.';
    }

    // Fetch Details
    fetchMovieDetails(slug);
  } catch (err) {
    console.error('Error opening movie:', err);
    modalTitle.textContent = 'Gagal Memuat Film';
    modalSynopsis.textContent = err.message;
    playerLoaderText.textContent = 'Gagal memuat film. Coba lagi dalam beberapa saat.';
  }
};

function renderMovieServerButtons(streams) {
  serverButtons.innerHTML = streams.map((s, idx) => `
    <button class="server-pill-btn ${idx === state.currentServerIndex ? 'active' : ''}" onclick="switchMovieServer(${idx})">
      ▶ ${escapeHtml(s.name || `Server ${idx + 1}`)}
    </button>
  `).join('');
}

window.switchMovieServer = function(index) {
  if (!state.activeStreams[index]) return;
  state.currentServerIndex = index;

  document.querySelectorAll('.server-pill-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', idx === index);
  });

  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Menghubungkan ke server film...';
  const targetUrl = state.activeStreams[index].url;

  directPlayerBtn.href = targetUrl;
  videoIframe.src = `/api/player-proxy?url=${encodeURIComponent(targetUrl)}`;

  videoIframe.onload = () => {
    playerLoader.style.display = 'none';
  };
  setTimeout(() => {
    playerLoader.style.display = 'none';
  }, 2500);
};

async function fetchMovieDetails(slug) {
  try {
    const res = await fetch(`${API_MOVIES}/detail/${slug}`);
    if (!res.ok) return;
    const detail = await res.json();

    modalSynopsis.textContent = detail.synopsis || 'Sinopsis belum tersedia.';
    modalImdb.textContent = detail.rating ? `★ ${detail.rating}` : '★ 7.5';
    modalQuality.textContent = detail.quality || 'HD 1080p';
    modalReleaseYear.textContent = detail.year || '2026';
    modalCast.textContent = (detail.actors || []).slice(0, 5).join(', ') || '-';
    modalDirector.textContent = (detail.directors || []).join(', ') || '-';
    modalGenres.textContent = (detail.genres || []).join(', ') || '-';
    modalCountry.textContent = (detail.countries || []).join(', ') || '-';
    modalSubtitle.textContent = 'Bahasa Indonesia';
  } catch (err) {
    console.warn('Could not fetch movie details:', err.message);
  }
}

// ==========================================
// 8. ANIME PLAYER (Samehadaku)
// ==========================================
window.openAnimePlayer = async function(slug) {
  playerModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Menghubungkan ke Server SOBATANIME...';
  videoIframe.src = '';
  serverButtons.innerHTML = '';
  modalAnimeBox.classList.remove('hidden'); // Show anime episode selector
  const modalSeriesBox = document.getElementById('modal-series-box');
  if (modalSeriesBox) modalSeriesBox.classList.add('hidden');
  modalAnimeDownloads.innerHTML = '';

  modalTitle.textContent = 'Memuat Anime...';
  modalSynopsis.textContent = 'Menghubungkan ke server streaming Samehadaku...';
  modalTypeBadge.textContent = 'ANIME SUB INDO';
  modalTypeBadge.style.color = '#00f0ff';

  // Determine if slug is an episode or series
  const isEpisode = slug.includes('-episode-');
  const animeSlug = isEpisode ? slug.replace(/-episode-.*$/i, '') : slug;

  // Render episode list in background
  loadAndRenderAnimeEpisodes(animeSlug, isEpisode ? slug : null);

  // If it's a series slug, we get first episode after detail loads
  if (!isEpisode) {
    try {
      let detail = clientCache.animeDetails.get(animeSlug);
      if (!detail) {
        const res = await fetch(`${API_ANIME}/detail/${animeSlug}`);
        detail = await res.json();
        clientCache.animeDetails.set(animeSlug, detail);
      }
      if (detail.episodes && detail.episodes.length > 0) {
        openAnimeEpisodeStream(detail.episodes[0].slug, animeSlug);
      } else {
        playerLoaderText.textContent = 'Episode belum tersedia untuk anime ini.';
      }
    } catch (err) {
      console.error('Error opening anime series:', err);
    }
  } else {
    openAnimeEpisodeStream(slug, animeSlug);
  }
};

async function openAnimeEpisodeStream(episodeSlug, animeSlug) {
  try {
    let streamData = clientCache.animeEpisodes.get(episodeSlug);
    if (!streamData) {
      const res = await fetch(`${API_ANIME}/episode/${episodeSlug}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      streamData = await res.json();
      clientCache.animeEpisodes.set(episodeSlug, streamData);
    }

    state.currentAnimeStream = streamData;
    modalTitle.textContent = streamData.title || 'Nonton Anime';

    // Navigation setup
    btnAnimePrev.disabled = !streamData.prevEpisodeSlug;
    btnAnimeNext.disabled = !streamData.nextEpisodeSlug;

    btnAnimePrev.onclick = () => streamData.prevEpisodeSlug && openAnimeEpisodeStream(streamData.prevEpisodeSlug, animeSlug);
    btnAnimeNext.onclick = () => streamData.nextEpisodeSlug && openAnimeEpisodeStream(streamData.nextEpisodeSlug, animeSlug);

    // Render Anime Server Buttons
    const streams = streamData.streams || [];
    serverButtons.innerHTML = streams.map((s, idx) => `
      <button class="server-pill-btn ${idx === state.currentServerIndex ? 'active' : ''}" onclick="switchAnimeServer(${idx})">
        ▶ ${escapeHtml(s.server)}
      </button>
    `).join('');

    if (streams.length > 0) {
      switchAnimeServer(0);
    } else {
      playerLoaderText.textContent = 'Server video belum tersedia untuk episode ini.';
    }

    // Render Anime Downloads
    renderAnimeDownloads(streamData.downloads || []);

  } catch (err) {
    console.error('Error opening anime episode:', err);
    modalTitle.textContent = 'Gagal Memuat Video Anime';
    playerLoaderText.textContent = 'Gagal menghubungkan ke server anime.';
  }
}

window.switchAnimeServer = function(index) {
  const streams = state.currentAnimeStream?.streams || [];
  if (!streams[index]) return;
  state.currentServerIndex = index;

  document.querySelectorAll('.server-pill-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', idx === index);
  });

  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Menghubungkan ke server anime...';
  const targetUrl = streams[index].url;

  directPlayerBtn.href = targetUrl;
  videoIframe.src = targetUrl;

  videoIframe.onload = () => {
    playerLoader.style.display = 'none';
  };
  setTimeout(() => {
    playerLoader.style.display = 'none';
  }, 2200);
};

async function loadAndRenderAnimeEpisodes(animeSlug, currentEpisodeSlug) {
  try {
    let detail = clientCache.animeDetails.get(animeSlug);
    if (!detail) {
      const res = await fetch(`${API_ANIME}/detail/${animeSlug}`);
      if (res.ok) {
        detail = await res.json();
        clientCache.animeDetails.set(animeSlug, detail);
      }
    }

    if (detail) {
      modalSynopsis.textContent = detail.synopsis || '';
      modalImdb.textContent = detail.score ? `★ ${detail.score}` : '★ 8.5';
      modalQuality.textContent = 'Full HD';
      modalReleaseYear.textContent = detail.metadata?.season || '2026';
      modalCast.textContent = detail.metadata?.status || 'Ongoing';
      modalDirector.textContent = detail.metadata?.studio || '-';
      modalGenres.textContent = (detail.genres || []).slice(0, 4).join(', ') || '-';
      modalCountry.textContent = detail.metadata?.country || 'Jepang';
      modalSubtitle.textContent = 'Bahasa Indonesia';

      const eps = detail.episodes || [];
      modalAnimeCount.textContent = `${eps.length} Episode`;

      modalAnimeEpScroller.innerHTML = eps.slice().reverse().map(ep => {
        const isActive = ep.slug === currentEpisodeSlug;
        const num = ep.episodeNum || ep.title.replace(/\D/g, '') || '?';
        return `
          <button class="ep-tile-btn ${isActive ? 'active' : ''}" onclick="openAnimeEpisodeStream('${ep.slug}', '${animeSlug}')" title="${escapeHtml(ep.title)}">
            Ep ${num}
          </button>
        `;
      }).join('');
    }
  } catch (err) {
    console.warn('Could not render anime episode list:', err.message);
  }
}

function renderAnimeDownloads(downloads) {
  if (!downloads.length) {
    modalAnimeDownloads.classList.add('hidden');
    return;
  }
  modalAnimeDownloads.classList.remove('hidden');
  modalAnimeDownloads.innerHTML = `
    <h5 style="color:#ffffff; font-size:0.85rem; margin-bottom:8px;">📥 Download Episode Ini:</h5>
    ${downloads.map(d => `
      <div class="download-row">
        <span class="download-res">${escapeHtml(d.quality || d.format)}</span>
        <div class="download-links-group">
          ${(d.links || []).map(l => `
            <a class="btn-download-link" href="${l.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.provider)}</a>
          `).join('')}
        </div>
      </div>
    `).join('')}
  `;
}

// ==========================================
// 8b. TV SERIES & DRAMA PLAYER (NontonDrama)
// ==========================================
window.openSeriesPlayer = async function(seriesSlug, requestedEpisodeSlug = '') {
  playerModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Memuat data serial TV & drama...';
  videoIframe.src = '';
  serverButtons.innerHTML = '';
  modalAnimeBox.classList.add('hidden');

  const modalSeriesBox = document.getElementById('modal-series-box');
  if (modalSeriesBox) modalSeriesBox.classList.remove('hidden');

  modalTitle.textContent = 'Memuat Series...';
  modalSynopsis.textContent = 'Mengambil daftar episode dan musim...';
  modalTypeBadge.textContent = 'TV SERIES SUB INDO';
  modalTypeBadge.style.color = '#10b981';

  try {
    const res = await fetch(`${API_SERIES}/detail/${seriesSlug}`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const detail = await res.json();
    state.currentSeriesData = detail;

    modalTitle.textContent = detail.title || 'Nonton TV Series';
    modalSynopsis.textContent = detail.synopsis || 'Sinopsis belum tersedia.';
    modalImdb.textContent = detail.rating ? `★ ${detail.rating}` : '★ 8.0';
    modalQuality.textContent = 'HD 1080p';
    modalReleaseYear.textContent = detail.year || '2026';
    modalCast.textContent = '-';
    modalDirector.textContent = 'Original Series';
    modalGenres.textContent = (detail.genres || []).join(', ') || 'Drama';
    modalCountry.textContent = 'TV Show';
    modalSubtitle.textContent = 'Bahasa Indonesia';

    const seasonSelect = document.getElementById('series-season-select');
    const seasons = detail.seasons || {};
    const seasonKeys = Object.keys(seasons).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

    if (seasonSelect) {
      seasonSelect.innerHTML = seasonKeys.map(sNum => `
        <option value="${sNum}">Season ${sNum} (${seasons[sNum]?.length || 0} Episode)</option>
      `).join('');

      seasonSelect.onchange = (e) => {
        const selectedSeason = e.target.value;
        state.currentSeriesSeason = selectedSeason;
        renderSeriesEpisodeButtons(selectedSeason);
      };
    }

    let targetEp = requestedEpisodeSlug;
    if (!targetEp) {
      if (seasonKeys.length > 0 && seasons[seasonKeys[0]].length > 0) {
        targetEp = seasons[seasonKeys[0]][0].slug;
      } else if (detail.firstEpisodeSlug) {
        targetEp = detail.firstEpisodeSlug;
      }
    }

    const defaultSeason = seasonKeys[0] || '1';
    state.currentSeriesSeason = defaultSeason;
    if (seasonSelect) seasonSelect.value = defaultSeason;
    renderSeriesEpisodeButtons(defaultSeason, targetEp);

    if (targetEp) {
      playSeriesEpisode(targetEp);
    } else {
      playerLoaderText.textContent = 'Belum ada episode yang tersedia.';
    }
  } catch (err) {
    console.error('Error opening series:', err);
    modalTitle.textContent = 'Gagal Memuat Series';
    modalSynopsis.textContent = err.message;
    playerLoaderText.textContent = 'Gagal memuat series. Coba lagi dalam beberapa saat.';
  }
};

function renderSeriesEpisodeButtons(seasonNum, activeSlug = '') {
  const scroller = document.getElementById('modal-series-ep-scroller');
  const countEl = document.getElementById('modal-series-count');
  if (!scroller || !state.currentSeriesData) return;

  const episodes = state.currentSeriesData.seasons?.[seasonNum] || [];
  if (countEl) countEl.textContent = `${episodes.length} Episode`;

  if (!episodes.length) {
    scroller.innerHTML = `<p style="color:var(--text-muted);font-size:0.85rem;padding:8px;">Tidak ada episode pada season ini.</p>`;
    return;
  }

  scroller.innerHTML = episodes.map(ep => {
    const isAct = activeSlug && ep.slug === activeSlug;
    return `
      <button class="series-ep-btn ${isAct ? 'active' : ''}" data-slug="${ep.slug}" onclick="playSeriesEpisode('${ep.slug}')">
        EPS ${ep.episode_no}
      </button>
    `;
  }).join('');
}

window.playSeriesEpisode = async function(epSlug) {
  state.currentSeriesEpisodeSlug = epSlug;

  document.querySelectorAll('.series-ep-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.slug === epSlug);
  });

  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Memuat pemutar episode series...';

  try {
    const res = await fetch(`${API_SERIES}/episode/${epSlug}`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();

    state.activeStreams = data.streams || [];
    if (data.downloadUrl) {
      modalDownloadBtn.href = data.downloadUrl;
      modalDownloadBtn.style.display = 'inline-flex';
    }

    if (data.streams && data.streams.length > 0) {
      renderSeriesServerButtons(data.streams);
      switchSeriesServer(0);
    } else {
      playerLoaderText.textContent = 'Video stream belum tersedia untuk episode ini.';
    }
  } catch (err) {
    console.error('Error playing series episode:', err);
    playerLoaderText.textContent = `Gagal memuat episode: ${err.message}`;
  }
};

function renderSeriesServerButtons(streams) {
  serverButtons.innerHTML = streams.map((s, idx) => `
    <button class="server-pill-btn ${idx === state.currentServerIndex ? 'active' : ''}" onclick="switchSeriesServer(${idx})">
      ▶ ${escapeHtml(s.server || `Server ${idx + 1}`)}
    </button>
  `).join('');
}

window.switchSeriesServer = function(index) {
  if (!state.activeStreams[index]) return;
  state.currentServerIndex = index;

  document.querySelectorAll('.server-pill-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', idx === index);
  });

  playerLoader.style.display = 'flex';
  playerLoaderText.textContent = 'Menghubungkan ke pemutar video...';
  const target = state.activeStreams[index];

  directPlayerBtn.href = target.rawUrl || target.url;
  videoIframe.src = target.url;

  videoIframe.onload = () => {
    playerLoader.style.display = 'none';
  };
  setTimeout(() => {
    playerLoader.style.display = 'none';
  }, 2500);
};

window.loadSeriesGrid = async function(title, url) {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('idlix-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = title;
  renderGridSkeletons(12);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    const list = data.results || [];
    if (!list.length) {
      gridViewContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 70px 20px;">
          <div style="font-size: 3rem; margin-bottom: 12px;">📺</div>
          <h3 style="color:#ffffff;">Tidak ada series yang ditemukan.</h3>
        </div>
      `;
      return;
    }
    gridViewContainer.innerHTML = list.map(item => createSeriesCardHtml(item)).join('');
  } catch (err) {
    gridViewContainer.innerHTML = `<p style="color:red;padding:20px;">Gagal memuat katalog series: ${err.message}</p>`;
  }
};

// 9. Modal Window Events
function setupModalEvents() {
  modalCloseBtn.addEventListener('click', closePlayerModal);
  playerModal.addEventListener('click', (e) => {
    if (e.target === playerModal) closePlayerModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !playerModal.classList.contains('hidden')) {
      closePlayerModal();
    }
  });
}

function closePlayerModal() {
  playerModal.classList.add('hidden');
  document.body.style.overflow = '';
  videoIframe.src = '';
  state.activeStreams = [];
  state.currentAnimeStream = null;
  state.currentSeriesData = null;
  const modalSeriesBox = document.getElementById('modal-series-box');
  if (modalSeriesBox) modalSeriesBox.classList.add('hidden');
}

// 10. Surprise Me (Unified Shuffle 🎲)
function setupShuffleEvents() {
  const triggerShuffle = () => {
    const overlay = document.getElementById('shuffle-overlay');
    const preview = document.getElementById('shuffle-movie-preview');
    const status = document.getElementById('shuffle-status');

    overlay.classList.remove('hidden');
    preview.textContent = 'Mengocok katalog Film, Anime & Series...';
    status.textContent = 'Mencari tayangan dengan rating tertinggi...';

    // Fetch popular movies, anime, and series in parallel
    Promise.all([
      fetch(`${API_MOVIES}/popular?page=1`).then(r => r.json()).catch(() => ({ results: [] })),
      fetch(`${API_ANIME}/popular`).then(r => r.json()).catch(() => ({ results: [] })),
      fetch(`${API_SERIES}/popular?page=1`).then(r => r.json()).catch(() => ({ results: [] })),
    ]).then(([movieData, animeData, seriesData]) => {
      const combined = [
        ...(movieData.results || []).map(m => ({ ...m, type: 'movie' })),
        ...(animeData.results || []).map(a => ({ ...a, type: 'anime' })),
        ...(seriesData.results || []).map(s => ({ ...s, type: 'series' })),
      ];

      if (!combined.length) throw new Error('Katalog kosong');

      let count = 0;
      const interval = setInterval(() => {
        const temp = combined[Math.floor(Math.random() * combined.length)];
        const icon = temp.type === 'anime' ? '⚡' : (temp.type === 'series' ? '📺' : '🎬');
        preview.textContent = `${icon} ${temp.title}`;
        count++;

        if (count >= 10) {
          clearInterval(interval);
          const winner = combined[Math.floor(Math.random() * combined.length)];
          preview.textContent = `🎉 ${winner.title}!`;
          status.textContent = 'Tayangan ditemukan! Membuka pemutar video...';

          setTimeout(() => {
            overlay.classList.add('hidden');
            if (winner.type === 'anime') openAnimePlayer(winner.slug);
            else if (winner.type === 'series') openSeriesPlayer(winner.slug);
            else openMoviePlayer(winner.slug);
            showToast(`🎲 Memutar tayangan pilihan: <strong>${winner.title}</strong>`);
          }, 650);
        }
      }, 110);

    }).catch(err => {
      console.error('Shuffle error:', err);
      preview.textContent = 'Gagal mengacak tayangan';
      setTimeout(() => overlay.classList.add('hidden'), 1200);
    });
  };

  if (navShuffleBtn) navShuffleBtn.onclick = (e) => { e.preventDefault(); triggerShuffle(); };
  if (heroShuffleBtn) heroShuffleBtn.onclick = (e) => { e.preventDefault(); triggerShuffle(); };
}

// 11. Unified Search Execution
async function performUnifiedSearch(query) {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('idlix-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = `Hasil Pencarian: "${query}"`;
  renderGridSkeletons(12);

  try {
    // Search movies, anime, and series in parallel
    const [movieRes, animeRes, seriesRes] = await Promise.all([
      fetch(`${API_MOVIES}/search?q=${encodeURIComponent(query)}&page=1`).then(r => r.json()).catch(() => ({ results: [] })),
      fetch(`${API_ANIME}/search?q=${encodeURIComponent(query)}&page=1`).then(r => r.json()).catch(() => ({ results: [] })),
      fetch(`${API_SERIES}/search?q=${encodeURIComponent(query)}&page=1`).then(r => r.json()).catch(() => ({ results: [] })),
    ]);

    const movies = (movieRes.results || []).map(m => createMovieCardHtml(m));
    const animes = (animeRes.results || []).map(a => createAnimeCardHtml(a));
    const series = (seriesRes.results || []).map(s => createSeriesCardHtml(s));
    const combinedHtml = [...series, ...animes, ...movies];

    if (!combinedHtml.length) {
      gridViewContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 80px 20px;">
          <div style="font-size: 3rem; margin-bottom: 12px;">🔍</div>
          <h3 style="color:#ffffff; margin-bottom: 8px;">Tidak Ada Tayangan Ditemukan</h3>
          <p style="color:var(--text-muted);">Coba gunakan kata kunci lain seperti "Reacher", "One Piece", "Avatar", atau "Squid Game".</p>
        </div>
      `;
      return;
    }

    gridViewContainer.innerHTML = combinedHtml.join('');
  } catch (err) {
    console.error('Search error:', err);
    gridViewContainer.innerHTML = `<p style="color:red;padding:20px;">Gagal memuat pencarian: ${err.message}</p>`;
  }
}

// 12. Grid Loaders
window.loadCategoryGrid = async function(title, url) {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('idlix-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = title;
  renderGridSkeletons(12);

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Status ${res.status}`);
    }
    const data = await res.json();
    const list = data.results || [];
    if (!list.length) {
      gridViewContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 70px 20px;">
          <div style="font-size: 3rem; margin-bottom: 12px;">🎬</div>
          <h3 style="color:#ffffff;">Tidak ada film yang ditemukan.</h3>
        </div>
      `;
      return;
    }
    gridViewContainer.innerHTML = list.map(item => createMovieCardHtml(item)).join('');
  } catch (err) {
    gridViewContainer.innerHTML = `<p style="color:red;padding:20px;">Gagal memuat katalog film: ${err.message}</p>`;
  }
};

window.loadAnimeGrid = async function(title, url) {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('idlix-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = title;
  renderGridSkeletons(12);

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Status ${res.status}`);
    }
    const data = await res.json();
    const list = data.results || [];
    if (!list.length) {
      gridViewContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 70px 20px;">
          <div style="font-size: 3rem; margin-bottom: 12px;">📺</div>
          <h3 style="color:#ffffff;">Tidak ada anime yang ditemukan.</h3>
        </div>
      `;
      return;
    }
    gridViewContainer.innerHTML = list.map(item => createAnimeCardHtml(item)).join('');
  } catch (err) {
    gridViewContainer.innerHTML = `<p style="color:red;padding:20px;">Gagal memuat katalog anime: ${err.message}</p>`;
  }
};

function renderGridSkeletons(count) {
  gridViewContainer.innerHTML = Array(count).fill(0).map(() => `
    <div class="cine-card-skeleton" style="height:320px;"></div>
  `).join('');
}

// 13. Watchlist Bookmark Logic
window.toggleWatchlist = function(btn, title, slug, poster, type = 'movie') {
  const idx = state.watchlist.findIndex(w => w.slug === slug);
  if (idx > -1) {
    state.watchlist.splice(idx, 1);
    btn.classList.remove('active');
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
    showToast(`Dihapus dari Daftar Tontonan`);
  } else {
    state.watchlist.unshift({ title, slug, poster, type });
    btn.classList.add('active');
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    showToast(`Disimpan ke Watchlist: <strong>${title}</strong>`);
  }
  localStorage.setItem('sobat_unified_watchlist', JSON.stringify(state.watchlist));
  updateWatchlistBadge();
};

function updateWatchlistBadge() {
  if (watchlistCountEl) {
    watchlistCountEl.textContent = state.watchlist.length;
  }
}

function openWatchlistView() {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('idlix-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = `Daftar Tontonan Saya (${state.watchlist.length})`;

  if (state.watchlist.length === 0) {
    gridViewContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 70px 20px;">
        <div style="font-size: 3rem; margin-bottom: 12px;">🔖</div>
        <h3 style="color:#ffffff; margin-bottom: 8px;">Daftar Tontonan Masih Kosong</h3>
        <p style="color:var(--text-muted);">Klik tombol '+' pada film atau anime favorit untuk menyimpannya di sini.</p>
      </div>
    `;
    return;
  }

  gridViewContainer.innerHTML = state.watchlist.map(item => {
    if (item.type === 'anime') return createAnimeCardHtml(item);
    return createMovieCardHtml(item);
  }).join('');
}

// 14. Carousel Scroll Helper
window.scrollRow = function(rowId, direction) {
  const row = document.getElementById(rowId);
  if (!row) return;
  const scrollAmount = row.clientWidth * 0.75 * direction;
  row.scrollBy({ left: scrollAmount, behavior: 'smooth' });
};

// Toast
let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById('netflix-toast');
  if (!toast) return;
  toast.innerHTML = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

// Utilities
function escapeHtml(text) {
  if (!text) return '';
  return text.replace(/[&<>"']/g, function(m) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }[m];
  });
}
