import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Daily "log your spending" reminders as calendar files (one per half hour), emitted at build time. */
function reminderCalendars(): Plugin {
  const ics = (hh: string, mm: string) =>
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Kasa//Daily reminder//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:pocket-ledger-daily-${hh}${mm}@pocket-ledger`,
      'DTSTAMP:20260101T000000Z',
      `DTSTART:20260101T${hh}${mm}00`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      "SUMMARY:💷 Log today's spending",
      "DESCRIPTION:Open Kasa from your home screen and add today's income and spending.",
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      "DESCRIPTION:Log today's spending in Kasa",
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n');
  return {
    name: 'reminder-calendars',
    generateBundle() {
      for (let h = 6; h <= 23; h++)
        for (const m of ['00', '30']) {
          const hh = String(h).padStart(2, '0');
          this.emitFile({ type: 'asset', fileName: `reminders/daily-${hh}${m}.ics`, source: ics(hh, m) });
        }
    },
  };
}

/** Only when the optional CAPTCHA is configured: let the Cloudflare Turnstile widget load. */
function captchaCsp(): Plugin {
  let on = false;
  return {
    name: 'captcha-csp',
    configResolved(c) {
      on = !!c.env.VITE_TURNSTILE_SITE_KEY;
    },
    transformIndexHtml(html) {
      if (!on) return html;
      const cf = 'https://challenges.cloudflare.com';
      return html.replace("script-src 'self'", `script-src 'self' ${cf}`).replace("object-src 'none'", `frame-src ${cf}; object-src 'none'`);
    },
  };
}

/** The website's contact section shows the optional contact email (a build variable, never committed). */
function siteContactEmail(): Plugin {
  let email = '';
  return {
    name: 'site-contact-email',
    configResolved(c) {
      email = (c.env.VITE_CONTACT_EMAIL ?? '').trim();
    },
    transformIndexHtml(html) {
      if (!html.includes('<!--contact-email-->')) return html;
      const safe = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) ? email : '';
      const p = safe
        ? `<p><span lang="en">Or email </span><span lang="pl">Możesz też napisać na </span><a href="mailto:${safe}">${safe}</a>.</p>`
        : '';
      return html.replace('<!--contact-email-->', p);
    },
  };
}

// GitHub Pages serves the app from /<repo-name>/
const base = process.env.VITE_BASE ?? '/claude-test/';

export default defineConfig({
  base,
  build: {
    // The app, the website in front of it (welcome/) and the owner's admin page (admin/).
    rollupOptions: { input: { main: 'index.html', welcome: 'welcome/index.html', admin: 'admin/index.html' } },
  },
  plugins: [
    react(),
    reminderCalendars(),
    captchaCsp(),
    siteContactEmail(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Kasa',
        short_name: 'Kasa',
        description: 'Know what’s left – budgeting that never sees your bank login.',
        lang: 'en-GB',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0b0c',
        theme_color: '#0b0b0c',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Shows push notifications (bills due, payday, overdue invoices).
        importScripts: ['push-sw.js'],
        // The PDF reader is only needed when importing a statement; don't make every install download it.
        globIgnores: ['**/pdf.worker*', '**/pdf-*.js', '**/pdfImport-*.js', '**/invoicePdf-*.js', '**/splash/**', '**/push-sw.js', '**/welcome/**', '**/admin/**', '**/assets/admin-*', '**/assets/phone-*', '**/assets/welcome-*', '**/assets/site-*'],
        navigateFallback: `${base}index.html`,
        // Never cache Supabase API responses – financial data always comes live.
        // Let calendar files and the website load as real pages rather than the app shell.
        navigateFallbackDenylist: [/^\/rest\//, /^\/auth\//, /\/reminders\//, /\.ics$/, /\/welcome\//, /\/admin\//],
      },
    }),
  ],
});
