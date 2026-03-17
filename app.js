const API_BASE = 'https://transport-backend-yaev.onrender.com/api/departures';

const favourites = [
  { id: 'barkpad-station-noord', label: 'Station Noord' },
  { id: 'barkpad-34-noorderpark', label: 'Noorderpark' },
  { id: 'barkpad-36-sloterdijk', label: 'Sloterdijk' },
  { id: 'barkpad-all', label: 'All' }
];

const DEFAULT_FAVOURITE = 'barkpad-station-noord';

let currentFavourite = getInitialFavourite();

function getInitialFavourite() {
  const saved = localStorage.getItem('favouriteId');
  const isValid = favourites.some((fav) => fav.id === saved);
  return isValid ? saved : DEFAULT_FAVOURITE;
}
let installPromptEvent = null;
let refreshTimer = null;
let lastSuccessfulData = null;

const elements = {
  title: document.getElementById('app-title'),
  heroLine: document.getElementById('hero-heading'),
  heroDestination: document.getElementById('hero-destination'),
  heroMeta: document.getElementById('hero-meta'),
  heroMinutes: document.getElementById('hero-minutes'),
  updatedAt: document.getElementById('updated-at'),
  statusMessage: document.getElementById('status-message'),
  departuresList: document.getElementById('departures-list'),
  favouriteTabs: document.getElementById('favourite-tabs'),
  refreshButton: document.getElementById('refresh-button'),
  installButton: document.getElementById('install-button')
};

init();

function init() {
  renderTabs();
  bindEvents();
  loadDepartures();
  startAutoRefresh();
  registerServiceWorker();
}

function bindEvents() {
  elements.refreshButton.addEventListener('click', () => {
    loadDepartures(true);
  });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPromptEvent = event;
    elements.installButton.classList.remove('hidden');
  });

  elements.installButton.addEventListener('click', async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    installPromptEvent = null;
    elements.installButton.classList.add('hidden');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      loadDepartures(true);
    }
  });
}
async function loadDepartures(force = false, showLoading = true) {
  if (showLoading) {
    setLoadingState();
  }

  try {
    const response = await fetch(`${API_BASE}/${currentFavourite}`, {
      cache: force ? 'reload' : 'default'
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    lastSuccessfulData = data;
    renderDepartures(data);
  } catch (error) {
    renderError(error);
  }
}
async function loadDepartures(force = false, showLoading = true) {
  if (showLoading) {
    setLoadingState();
  }

  try {
    const response = await fetch(`${API_BASE}/${currentFavourite}`, {
      cache: force ? 'reload' : 'default'
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    lastSuccessfulData = data;
    renderDepartures(data);
  } catch (error) {
    renderError(error);
  }
}

function renderTabs() {
  elements.favouriteTabs.innerHTML = '';

  favourites.forEach((fav) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `tab-button ${fav.id === currentFavourite ? 'active' : ''}`;
    button.textContent = fav.label;
    button.setAttribute('aria-pressed', fav.id === currentFavourite ? 'true' : 'false');

    button.addEventListener('click', () => {
      currentFavourite = fav.id;
      localStorage.setItem('favouriteId', currentFavourite);
      renderTabs();
      loadDepartures(true);
    });

    elements.favouriteTabs.appendChild(button);
  });
}



async function loadDepartures(force = false) {
  setLoadingState();

  try {
    const response = await fetch(`${API_BASE}/${currentFavourite}`, {
      cache: force ? 'reload' : 'default'
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    lastSuccessfulData = data;
    renderDepartures(data);
  } catch (error) {
    renderError(error);
  }
}

function renderDepartures(data) {
  const departures = Array.isArray(data.departures) ? data.departures : [];

  elements.title.textContent = data.stopName || 'Amsterdam Departures';
  elements.updatedAt.textContent = `Updated ${formatUpdatedAt(data.updatedAt)}`;
  elements.statusMessage.textContent = departures.length
    ? 'Live departures loaded.'
    : 'No departures found right now.';

  elements.departuresList.innerHTML = '';

  if (!departures.length) {
    elements.heroLine.textContent = 'No departures';
    elements.heroDestination.textContent = 'Try another favourite';
    elements.heroMeta.textContent = 'No live departures available right now.';
    elements.heroMinutes.textContent = '--';
    return;
  }

  const first = departures[0];
  elements.heroLine.textContent = `Bus ${first.line || '—'}`;
  elements.heroDestination.textContent = first.destination || 'Unknown destination';
  elements.heroMeta.textContent = getHeroMeta(first);
  elements.heroMinutes.textContent = formatMinutes(first.minutesUntil);

  departures.forEach((departure) => {
    const item = document.createElement('li');
    item.className = 'departure-item';

    const chipClass = departure.canMakeIt ? 'safe' : 'miss';
    const chipText = departure.canMakeIt
      ? `Make it, ${departure.minutesMargin} min spare`
      : `Miss it, ${Math.abs(departure.minutesMargin)} min short`;

    item.innerHTML = `
      <div class="line-pill" aria-hidden="true">${escapeHtml(departure.line || '—')}</div>

      <div class="departure-main">
        <p class="destination">${escapeHtml(departure.destination || 'Unknown')}</p>
        <div class="meta">
          <span>Live ${escapeHtml(formatClockTime(departure.expectedTime))}</span>
          <span>Scheduled ${escapeHtml(formatClockTime(departure.scheduledTime))}</span>
          <span>${escapeHtml(capitalise(departure.mode || ''))}</span>
        </div>
        <div class="status-chip ${chipClass}">
          ${escapeHtml(chipText)}
        </div>
      </div>

      <div class="departure-side">
        <div>
          <div class="minutes">${escapeHtml(formatMinutes(departure.minutesUntil))}</div>
          <div class="minutes-label">min</div>
        </div>
      </div>
    `;

    elements.departuresList.appendChild(item);
  });
}

function setLoadingState() {
  elements.statusMessage.textContent = 'Loading departures…';
}

function renderError(error) {
  console.error(error);

  if (lastSuccessfulData) {
    renderDepartures(lastSuccessfulData);
    elements.statusMessage.textContent =
      'Could not refresh live departures. Showing the last successful update.';
    return;
  }

  elements.statusMessage.textContent = 'Could not load live departures.';
  elements.departuresList.innerHTML = '';
  elements.heroLine.textContent = 'Connection issue';
  elements.heroDestination.textContent = 'Please try again';
  elements.heroMeta.textContent = 'Live data is currently unavailable.';
  elements.heroMinutes.textContent = '--';
}

function startAutoRefresh() {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => loadDepartures(), 30000);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js');
  }
}

function formatMinutes(value) {
  if (value === null || value === undefined) return '--';
  if (value <= 0) return 'Due';
  return String(value);
}

function formatClockTime(value) {
  if (!value) return '--';
  const parts = value.split('T');
  if (parts.length < 2) return value;
  return parts[1].slice(0, 5);
}

function formatUpdatedAt(value) {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getHeroMeta(departure) {
  const live = formatClockTime(departure.expectedTime);
  const scheduled = formatClockTime(departure.scheduledTime);

  if (departure.canMakeIt) {
    return `Leaves at ${live}. You can make it.`;
  }

  return `Leaves at ${live}. Scheduled ${scheduled}. You will miss this one.`;
}

function capitalise(value) {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}