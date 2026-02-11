
// Cache invalidation: 2026-02-08-RUN3
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { router } from './dist/backend/routes.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import compression from 'compression';

// ... imports ...

const app = express();
const PORT = process.env.PORT || 8080;

// Infrastructure: Trust proxies
app.set('trust proxy', 1);

// Middleware
app.use(compression()); // Compress all responses (gzip/brotli)
app.use(cors());
app.use(express.json());

// Force HTTPS in Production
// ...

// 1. Serve API Routes
app.use('/api', router);

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// 2. Serve Static React Files (Vite Build) with aggressive caching
// Vite builds have content hashes, so we can cache them indefinitely (immutable)
app.use(express.static(path.join(__dirname, 'dist'), {
  maxAge: '1y',
  immutable: true,
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) {
      // Never cache index.html, so we can update cached logic/swaps instantly
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// Initialize Firebase Admin for server-side access
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize only once
if (getApps().length === 0) {
  // In Cloud Run, this uses the default service account automatically
  initializeApp();
}

const adminDb = getFirestore();

// Hero/Settings Cache to avoid DB latency on critical request path
let settingsCache = {
  data: null,
  lastUpdated: 0
};
const CACHE_TTL = 300000; // 5 minutes

// Fetch Settings Helper
async function fetchSettings() {
  try {
    const settingsDoc = await adminDb.collection('settings').doc('global_stats').get();
    if (settingsDoc.exists) {
      const data = settingsDoc.data();
      if (data) {
        settingsCache = {
          data: {
            heroImage: data.heroImage,
            heroTitle: data.heroTitle,
            heroSubtitle: data.heroSubtitle
          },
          lastUpdated: Date.now()
        };
        console.log("Settings Cache Updated:", data.heroImage);
      }
    }
  } catch (dbErr) {
    console.warn("Could not fetch settings for injection:", dbErr.message);
  }
}

// Initial fetch on server start
fetchSettings();

// Initial fetch on server start
fetchSettings();

// SEO: Server-Side Meta Injection for Profiles
app.get('/profile/:slug', async (req, res) => {
  const { slug } = req.params;
  const filePath = path.join(__dirname, 'dist', 'index.html');

  try {
    const fs = await import('fs/promises');
    let html = await fs.readFile(filePath, 'utf-8');

    // Fetch subject from Firestore
    const subjectsRef = adminDb.collection('subjects');
    const q = subjectsRef.where('slug', '==', slug).limit(1);
    const snapshot = await q.get();

    if (snapshot.empty) {
      // 404 Not Found - Send 404 status but serve the app so client can show 404 page
      // Ideally, specific 404 meta tags should be injected here too
      console.log(`[SEO] Profile not found: ${slug}`);

      // Inject 404 status meta tag for bots if possible, otherwise just status code
      res.status(404);

      // We still serve the HTML so the client-side router picks up the URL and shows the NotFound component
      // But obtaining a 404 status code is critical for Googlebot
    } else {
      const subject = snapshot.docs[0].data();
      const title = `${subject.name} - Miezeer Images`;
      const description = subject.bio ? subject.bio.substring(0, 160) : `View the official portfolio of ${subject.name} on Miezeer Images.`;
      const image = subject.avatar || 'https://miezeerimages.com/assets/default-avatar.png'; // Fallback

      // Inject Meta Tags
      html = html.replace('<title>Miezeer Images</title>', `<title>${title}</title>`);
      html = html.replace('</head>', `
        <meta name="description" content="${description}">
        <meta property="og:title" content="${title}">
        <meta property="og:description" content="${description}">
        <meta property="og:image" content="${image}">
        <meta property="og:durl" content="https://miezeerimages.com/profile/${slug}">
        <meta name="twitter:card" content="summary_large_image">
        <script>window.INITIAL_SUBJECT = ${JSON.stringify(subject)};</script>
        </head>`);

      console.log(`[SEO] Injected meta tags for: ${slug}`);
    }

    // Still inject settings if available
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
      fetchSettings().catch(err => console.error("Background cache refresh failed", err));
    }
    const settings = settingsCache.data;
    if (settings) {
      if (settings.heroImage) {
        const preloadTag = `<link rel="preload" as="image" href="${settings.heroImage}" fetchpriority="high">`;
        html = html.replace('</head>', `${preloadTag}\n</head>`);
      }
      const scriptTag = `<script>window.INITIAL_SETTINGS = ${JSON.stringify(settings)};</script>`;
      html = html.replace('</head>', `${scriptTag}\n</head>`);
    }

    res.send(html);
  } catch (err) {
    console.error("Error serving profile:", err);
    res.status(500).send("Internal Server Error");
  }
});

app.get(/.*/, async (req, res) => {
  const filePath = path.join(__dirname, 'dist', 'index.html');

  try {
    const fs = await import('fs/promises');
    let html = await fs.readFile(filePath, 'utf-8');

    // Check if cache is stale and trigger background refresh (stale-while-revalidate)
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
      fetchSettings().catch(err => console.error("Background cache refresh failed", err));
    }

    // Use cached data immediately
    const settings = settingsCache.data;

    if (settings) {
      // Inject Preload Tag if we have a hero image
      if (settings.heroImage) {
        const preloadTag = `<link rel="preload" as="image" href="${settings.heroImage}" fetchpriority="high">`;
        html = html.replace('</head>', `${preloadTag}\n</head>`);
      }

      // Inject Initial State for Hydration
      // Sanitize to avoid XSS (basic JSON stringify is usually safe for these simple strings, but let's be careful)
      const scriptTag = `<script>window.INITIAL_SETTINGS = ${JSON.stringify(settings)};</script>`;
      html = html.replace('</head>', `${scriptTag}\n</head>`);
    }

    res.send(html);
  } catch (err) {
    console.error("Error serving index.html:", err);
    res.status(500).send("Internal Server Error");
  }
});

// Start Server
app.listen(PORT, async () => {
  console.log(`Production server running on port ${PORT}`);

});
