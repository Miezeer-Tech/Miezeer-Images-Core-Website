const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { onRequest } = require("firebase-functions/v2/https");
const { Readable } = require('stream');

// Initialize Firebase Admin
admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(cors({ origin: true }));

// --- Helper: Generate URL-friendly slug from name (Sync with Frontend) ---
const generateSlug = (name) => {
    if (!name) return '';
    return name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
        .replace(/\s+/g, '-')          // Replace spaces with hyphens
        .replace(/-+/g, '-')           // Replace multiple hyphens with single
        .trim();
};

// Proxy Download Route (v2)
exports.proxyDownload = onRequest({ timeoutSeconds: 300, memory: "1GiB", maxInstances: 10, invoker: "public" }, async (req, res) => {
    const url = req.query.url;
    const filename = req.query.filename;

    // CORS headers
    res.set('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
        res.set('Access-Control-Allow-Methods', 'GET');
        res.set('Access-Control-Allow-Headers', 'Content-Type');
        res.set('Access-Control-Max-Age', '3600');
        res.status(204).send('');
        return;
    }

    if (!url) {
        console.error('[Proxy] Missing url parameter');
        res.status(400).send('Missing url parameter');
        return;
    }

    try {
        console.log(`[Proxy V3] Start fetch: ${url}`);
        console.log(`[Proxy V3] Filename: ${filename}`);

        // Abort controller for fetch timeout (290s to stay within 300s function limit)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 290000);

        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
                'Accept': '*/*'
            }
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            console.error(`[Proxy] Remote error: ${response.status} ${response.statusText}`);
            // Attempt to read error body for logs
            const errText = await response.text().catch(() => 'No text');
            console.error(`[Proxy] Remote error body: ${errText.substring(0, 100)}`);
            res.status(response.status).send(`Remote error: ${response.status} ${response.statusText}`);
            return;
        }

        const contentType = response.headers.get('content-type') || 'application/octet-stream';
        const contentLength = response.headers.get('content-length');
        const safeFilename = (filename || 'download').replace(/[^a-zA-Z0-9.\-_]/g, '_');

        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
        if (contentLength) res.setHeader('Content-Length', contentLength);

        if (response.body) {
            // Stream the response body to the client
            Readable.fromWeb(response.body).pipe(res);
            console.log(`[Proxy] Streaming started for ${safeFilename}`);
        } else {
            res.status(500).send("No response body");
        }

    } catch (error) {
        console.error('[Proxy] Error:', error.name === 'AbortError' ? 'Timeout' : error);
        if (!res.headersSent) {
            const statusCode = error.name === 'AbortError' ? 504 : 500;
            res.status(statusCode).send(`Proxy failed: ${error.message}`);
        } else {
            res.end();
        }
    }
});

// Settings Cache
let settingsCache = {
    data: {
        heroTitle: "Miezeer Images",
        heroSubtitle: "Premium Stock Media & Editorial Coverage",
        heroImage: "",
        eventsImage: "",
        interviewsImage: "",
        totalSiteViews: 0
    },
    lastUpdated: 0
};
const CACHE_TTL = 300000; // 5 minutes

async function fetchSettings() {
    try {
        const doc = await db.collection('settings').doc('global_stats').get();
        if (doc.exists) {
            settingsCache = {
                data: doc.data(),
                lastUpdated: Date.now()
            };
            console.log("Settings updated from Firestore");
        }
    } catch (e) {
        console.error("Failed to fetch settings", e);
    }
}

// Initial fetch moved to request handler to prevent deployment issues
// fetchSettings();

// Load HTML Template
const indexHtmlPath = path.join(__dirname, 'dist', 'index.html');
let indexHtml = '';
try {
    indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
} catch (e) {
    console.error("Coordinate error: Could not read index.html from", indexHtmlPath, e);
    indexHtml = '<h1>Error: Site Under Maintenance</h1>';
}

// --- Helper: Inject hero image preload + settings into HTML for instant LCP ---
function injectHeroPreload(html, settings) {
    if (!settings || !settings.heroImage) return html;
    const heroUrl = settings.heroImage;
    const preloadTag = `
    <!-- SSR-injected hero image preload for instant LCP -->
    <link rel="preload" as="image" href="${heroUrl}" fetchpriority="high">
    <script>
      try { localStorage.setItem('miezeer_hero_image_url', '${heroUrl.replace(/'/g, "\\'")}'); } catch(e) {}
      window.INITIAL_SETTINGS = ${JSON.stringify(settings)};
    </script>
    `;
    return html.replace('</head>', `${preloadTag}\n</head>`);
}

// --- Helper: Build pre-rendered profile HTML so Google sees real content ---
// Replaces the loading skeleton — React will re-render on hydration.
function renderProfileSSR(subject) {
    const name = subject.name || 'Profile';
    const bio = subject.bio || '';
    const avatar = subject.avatar || '';
    const roles = Array.isArray(subject.roles) ? subject.roles : (subject.role ? [subject.role] : []);

    const avatarHtml = avatar
        ? `<img src="${avatar}" alt="${name}" style="width:120px;height:120px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,0.15);" />`
        : `<div style="width:120px;height:120px;border-radius:50%;background:#27272a;border:3px solid rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:900;color:#fff;">${name[0] || '?'}</div>`;

    const rolesHtml = roles.length
        ? roles.map(r => `<span style="background:rgba(0,210,106,0.1);color:#00d26a;border:1px solid rgba(0,210,106,0.3);padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;">${r}</span>`).join('')
        : '';

    return `<div style="font-family:Inter,ui-sans-serif,system-ui,sans-serif;background:#09090b;min-height:100vh;color:#fff;">
    <div style="max-width:900px;margin:0 auto;padding:80px 24px 40px;">
        <div style="display:flex;align-items:center;gap:32px;margin-bottom:32px;">
            ${avatarHtml}
            <div>
                <h1 style="font-size:2.5rem;font-weight:900;margin:0 0 8px 0;color:#fff;">${name}</h1>
                ${rolesHtml ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">${rolesHtml}</div>` : ''}
                ${bio ? `<p style="color:#a1a1aa;font-size:1rem;line-height:1.6;max-width:500px;margin:0;">${bio.substring(0, 200)}${bio.length > 200 ? '...' : ''}</p>` : ''}
            </div>
        </div>
        <div style="color:#52525b;font-size:0.9rem;">Loading gallery...</div>
    </div>
</div>`;
}

// --- Helper: Build pre-rendered event HTML so Google sees real content ---
function renderEventSSR(event) {
    const title = event.title || 'Event';
    const description = event.description || '';
    const date = event.date ? new Date(event.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    const coverImage = event.coverImage || '';

    const coverHtml = coverImage
        ? `<img src="${coverImage}" alt="${title}" style="width:100%;max-height:400px;object-fit:cover;border-radius:12px;margin-bottom:32px;" />`
        : '';

    return `<div style="font-family:Inter,ui-sans-serif,system-ui,sans-serif;background:#09090b;min-height:100vh;color:#fff;">
    <div style="max-width:1200px;margin:0 auto;padding:80px 24px 40px;">
        ${coverHtml}
        <div style="display:flex;align-items:flex-start;gap:48px;">
            <div style="flex:1;">
                <p style="color:#00d26a;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;margin:0 0 8px;">EVENT GALLERY</p>
                <h1 style="font-size:2.5rem;font-weight:900;margin:0 0 16px;color:#fff;text-transform:uppercase;line-height:1.1;">${title}</h1>
                ${date ? `<p style="color:#71717a;margin:0 0 16px;">${date}</p>` : ''}
                ${description ? `<p style="color:#a1a1aa;font-size:1rem;line-height:1.6;max-width:600px;margin:0;">${description.substring(0, 300)}${description.length > 300 ? '...' : ''}</p>` : ''}
            </div>
        </div>
        <div style="color:#52525b;font-size:0.9rem;margin-top:32px;">Loading gallery...</div>
    </div>
</div>`;
}

// --- Helper: Build pre-rendered interview HTML ---
function renderInterviewSSR(interview) {
    const title = interview.title || 'Interview';
    const description = interview.description || interview.excerpt || '';
    const coverImage = interview.coverImage || interview.thumbnail || '';
    const guestName = interview.guestName || '';

    const coverHtml = coverImage
        ? `<img src="${coverImage}" alt="${title}" style="width:100%;max-height:400px;object-fit:cover;border-radius:12px;margin-bottom:32px;" />`
        : '';

    return `<div style="font-family:Inter,ui-sans-serif,system-ui,sans-serif;background:#09090b;min-height:100vh;color:#fff;">
    <div style="max-width:900px;margin:0 auto;padding:80px 24px 40px;">
        ${coverHtml}
        <p style="color:#00d26a;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;margin:0 0 8px;">INTERVIEW</p>
        <h1 style="font-size:2.5rem;font-weight:900;margin:0 0 16px;color:#fff;line-height:1.1;">${title}</h1>
        ${guestName ? `<p style="color:#a1a1aa;font-weight:600;margin:0 0 16px;">with ${guestName}</p>` : ''}
        ${description ? `<p style="color:#a1a1aa;font-size:1rem;line-height:1.6;margin:0;">${description.substring(0, 300)}${description.length > 300 ? '...' : ''}</p>` : ''}
        <div style="color:#52525b;font-size:0.9rem;margin-top:32px;">Loading content...</div>
    </div>
</div>`;
}


// --- Dynamic Sitemap Generator ---
// Queries Firestore in parallel and generates a fresh sitemap with all pages.
const SITEMAP_TTL = 300000; // 5 minutes cache
let sitemapCache = { xml: '', lastUpdated: 0 };

app.get('/sitemap.xml', async (req, res) => {
    // Serve cached version if still fresh
    if (sitemapCache.xml && (Date.now() - sitemapCache.lastUpdated < SITEMAP_TTL)) {
        res.set('Content-Type', 'application/xml');
        res.set('Cache-Control', 'public, max-age=300');
        return res.send(sitemapCache.xml);
    }

    try {
        const base = 'https://miezeerimages.com';
        const today = new Date().toISOString().split('T')[0];

        // Static pages
        const staticUrls = [
            { loc: `${base}/`, priority: '1.0', changefreq: 'daily' },
            { loc: `${base}/events`, priority: '0.9', changefreq: 'daily' },
            { loc: `${base}/interviews`, priority: '0.8', changefreq: 'weekly' },
            { loc: `${base}/editorial`, priority: '0.8', changefreq: 'weekly' },
            { loc: `${base}/collections`, priority: '0.7', changefreq: 'weekly' },
            { loc: `${base}/videos`, priority: '0.7', changefreq: 'weekly' },
            { loc: `${base}/booking`, priority: '0.6', changefreq: 'monthly' },
            { loc: `${base}/licensing`, priority: '0.5', changefreq: 'monthly' },
        ];

        // Fetch events, subjects (profiles), and interviews in parallel
        const [eventsSnap, subjectsSnap, interviewsSnap] = await Promise.all([
            db.collection('events').get(),
            db.collection('subjects').get(),
            db.collection('interviews').get(),
        ]);

        const eventUrls = eventsSnap.docs.map(doc => {
            const d = doc.data();
            const slug = d.slug || generateSlug(d.title || doc.id);
            const lastmod = d.updatedAt
                ? new Date(d.updatedAt).toISOString().split('T')[0]
                : today;
            return { loc: `${base}/events/${slug}`, priority: '0.8', changefreq: 'weekly', lastmod };
        });

        const profileUrls = subjectsSnap.docs.map(doc => {
            const d = doc.data();
            const slug = d.slug || generateSlug(d.name || doc.id);
            const lastmod = d.updatedAt
                ? new Date(d.updatedAt).toISOString().split('T')[0]
                : today;
            return { loc: `${base}/profile/${slug}`, priority: '0.7', changefreq: 'weekly', lastmod };
        });

        const interviewUrls = interviewsSnap.docs.map(doc => {
            const d = doc.data();
            const slug = d.slug || generateSlug(d.title || doc.id);
            const lastmod = d.updatedAt
                ? new Date(d.updatedAt).toISOString().split('T')[0]
                : today;
            return { loc: `${base}/interviews/${slug}`, priority: '0.7', changefreq: 'weekly', lastmod };
        });

        const allUrls = [...staticUrls, ...eventUrls, ...profileUrls, ...interviewUrls];

        const urlEntries = allUrls.map(u => `
  <url>
    <loc>${u.loc}</loc>
    ${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : `<lastmod>${today}</lastmod>`}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('');

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;

        // Cache the result
        sitemapCache = { xml, lastUpdated: Date.now() };

        res.set('Content-Type', 'application/xml');
        res.set('Cache-Control', 'public, max-age=300');
        console.log(`[Sitemap] Generated with ${allUrls.length} URLs (${eventUrls.length} events, ${profileUrls.length} profiles, ${interviewUrls.length} interviews)`);
        res.send(xml);

    } catch (err) {
        console.error('[Sitemap] Error generating sitemap:', err);
        // Fallback: serve the static file from disk
        const staticPath = path.join(__dirname, 'dist', 'sitemap.xml');
        if (fs.existsSync(staticPath)) {
            res.set('Content-Type', 'application/xml');
            res.sendFile(staticPath);
        } else {
            res.status(500).send('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
        }
    }
});

// --- Homepage handler: inject hero preload for instant LCP on first visit ---
app.get('/', async (req, res) => {
    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        await fetchSettings();
    }

    let html = injectHeroPreload(indexHtml, settingsCache.data);
    res.send(html);
});

// Handler for /profile/:slug
app.get('/profile/:slug', async (req, res) => {
    const { slug } = req.params;

    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        fetchSettings(); // async refresh
    }

    let html = indexHtml;

    try {
        const subjectsRef = db.collection('subjects');
        let subject = null;

        // 1. Try direct slug match (Fastest)
        const snapshot = await subjectsRef.where('slug', '==', slug).limit(1).get();

        if (!snapshot.empty) {
            subject = snapshot.docs[0].data();
            subject.id = snapshot.docs[0].id; // Ensure ID is present
        } else {
            // 2. Fallback: Search all subjects for a generated slug match (Sync with Frontend)
            // This is slower but necessary for legacy subjects without slugs stored in DB
            console.log(`[SEO] Slug mismatch/missing for: ${slug}. Trying brute force fallback.`);
            const allSnap = await subjectsRef.get();
            for (const doc of allSnap.docs) {
                const data = doc.data();
                if (data.name && generateSlug(data.name) === slug) {
                    subject = data;
                    subject.id = doc.id;
                    break;
                }
                // Also check by ID if slug is actually the ID
                if (doc.id === slug) {
                    subject = data;
                    subject.id = doc.id;
                    break;
                }
            }
        }

        if (!subject) {
            console.log(`[SEO] Profile truly not found: ${slug}`);
            // Still send indexHtml but without injected meta, 
            // the React App will show its own 404 UI.
            res.send(indexHtml);
            return;
        }

        const title = `${subject.name} - Miezeer Images`;
        const description = subject.bio ? subject.bio.substring(0, 160) : `View the official portfolio of ${subject.name} on Miezeer Images.`;
        const image = subject.avatar || 'https://miezeerimages.com/assets/default-avatar.png';

        // Inject Meta
        html = html.replace('<title>Miezeer Images</title>', `<title>${title}</title>`);

        const metaTags = `
        <meta name="description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:title" content="${title.replace(/"/g, '&quot;')}">
        <meta property="og:description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:image" content="${image}">
        <meta property="og:url" content="https://miezeerimages.com/profile/${slug}">
        <meta property="og:type" content="profile">
        <meta property="og:site_name" content="Miezeer Images">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="${title.replace(/"/g, '&quot;')}">
        <meta name="twitter:description" content="${description.replace(/"/g, '&quot;')}">
        <meta name="twitter:image" content="${image}">
        <meta name="theme-color" content="#b187ff">
        <script>window.INITIAL_SUBJECT = ${JSON.stringify(subject)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);

        // Inject pre-rendered body content so Google sees real content (fixes soft 404)
        // Replaces the SSR placeholder marker — React re-renders on hydration
        const preRenderedBody = renderProfileSSR(subject);
        html = html.replace('<!-- SSR_BODY_PLACEHOLDER -->', preRenderedBody);

        console.log(`[SEO] Injected tags + pre-rendered HTML for profile: ${slug}`);
        res.send(html);

    } catch (error) {
        console.error("Profile SSR Error:", error);
        res.status(500).send(indexHtml); // Fallback to CSR
    }
});

// Handler for /events/:slug
app.get('/events/:slug', async (req, res) => {
    const { slug } = req.params;

    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        fetchSettings(); // async refresh
    }

    let html = indexHtml;

    try {
        const eventsRef = db.collection('events');
        let event = null;

        // 1. Try direct slug match
        const snapshot = await eventsRef.where('slug', '==', slug).limit(1).get();

        if (!snapshot.empty) {
            event = snapshot.docs[0].data();
            event.id = snapshot.docs[0].id;
        } else {
            // 2. Fallback: Search all events for a generated slug match
            console.log(`[SEO] Event slug mismatch for: ${slug}. Trying brute force fallback.`);
            const allSnap = await eventsRef.get();
            for (const doc of allSnap.docs) {
                const data = doc.data();
                if (data.title && generateSlug(data.title) === slug) {
                    event = data;
                    event.id = doc.id;
                    break;
                }
                if (doc.id === slug) {
                    event = data;
                    event.id = doc.id;
                    break;
                }
            }
        }

        if (!event) {
            console.log(`[SEO] Event truly not found: ${slug}`);
            res.send(indexHtml);
            return;
        }

        const title = `${event.title} - Miezeer Images`;
        const description = event.description ? event.description.substring(0, 160) : `View coverage of ${event.title} on Miezeer Images. High-quality editorial media.`;
        const image = event.coverImage || settingsCache.data.eventsImage || 'https://miezeerimages.com/assets/default-event.png';

        // Inject Meta
        html = html.replace('<title>Miezeer Images</title>', `<title>${title}</title>`);

        const metaTags = `
        <meta name="description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:title" content="${title.replace(/"/g, '&quot;')}">
        <meta property="og:description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:image" content="${image}">
        <meta property="og:url" content="https://miezeerimages.com/events/${slug}">
        <meta property="og:type" content="article">
        <meta property="og:site_name" content="Miezeer Images">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="${title.replace(/"/g, '&quot;')}">
        <meta name="twitter:description" content="${description.replace(/"/g, '&quot;')}">
        <meta name="twitter:image" content="${image}">
        <meta name="theme-color" content="#b187ff">
        <script>window.INITIAL_EVENT = ${JSON.stringify(event)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);

        // Inject pre-rendered event content (fixes soft 404 for event pages)
        const preRenderedBodyEvent = renderEventSSR(event);
        html = html.replace('<!-- SSR_BODY_PLACEHOLDER -->', preRenderedBodyEvent);

        console.log(`[SEO] Injected tags + pre-rendered HTML for event: ${slug}`);
        res.send(html);

    } catch (error) {
        console.error("Event SSR Error:", error);
        res.status(500).send(indexHtml);
    }
});

// Handler for /interviews/:slug
app.get('/interviews/:slug', async (req, res) => {
    const { slug } = req.params;

    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        fetchSettings(); // async refresh
    }

    let html = indexHtml;

    try {
        const interviewsRef = db.collection('interviews');
        let interview = null;

        // 1. Try direct slug match
        const snapshot = await interviewsRef.where('slug', '==', slug).limit(1).get();

        if (!snapshot.empty) {
            interview = snapshot.docs[0].data();
            interview.id = snapshot.docs[0].id;
        } else {
            // 2. Fallback: Search all interviews for a generated slug match
            console.log(`[SEO] Interview slug mismatch for: ${slug}. Trying brute force fallback.`);
            const allSnap = await interviewsRef.get();
            for (const doc of allSnap.docs) {
                const data = doc.data();
                if (data.title && generateSlug(data.title) === slug) {
                    interview = data;
                    interview.id = doc.id;
                    break;
                }
                if (doc.id === slug) {
                    interview = data;
                    interview.id = doc.id;
                    break;
                }
            }
        }

        if (!interview) {
            console.log(`[SEO] Interview truly not found: ${slug}`);
            res.send(indexHtml);
            return;
        }

        const title = `${interview.title} - Miezeer Images`;
        const description = interview.description ? interview.description.substring(0, 160) : `Watch the exclusive interview ${interview.title} on Miezeer Images. Professional editorial videos.`;
        const image = interview.coverImage || settingsCache.data.interviewsImage || 'https://miezeerimages.com/assets/default-interview.png';

        // Inject Meta
        html = html.replace('<title>Miezeer Images</title>', `<title>${title}</title>`);

        const metaTags = `
        <meta name="description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:title" content="${title.replace(/"/g, '&quot;')}">
        <meta property="og:description" content="${description.replace(/"/g, '&quot;')}">
        <meta property="og:image" content="${image}">
        <meta property="og:url" content="https://miezeerimages.com/interviews/${slug}">
        <meta property="og:type" content="video.other">
        <meta property="og:site_name" content="Miezeer Images">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="${title.replace(/"/g, '&quot;')}">
        <meta name="twitter:description" content="${description.replace(/"/g, '&quot;')}">
        <meta name="twitter:image" content="${image}">
        <meta name="theme-color" content="#b187ff">
        <script>window.INITIAL_INTERVIEW = ${JSON.stringify(interview)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);

        // Inject pre-rendered interview content (fixes soft 404 for interview pages)
        const preRenderedBody = renderInterviewSSR(interview);
        html = html.replace('<!-- SSR_BODY_PLACEHOLDER -->', preRenderedBody);

        console.log(`[SEO] Injected tags + pre-rendered HTML for interview: ${slug}`);
        res.send(html);

    } catch (error) {
        console.error("Interview SSR Error:", error);
        res.status(500).send(indexHtml);
    }
});

// Handler for /search
app.get('/search', async (req, res) => {
    const query = (req.query.q || '').trim();

    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        fetchSettings(); // async refresh
    }

    let html = indexHtml;

    if (!query) {
        res.send(indexHtml);
        return;
    }

    try {
        console.log(`[SEO] Search SSR for: "${query}"`);

        // Search Subjects by Name (partial match fallback might be slow, so we do simple startMatch or just get few)
        // For actual search we might want to use a collection search if Firestore supports it well, 
        // or just fetch all and filter if it's small enough (temporary fix).
        // Best approach for now: fetch recent and filter, or just search by name.
        const subjectsRef = db.collection('subjects');
        const subjectsSnap = await subjectsRef.get(); // Subjects are usually relatively few
        const foundSubjects = [];
        subjectsSnap.forEach(doc => {
            const data = doc.data();
            if (data.name && data.name.toLowerCase().includes(query.toLowerCase())) {
                foundSubjects.push({ id: doc.id, ...data });
            }
        });

        // Search Images by Title
        const imagesRef = db.collection('images');
        // Simple case: fetch 40 newest images and filter
        const imagesSnap = await imagesRef.orderBy('createdAt', 'desc').limit(100).get();
        const foundImages = [];
        imagesSnap.forEach(doc => {
            const data = doc.data();
            if ((data.title && data.title.toLowerCase().includes(query.toLowerCase())) ||
                (data.category && data.category.toLowerCase().includes(query.toLowerCase()))) {
                foundImages.push({ id: doc.id, ...data });
            }
        });

        const title = `Search results for "${query}" - Miezeer Images`;
        const description = `Find editorial images and professional profiles for "${query}" on Miezeer Images.`;

        // Inject Meta
        html = html.replace('<title>Miezeer Images</title>', `<title>${title}</title>`);

        const metaTags = `
        <meta name="description" content="${description}">
        <meta property="og:title" content="${title}">
        <meta property="og:description" content="${description}">
        <meta property="og:url" content="https://miezeerimages.com/search?q=${encodeURIComponent(query)}">
        <meta name="twitter:title" content="${title}">
        <meta name="twitter:description" content="${description}">
        <script>window.INITIAL_SEARCH_RESULTS = ${JSON.stringify({ images: foundImages, subjects: foundSubjects })};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);
        res.send(html);

    } catch (error) {
        console.error("Search SSR Error:", error);
        res.status(500).send(indexHtml);
    }
});

// Fallback for everything else (if routed here)
app.get('*', async (req, res) => {
    // Refresh settings if stale
    if (Date.now() - settingsCache.lastUpdated > CACHE_TTL) {
        await fetchSettings();
    }
    let html = injectHeroPreload(indexHtml, settingsCache.data);
    res.send(html);
});

exports.ssr = onRequest({
    timeoutSeconds: 30,
    memory: "1GiB",
    maxInstances: 10,
    invoker: "public" // Explicitly make public to fix 403 Forbidden
}, app);
