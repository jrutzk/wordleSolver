const express = require('express');
const { Pool } = require('pg');

const app = express();
const port = process.env.PORT || 3003;

// Placeholder: replace with your real DATABASE_URL or set env var
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://app_user:tiger1@localhost:5432/postgres';

const pool = new Pool({ connectionString: DATABASE_URL });

app.use(express.json());

// Development-friendly Content Security Policy (override restrictive defaults)
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', `default-src 'self' 'unsafe-inline' data:; connect-src 'self' http://localhost:${port}; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`);
  next();
});

// Serve static frontend files from project root
const path = require('path');
app.use(express.static(path.join(__dirname)));

// Ensure root serves index.html
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// Simple CORS for local dev
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.post('/submit', async (req, res) => {
  const { greens = [], yellows = [], greys = [] } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const g of greens) {
      // avoid unique-constraint failures if a row for this position already exists
      await client.query('INSERT INTO wordle.green (position, letter) VALUES ($1, $2) ON CONFLICT (position) DO NOTHING;', [g.pos, g.letter]);
    }
    for (const y of yellows) {
      await client.query('INSERT INTO wordle.yellow (position, letter) VALUES ($1, $2);', [y.pos, y.letter]);
    }
    for (const gr of greys) {
      await client.query('INSERT INTO wordle.grey (letter) VALUES ($1);', [gr.letter]);
    }

    await client.query('COMMIT');

    // Return success; client will fetch latest suggestion lists separately
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('DB error', err);
    res.status(500).json({ success: false, error: String(err) });
  } finally {
    client.release();
  }
});

// Return remaining answers (answers column)
app.get('/remaining', async (req, res) => {
  try {
    const result = await pool.query('SELECT answers FROM wordle.remaining_answers LIMIT 50;');
    const arr = result.rows.map(r => r.answers);
    res.json(arr);
  } catch (err) {
    console.error('Remaining query error', err);
    res.status(500).json({ error: String(err) });
  }
});

// Return count of remaining answers
app.get('/remaining-count', async (req, res) => {
  try {
    const result = await pool.query('SELECT count(*)::bigint AS cnt FROM wordle.remaining_answers;');
    const cnt = result.rows[0] ? Number(result.rows[0].cnt) : 0;
    res.json({ count: cnt });
  } catch (err) {
    console.error('Remaining count error', err);
    res.status(500).json({ error: String(err) });
  }
});

// Return best next guesses with their sum
app.get('/best', async (req, res) => {
  try {
    const result = await pool.query('SELECT guess, sum FROM wordle.best_guesses_unfiltered ORDER BY sum DESC LIMIT 10;');
    res.json(result.rows);
  } catch (err) {
    console.error('Best query error', err);
    res.status(500).json({ error: String(err) });
  }
});

app.post('/reset', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CALL wordle.reset();');
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Reset error', err);
    res.status(500).json({ success: false, error: String(err) });
  } finally {
    client.release();
  }
});

app.listen(port, () => console.log(`Server listening on port ${port}. Database URL: ${DATABASE_URL}`));
