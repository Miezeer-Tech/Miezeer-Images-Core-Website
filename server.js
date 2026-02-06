
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { router } from './backend/routes.js'; // Ensure we use .js extension for imports
import { db } from './backend/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8080;

// Infrastructure: Trust proxies (Heroku, Google Cloud, Vercel, Nginx)
app.set('trust proxy', 1);

// Middleware
app.use(cors());
app.use(express.json());

// Force HTTPS in Production
// This ensures that if the infrastructure supports HTTPS, users are forced to use it.
app.use((req, res, next) => {
  // Check if we are in production and if the incoming request is plain HTTP
  if (process.env.NODE_ENV === 'production' && req.headers['x-forwarded-proto'] !== 'https') {
    return res.redirect(`https://${req.headers.host}${req.url}`);
  }
  next();
});

// 1. Serve API Routes
app.use('/api', router);

// 2. Serve Static React Files (Vite Build)
app.use(express.static(path.join(__dirname, 'dist')));

// 3. Handle SPA Routing (Redirect all other requests to index.html)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Start Server
app.listen(PORT, async () => {
  console.log(`Production server running on port ${PORT}`);
  try {
    // Optional: Test DB connection on startup
    await db.query('SELECT NOW()');
    console.log('Database connected successfully');
  } catch (err) {
    console.error('Database connection warning:', err.message);
  }
});
