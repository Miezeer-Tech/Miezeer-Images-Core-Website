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
exports.proxyDownload = onRequest({ timeoutSeconds: 300, memory: "1GiB", maxInstances: 10 }, async (req, res) => {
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
        console.log(`[Proxy V2] Start fetch: ${url}`);

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0'
            }
        });

        if (!response.ok) {
            console.error(`[Proxy] Remote error: ${response.status}`);
            res.status(response.status).send(`Remote error: ${response.status}`);
            return;
        }

        const contentType = response.headers.get('content-type') || 'application/octet-stream';
        const safeFilename = (filename || 'download').replace(/[^a-zA-Z0-9.\-_]/g, '_');

        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);

        if (response.body) {
            Readable.fromWeb(response.body).pipe(res);
        } else {
            res.status(500).send("No response body");
        }

    } catch (error) {
        console.error('[Proxy] Error:', error);
        if (!res.headersSent) {
            res.status(500).send(`Proxy failed: ${error.message}`);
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
        <meta name="twitter:card" content="summary_large_image">
        <script>window.INITIAL_SUBJECT = ${JSON.stringify(subject)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);
        console.log(`[SEO] Injected tags for ${slug}`);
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
        <meta name="twitter:card" content="summary_large_image">
        <script>window.INITIAL_EVENT = ${JSON.stringify(event)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);
        console.log(`[SEO] Injected tags for event ${slug}`);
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
        <meta name="twitter:card" content="summary_large_image">
        <script>window.INITIAL_INTERVIEW = ${JSON.stringify(interview)};</script>
        <script>window.INITIAL_SETTINGS = ${JSON.stringify(settingsCache.data)};</script>
      `;

        html = html.replace('</head>', `${metaTags}\n</head>`);
        console.log(`[SEO] Injected tags for interview ${slug}`);
        res.send(html);

    } catch (error) {
        console.error("Interview SSR Error:", error);
        res.status(500).send(indexHtml);
    }
});

// Fallback for everything else (if routed here)
app.get('*', (req, res) => {
    res.send(indexHtml);
});

exports.ssr = onRequest({
    timeoutSeconds: 30,
    memory: "1GiB",
    maxInstances: 10,
    invoker: "public" // Explicitly make public to fix 403 Forbidden
}, app);
