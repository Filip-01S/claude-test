import { readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function reminderCalendars(): Plugin {
  const ics = (hh: string, mm: string) =>
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Kasa Finance//Daily reminder//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:pocket-ledger-daily-${hh}${mm}@pocket-ledger`,
      'DTSTAMP:20260101T000000Z',
      `DTSTART:20260101T${hh}${mm}00`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      "SUMMARY:💷 Log today's spending",
      "DESCRIPTION:Open Kasa Finance from your home screen and add today's income and spending.",
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      "DESCRIPTION:Log today's spending in Kasa Finance",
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

const base = process.env.VITE_BASE ?? '/claude-test/';

export default defineConfig({
  base,
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        welcome: 'welcome/index.html',
        admin: 'admin/index.html',
        // Polish help pages, made by poradniki/make.cjs
        ...Object.fromEntries(
          ['', ...readdirSync('poradniki', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)].map((slug) => [`poradniki${slug ? `-${slug}` : ''}`, `poradniki/${slug ? `${slug}/` : ''}index.html`]),
        ),
      },
    },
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
        name: 'Kasa Finance',
        short_name: 'Kasa Finance',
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
        importScripts: ['push-sw.js'],
        globIgnores: ['**/pdf.worker*', '**/pdf-*.js', '**/pdfImport-*.js', '**/invoicePdf-*.js', '**/splash/**', '**/push-sw.js', '**/welcome/**', '**/poradniki/**', '**/admin/**', '**/assets/admin-*', '**/assets/phone-*', '**/assets/welcome-*', '**/assets/site-*', '**/assets/guide-*', '**/assets/poradniki*'],
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/^\/rest\//, /^\/auth\//, /\/reminders\//, /\.ics$/, /\/welcome\//, /\/poradniki\//, /\/admin\//],
      },
    }),
  ],
});
