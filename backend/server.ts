
import express from 'express';
import cors from 'cors';
import { router } from './routes.js';
import { db } from './db.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Infrastructure: Trust proxies (Heroku, Google Cloud, Vercel, Nginx)
// This allows the app to correctly identify if a request is HTTPS or HTTP via headers
app.set('trust proxy', 1);

// Middleware
app.use(cors() as any);
app.use(express.json() as any);

// Force HTTPS in Production
// If the app is running in production and the request is NOT secure, redirect to HTTPS.
app.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production' && req.headers['x-forwarded-proto'] !== 'https') {
    return res.redirect(`https://${req.headers.host}${req.url}`);
  }
  next();
});

// API Routes
app.use('/api', router);

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Start Server
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);

  // Test DB connection
  try {
    const res = await db.query('SELECT NOW()');
    console.log('Database connected successfully:', res.rows[0]);
  } catch (err) {
    console.error('Database connection failed:', err);
  }
});
