// CineFlix - Netflix Experience Client Application
const API_BASE = '/api/movies';

// Application State
const state = {
  activeView: 'home', // 'home' or 'grid'
  featuredMovie: null,
  activeStreams: [],
  currentServerIndex: 0,
};

// DOM Elements
const netflixNav = document.getElementById('netflix-nav');
const brandLogo = document.getElementById('brand-logo');
const searchTrigger = document.getElementById('search-trigger');
const netflixSearch = document.getElementById('netflix-search');
const searchInput = document.getElementById('netflix-search-input');
const searchClose = document.getElementById('search-close');

// Billboard Elements
const billboardBackdrop = document.getElementById('billboard-backdrop');
const billboardTitle = document.getElementById('billboard-title');
const billboardSynopsis = document.getElementById('billboard-synopsis');
const billboardYear = document.getElementById('billboard-year');
const billboardDuration = document.getElementById('billboard-duration');
const billboardRating = document.getElementById('billboard-rating');
const billboardPlayBtn = document.getElementById('billboard-play-btn');
const billboardInfoBtn = document.getElementById('billboard-info-btn');

// View Containers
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
const serverButtons = document.getElementById('server-buttons');
const directPlayerBtn = document.getElementById('direct-player-btn');
const modalTitle = document.getElementById('modal-title');
const modalSynopsis = document.getElementById('modal-synopsis');
const modalCast = document.getElementById('modal-cast');
const modalDirector = document.getElementById('modal-director');
const modalGenres = document.getElementById('modal-genres');
const modalCountry = document.getElementById('modal-country');
const modalSubtitle = document.getElementById('modal-subtitle');
const modalImdb = document.getElementById('modal-imdb');
const modalReleaseYear = document.getElementById('modal-release-year');
const modalAge = document.getElementById('modal-age');
const modalTrailerBtn = document.getElementById('modal-trailer-btn');
const modalDownloadBtn = document.getElementById('modal-download-btn');

// Initialize on Load
document.addEventListener('DOMContentLoaded', () => {
  setupNavbar();
  setupSearch();
  setupNavButtons();
  setupModalEvents();
  loadAllNetflixRows();
});

// 1. Navbar Scroll Effect
function setupNavbar() {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 40) {
      netflixNav.classList.add('scrolled');
    } else {
      netflixNav.classList.remove('scrolled');
    }
  });

  brandLogo.addEventListener('click', (e) => {
    e.preventDefault();
    switchToHomeView();
  });
}

// 2. Search Box Interactions
function setupSearch() {
  searchTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (netflixSearch.classList.contains('active') && !searchInput.value.trim()) {
      netflixSearch.classList.remove('active');
    } else {
      netflixSearch.classList.add('active');
      searchInput.focus();
    }
  });

  // Ensure active class when input is focused
  searchInput.addEventListener('focus', () => {
    netflixSearch.classList.add('active');
  });

  // Close search bar on outside click if input is empty
  document.addEventListener('click', (e) => {
    if (!netflixSearch.contains(e.target) && !searchInput.value.trim()) {
      netflixSearch.classList.remove('active');
      searchClose.classList.add('hidden');
    }
  });

  let searchTimeout = null;
  searchInput.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    searchClose.classList.toggle('hidden', !val);

    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      if (val.length >= 2) {
        performSearch(val);
      } else if (val.length === 0) {
        switchToHomeView();
      }
    }, 450);
  });

  searchClose.addEventListener('click', (e) => {
    e.stopPropagation();
    searchInput.value = '';
    searchClose.classList.add('hidden');
    netflixSearch.classList.remove('active');
    switchToHomeView();
  });

  btnBackHome.addEventListener('click', () => {
    switchToHomeView();
  });
}

// 3. Navigation Menu (Filter Categories)
function setupNavButtons() {
  const menuButtons = document.querySelectorAll('.nav-item');
  menuButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      menuButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const tab = btn.dataset.tab;
      if (tab === 'home') {
        switchToHomeView();
      } else if (tab === 'latest') {
        loadCategoryGrid('Film Rilis Terbaru', `${API_BASE}/latest?page=1`);
      } else if (tab === 'popular') {
        loadCategoryGrid('Film Populer & Trending', `${API_BASE}/popular?page=1`);
      } else {
        loadCategoryGrid(`Film Kategori: ${capitalize(tab)}`, `${API_BASE}/genre/${tab}?page=1`);
      }
    });
  });
}

function switchToHomeView() {
  state.activeView = 'home';
  mainRowsContainer.classList.remove('hidden');
  document.getElementById('billboard-hero').classList.remove('hidden');
  gridViewSection.classList.add('hidden');

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === 'home');
  });

  searchInput.value = '';
  searchClose.classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 4. Load Netflix Rows (Homepage Carousels)
async function loadAllNetflixRows() {
  // Render skeletons for each row first
  renderRowSkeletons('row-latest');
  renderRowSkeletons('row-popular');
  renderRowSkeletons('row-action');
  renderRowSkeletons('row-horror');
  renderRowSkeletons('row-comedy');

  try {
    // 1. Fetch Latest
    fetch(`${API_BASE}/latest?page=1`)
      .then(r => r.json())
      .then(data => {
        const movies = data.results || [];
        renderMovieRow('row-latest', movies);
        if (movies.length > 0 && !state.featuredMovie) {
          setBillboardHero(movies[0]);
        }
      })
      .catch(console.error);

    // 2. Fetch Popular
    fetch(`${API_BASE}/popular?page=1`)
      .then(r => r.json())
      .then(data => {
        const movies = data.results || [];
        renderMovieRow('row-popular', movies);
        if (!state.featuredMovie && movies.length > 0) {
          setBillboardHero(movies[0]);
        }
      })
      .catch(console.error);

    // 3. Fetch Action
    fetch(`${API_BASE}/genre/action?page=1`)
      .then(r => r.json())
      .then(data => renderMovieRow('row-action', data.results || []))
      .catch(console.error);

    // 4. Fetch Horror
    fetch(`${API_BASE}/genre/horror?page=1`)
      .then(r => r.json())
      .then(data => renderMovieRow('row-horror', data.results || []))
      .catch(console.error);

    // 5. Fetch Comedy
    fetch(`${API_BASE}/genre/comedy?page=1`)
      .then(r => r.json())
      .then(data => renderMovieRow('row-comedy', data.results || []))
      .catch(console.error);

  } catch (err) {
    console.error('Error loading rows:', err);
  }
}

function renderRowSkeletons(rowId) {
  const container = document.getElementById(rowId);
  if (!container) return;
  container.innerHTML = Array(8).fill(0).map(() => `
    <div class="netflix-skeleton"></div>
  `).join('');
}

function renderMovieRow(rowId, movies) {
  const container = document.getElementById(rowId);
  if (!container) return;

  if (!movies || movies.length === 0) {
    container.innerHTML = `<p style="color:#666;padding:20px;">Data film sedang tidak tersedia.</p>`;
    return;
  }

  container.innerHTML = movies.map(movie => createNetflixCardHtml(movie)).join('');
}

function createNetflixCardHtml(movie) {
  const poster = movie.poster || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" fill="%231a1a1a"><rect width="200" height="300"/><text x="50%" y="50%" fill="%23555" text-anchor="middle">No Image</text></svg>';
  const genres = Array.isArray(movie.genres) && movie.genres.length ? movie.genres.slice(0, 2) : ['Film', 'HD'];
  const genreText = genres.join(' &bull; ');
  const match = 95 + Math.floor(Math.abs(hashCode(movie.title || 'movie')) % 5);

  return `
    <div class="cine-card" onclick="openNetflixModal('${movie.slug}')" title="${escapeHtml(movie.title)}">
      <div class="cine-poster-wrapper">
        <img class="cine-poster" src="${poster}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=\\'http://www.w3.org/2000/svg\\' width=\\'200\\' height=\\'300\\' fill=\\'%231a1a1a\\'><rect width=\\'200\\' height=\\'300\\'/><text x=\\'50%\\' y=\\'50%\\' fill=\\'%23555\\' text-anchor=\\'middle\\'>No Poster</text></svg>'">

        <!-- Top Badges -->
        <div class="cine-badges">
          ${movie.rating ? `<span class="badge-imdb">★ ${movie.rating}</span>` : '<span></span>'}
          ${movie.quality ? `<span class="badge-quality">${movie.quality}</span>` : ''}
        </div>

        <!-- Default Card Info (Bottom Title on unhovered card) -->
        <div class="cine-card-info-default">
          <div class="cine-title-default">${escapeHtml(movie.title)}</div>
          <div class="cine-sub-default">${movie.year || '2026'} &bull; ${genreText}</div>
        </div>

        <!-- Hover Reveal Overlay (Sits perfectly inside the card, never stretches) -->
        <div class="cine-hover-overlay">
          <div class="cine-hover-play">
            <div class="play-icon-bubble">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
            </div>
          </div>

          <div class="cine-hover-details">
            <div class="cine-hover-title">${escapeHtml(movie.title)}</div>
            
            <div class="cine-hover-meta">
              <span class="cine-match">${match}% Cocok</span>
              <span class="cine-pill">${movie.quality || 'HD'}</span>
              <span class="cine-year">${movie.year || '2026'}</span>
            </div>

            <div class="cine-hover-genres">${genreText}</div>

            <div class="cine-hover-actions">
              <button class="cine-btn-watch" onclick="event.stopPropagation(); openNetflixModal('${movie.slug}')">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                Putar
              </button>
              <button class="cine-btn-circle" title="Tambah ke Daftar Saya" onclick="event.stopPropagation(); toggleWatchlist(this, '${escapeHtml(movie.title)}')">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Watchlist & Like button interactions
window.toggleWatchlist = function(btn, title) {
  const isAdded = btn.classList.toggle('active');
  if (isAdded) {
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    showNetflixToast(`🎬 <strong>${title}</strong> ditambahkan ke Daftar Saya`);
  } else {
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
    showNetflixToast(`Dihapus dari Daftar Saya`);
  }
};

window.toggleLike = function(btn) {
  const isLiked = btn.classList.toggle('liked');
  if (isLiked) {
    showNetflixToast(`👍 Anda menyukai film ini`);
  }
};

let toastTimer = null;
function showNetflixToast(message) {
  const toast = document.getElementById('netflix-toast');
  if (!toast) return;
  toast.innerHTML = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2600);
}

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

// 5. Billboard Hero Setup
function setBillboardHero(movie) {
  state.featuredMovie = movie;
  billboardTitle.textContent = movie.title || 'Film Pilihan';
  billboardSynopsis.textContent = `Saksikan aksi seru dalam ${movie.title} (${movie.year || '2026'}). Streaming film kualitas ${movie.quality || 'HD'} dengan subtitle Indonesia lengkap di CineFlix.`;
  billboardYear.textContent = movie.year || '2026';
  billboardRating.textContent = '17+';
  billboardDuration.textContent = movie.duration || '2j 15m';

  if (movie.poster) {
    billboardBackdrop.style.backgroundImage = `url('${movie.poster}')`;
  }

  billboardPlayBtn.onclick = () => openNetflixModal(movie.slug);
  billboardInfoBtn.onclick = () => openNetflixModal(movie.slug);
}

// 6. Smooth Row Scrolling Function (Left / Right Arrow)
window.scrollRow = function(rowId, direction) {
  const container = document.getElementById(rowId);
  if (!container) return;
  const scrollAmount = container.clientWidth * 0.75 * direction;
  container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
};

// 7. Search & Grid View Logic
async function performSearch(query) {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('billboard-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = `Hasil Pencarian: "${query}"`;
  gridViewContainer.innerHTML = Array(12).fill(0).map(() => `
    <div class="netflix-skeleton" style="width:100%;height:270px;"></div>
  `).join('');

  try {
    const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}&page=1`);
    const data = await res.json();
    const results = data.results || [];

    if (results.length === 0) {
      gridViewContainer.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 80px 20px;">
          <div style="font-size: 3rem; margin-bottom: 12px;">🔍</div>
          <h3 style="color:#fff; margin-bottom: 8px;">Tidak Ada Film yang Cocok</h3>
          <p style="color:#808080;">Coba gunakan judul film yang berbeda atau pilih kategori di menu navigasi.</p>
        </div>
      `;
      return;
    }

    gridViewContainer.innerHTML = results.map(movie => createNetflixCardHtml(movie)).join('');
  } catch (err) {
    console.error('Search error:', err);
    gridViewContainer.innerHTML = `<p style="color:red;padding:20px;">Gagal memuat pencarian: ${err.message}</p>`;
  }
}

async function loadCategoryGrid(title, url) {
  state.activeView = 'grid';
  mainRowsContainer.classList.add('hidden');
  document.getElementById('billboard-hero').classList.add('hidden');
  gridViewSection.classList.remove('hidden');

  gridTitle.textContent = title;
  gridViewContainer.innerHTML = Array(12).fill(0).map(() => `
    <div class="netflix-skeleton" style="width:100%;height:270px;"></div>
  `).join('');

  try {
    const res = await fetch(url);
    const data = await res.json();
    const results = data.results || [];

    if (results.length === 0) {
      gridViewContainer.innerHTML = `<p style="color:#808080;padding:20px;">Kategori ini sedang kosong.</p>`;
      return;
    }

    gridViewContainer.innerHTML = results.map(movie => createNetflixCardHtml(movie)).join('');
  } catch (err) {
    console.error('Category error:', err);
    gridViewContainer.innerHTML = `<p style="color:red;padding:20px;">Gagal memuat kategori: ${err.message}</p>`;
  }
}

// 8. Netflix Detail & Streaming Modal
function setupModalEvents() {
  modalCloseBtn.addEventListener('click', closeNetflixModal);
  playerModal.addEventListener('click', (e) => {
    if (e.target === playerModal) closeNetflixModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !playerModal.classList.contains('hidden')) {
      closeNetflixModal();
    }
  });
}

window.openNetflixModal = async function(slug) {
  if (!slug) return;

  // Open modal in loading state
  playerModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  playerLoader.style.display = 'flex';
  videoIframe.src = '';

  modalTitle.textContent = 'Memuat Film...';
  modalSynopsis.textContent = 'Mengambil data sinopsis dan server pemutar dari CineFlix...';
  serverButtons.innerHTML = '';
  modalCast.textContent = '-';
  modalDirector.textContent = '-';
  modalGenres.textContent = '-';
  modalCountry.textContent = '-';
  modalSubtitle.textContent = '-';
  modalImdb.textContent = '★ -';
  modalReleaseYear.textContent = '2026';
  modalTrailerBtn.style.display = 'none';
  modalDownloadBtn.style.display = 'none';

  try {
    const res = await fetch(`${API_BASE}/detail/${slug}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const movie = await res.json();

    // Populate Netflix Modal Info
    modalTitle.textContent = movie.title || 'Nonton Film';
    modalSynopsis.textContent = movie.synopsis || 'Sinopsis film belum tersedia.';
    modalCast.textContent = (movie.metadata?.cast || []).slice(0, 5).join(', ') || '-';
    modalDirector.textContent = (movie.metadata?.director || []).join(', ') || '-';
    modalGenres.textContent = (movie.genres || []).join(', ') || '-';
    modalCountry.textContent = (movie.countries || []).join(', ') || '-';
    modalSubtitle.textContent = movie.metadata?.subtitle || 'Indonesia (Indo)';
    modalImdb.textContent = movie.metadata?.votes ? `★ ${movie.metadata.votes} Votes` : '★ 8.5';
    modalReleaseYear.textContent = movie.metadata?.release || '2026';

    // Trailer & Download buttons
    if (movie.trailerUrl) {
      modalTrailerBtn.href = movie.trailerUrl;
      modalTrailerBtn.style.display = 'inline-flex';
    }
    if (movie.downloadUrl) {
      modalDownloadBtn.href = movie.downloadUrl;
      modalDownloadBtn.style.display = 'inline-flex';
    }

    // Streaming Servers
    state.activeStreams = movie.streams || [];
    if (state.activeStreams.length > 0) {
      renderServerPills();
      switchNetflixServer(0);
    } else {
      playerLoader.innerHTML = `<span>Server video belum tersedia untuk judul ini.</span>`;
    }
  } catch (err) {
    console.error('Error fetching detail:', err);
    modalTitle.textContent = 'Gagal Memuat Detail Film';
    modalSynopsis.textContent = err.message;
    playerLoader.innerHTML = `<span>Gagal menghubungkan ke server video.</span>`;
  }
};

function renderServerPills() {
  serverButtons.innerHTML = state.activeStreams.map((stream, idx) => `
    <button class="netflix-server-pill ${idx === state.currentServerIndex ? 'active' : ''}" onclick="switchNetflixServer(${idx})">
      ▶ ${escapeHtml(stream.server)}
    </button>
  `).join('');
}

window.switchNetflixServer = function(index) {
  if (!state.activeStreams[index]) return;
  state.currentServerIndex = index;

  document.querySelectorAll('.netflix-server-pill').forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
  });

  playerLoader.style.display = 'flex';
  const targetUrl = state.activeStreams[index].url;
  const proxyUrl = `/api/player-proxy?url=${encodeURIComponent(targetUrl)}`;

  // Set proxied stream to iframe to bypass CSP & X-Frame-Options
  videoIframe.src = proxyUrl;

  // Update Direct Tab Button
  if (directPlayerBtn) {
    directPlayerBtn.href = proxyUrl;
  }

  videoIframe.onload = () => {
    playerLoader.style.display = 'none';
  };

  setTimeout(() => {
    playerLoader.style.display = 'none';
  }, 2500);
};

function closeNetflixModal() {
  playerModal.classList.add('hidden');
  document.body.style.overflow = '';
  videoIframe.src = '';
  state.activeStreams = [];
}

// Utilities
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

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
