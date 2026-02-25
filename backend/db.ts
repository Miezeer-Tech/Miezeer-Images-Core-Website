
import pg from 'pg';
const { Pool } = pg;

/**
 * Database configuration.
 * DATABASE_URL should point to the PostgreSQL connection string.
 * Format: postgres://user:pass@host:port/dbname
 */
const connectionString = process.env.DATABASE_URL;

if (!connectionString && process.env.NODE_ENV === 'production') {
  console.warn("WARNING: DATABASE_URL not found in environment. Cloud SQL connection will fail.");
}

const pool = new Pool({
  connectionString: connectionString || 'postgresql://postgres:Runforestrun007@localhost:5432/postgres',
  // Cloud SQL connections over Unix sockets don't typically require SSL 
  // because the traffic doesn't leave the Google internal network.
  ssl: process.env.NODE_ENV === 'production' ? false : { rejectUnauthorized: false }
});

export const db = {
  query: (text: string, params?: any[]) => pool.query(text, params),
  getClient: () => pool.connect()
};
