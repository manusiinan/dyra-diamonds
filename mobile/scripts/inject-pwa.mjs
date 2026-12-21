import fs from 'node:fs';
import path from 'node:path';

const distHtmlPath = path.resolve('dist/index.html');
if (!fs.existsSync(distHtmlPath)) {
  console.error('dist/index.html not found — run expo export --platform web first.');
  process.exit(1);
}

let html = fs.readFileSync(distHtmlPath, 'utf8');

const pwaTags = `
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Dyra Diamonds" />
    <meta name="theme-color" content="#38207C" />
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
      }
    </script>`;

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaTags}\n  </head>`);
  fs.writeFileSync(distHtmlPath, html, 'utf8');
  console.log('Injected PWA meta tags and service worker registration into dist/index.html');
} else {
  console.log('PWA tags already present in dist/index.html');
}
