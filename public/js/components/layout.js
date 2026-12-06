
import { icon } from './icons.js';

const NAV_LINKS = [
  { key: 'home', href: '/', label: 'Home' },
  { key: 'quizzes', href: '/pages/quizzes.html', label: 'Choose Quiz' },
  { key: 'upload', href: '/pages/upload.html', label: 'Upload PDF' },
  { key: 'relearn', href: '/pages/relearn.html', label: 'Relearn My Mistakes' },
  { key: 'progress', href: '/pages/progress.html', label: 'My Progress' },
];

const POLICY_LINKS = [
  { key: 'terms', href: '/pages/policies/terms.html', label: 'Terms of Use' },
  { key: 'privacy', href: '/pages/policies/privacy.html', label: 'Privacy Policy' },
  { key: 'guidelines', href: '/pages/policies/guidelines.html', label: 'Student Guidelines' },
];

const THEME_KEY = 'relearn-theme';
const CONSENT_COOKIE = 'relearn-cookie-choice';

function applyTheme(isDark) {
  document.documentElement.classList.toggle('dark', isDark);

  const button = document.getElementById('theme-toggle');

  if (button) {
    button.setAttribute('aria-pressed', String(isDark));
    button.setAttribute(
      'aria-label',
      isDark ? 'Switch to light mode' : 'Switch to dark mode'
    );
    button.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    button.innerHTML = icon(isDark ? 'sun' : 'moon');
  }
}

function initializeTheme() {
  let savedTheme = null;

  try {
    savedTheme = localStorage.getItem(THEME_KEY);
  } catch (error) {
    console.warn('Could not read saved theme preference.', error);
  }

  const prefersDark = window.matchMedia?.(
    '(prefers-color-scheme: dark)'
  ).matches ?? false;

  const isDark = savedTheme
    ? savedTheme === 'dark'
    : prefersDark;

  applyTheme(isDark);
}

function getCookie(name) {
  const prefix = `${name}=`;
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith(prefix));

  return cookie
    ? decodeURIComponent(cookie.substring(prefix.length))
    : null;
}

function saveCookieChoice(choice) {
  document.cookie =
    `${CONSENT_COOKIE}=${encodeURIComponent(choice)}; ` +
    'Max-Age=31536000; Path=/; SameSite=Lax';
}

function renderCookieConsent() {
  if (getCookie(CONSENT_COOKIE)) return;
  if (document.getElementById('cookie-consent')) return;

  document.body.insertAdjacentHTML(
    'beforeend',
    `
      <aside
        class="cookie-consent"
        id="cookie-consent"
        role="dialog"
        aria-label="Cookie and browser storage information"
      >
        <div class="cookie-consent-content">
          <div class="cookie-consent-icon">
            ${icon('shield')}
          </div>

          <div class="cookie-consent-text">
            <h2>Welcome to ReLearn!</h2>
            <p>
              ReLearn uses browser storage to remember your quiz progress,
              mistakes, and theme preference. You do not need to create
              an account or sign in. We do not use advertising or tracking
              cookies.
            </p>
          </div>
        </div>

        <div class="cookie-consent-actions">
          <button type="button" class="cookie-decline" id="cookie-decline">
            Decline
          </button>
          <button type="button" class="cookie-accept" id="cookie-accept">
            Accept
          </button>
        </div>
      </aside>
    `
  );

  const banner = document.getElementById('cookie-consent');

  document.getElementById('cookie-accept')?.addEventListener('click', () => {
    saveCookieChoice('accepted');
    banner?.remove();
  });

  document.getElementById('cookie-decline')?.addEventListener('click', () => {
    saveCookieChoice('declined');
    banner?.remove();
  });
}

export function renderHeader() {
  const target = document.getElementById('site-header');
  if (!target) return;

  const current = document.body.dataset.page;

  target.outerHTML = `
    <header class="site-header" id="header">
      <div class="container header-inner">
        <a class="brand" href="/" aria-label="ReLearn home">
          <img src="/assets/images/logo.svg" alt="" /> ReLearn
        </a>

        <nav class="nav-links" id="nav-links" aria-label="Main">
          ${NAV_LINKS.map(
            (link) => `
              <a
                href="${link.href}"
                class="${link.key === current ? 'active' : ''}"
                ${link.key === current ? 'aria-current="page"' : ''}
              >
                ${link.label}
              </a>
            `
          ).join('')}
        </nav>

        <div class="header-actions">
          <a
            class="icon-btn"
            href="/pages/admin/login.html"
            aria-label="Admin login"
            title="Admin login"
          >
            ${icon('lock')}
          </a>

          <button
            class="icon-btn theme-toggle"
            id="theme-toggle"
            type="button"
            aria-label="Toggle theme"
            aria-pressed="false"
            title="Toggle theme"
          >
            ${icon('moon')}
          </button>

          <button
            class="icon-btn menu-toggle"
            id="menu-toggle"
            type="button"
            aria-label="Toggle menu"
            aria-expanded="false"
            aria-controls="nav-links"
          >
            ${icon('menu')}
          </button>
        </div>
      </div>
    </header>
  `;

  // Set the saved theme after the navbar exists.
  initializeTheme();

  const header = document.getElementById('header');
  const menuToggle = document.getElementById('menu-toggle');
  const themeToggle = document.getElementById('theme-toggle');
  const navLinks = document.getElementById('nav-links');

  menuToggle?.addEventListener('click', () => {
    const open = !header.classList.contains('nav-open');

    header.classList.toggle('nav-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.innerHTML = icon(open ? 'close' : 'menu');
  });

  navLinks?.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      header.classList.remove('nav-open');
      menuToggle?.setAttribute('aria-expanded', 'false');

      if (menuToggle) {
        menuToggle.innerHTML = icon('menu');
      }
    }
  });

  themeToggle?.addEventListener('click', () => {
    const newDark = !document.documentElement.classList.contains('dark');

    try {
      localStorage.setItem(THEME_KEY, newDark ? 'dark' : 'light');
    } catch (error) {
      console.warn('Could not save theme preference.', error);
    }

    applyTheme(newDark);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      header.classList.remove('nav-open');
      menuToggle?.setAttribute('aria-expanded', 'false');

      if (menuToggle) {
        menuToggle.innerHTML = icon('menu');
      }
    }
  });
}

export function renderFooter() {
  const target = document.getElementById('site-footer');

  if (target) {
    const current = document.body.dataset.page;
    const year = new Date().getFullYear();

    target.outerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand">
              <a class="brand" href="/" aria-label="ReLearn home">
                <img src="/assets/images/logo.svg" alt="" /> ReLearn
              </a>

              <p class="footer-desc">
                Your personal learning space to practice quizzes,
                revisit mistakes, and build lasting understanding
                one step at a time.
              </p>

              <div class="footer-totoro">
                <img src="/assets/images/totoro.jpg" alt="Totoro companion" />
                <span>Keep going—small steps every day add up!</span>
              </div>
            </div>

            <div class="footer-col">
              <h3>Explore</h3>
              <ul>
                ${NAV_LINKS.map(
                  (link) => `
                    <li>
                      <a
                        href="${link.href}"
                        ${link.key === current ? 'aria-current="page"' : ''}
                      >
                        ${link.label}
                      </a>
                    </li>
                  `
                ).join('')}
              </ul>
            </div>

            <div class="footer-col">
              <h3>Policies &amp; Rules</h3>
              <ul>
                ${POLICY_LINKS.map(
                  (link) => `
                    <li>
                      <a
                        href="${link.href}"
                        ${link.key === current ? 'aria-current="page"' : ''}
                      >
                        ${link.label}
                      </a>
                    </li>
                  `
                ).join('')}
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>© ${year} ReLearn. Learn. Practice. Relearn.</span>
            <span>Quiz progress &amp; mistake history are stored locally in this browser.</span>
          </div>
        </div>
      </footer>
    `;
  }

  renderCookieConsent();
}
