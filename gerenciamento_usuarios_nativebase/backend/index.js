const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { ensureDatabase } = require('./db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');

const SECRET = process.env.JWT_SECRET || 'change_this_secret';

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 4000;

// Ensure DB and table exist, and seed admin
ensureDatabase().then(() => {
  console.log('Database ensured');
}).catch(err => {
  console.error('Error ensuring database:', err);
});

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  password: 'senha',
  port: 5432,
  database: 'gerenciamento_usuarios'
});

// Auth
app.post('/auth', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query('SELECT id, name, email, access_level, password FROM users WHERE email=$1', [email]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password || '');
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.access_level }, SECRET, { expiresIn: '8h' });
    res.json({ token, role: user.access_level, name: user.name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Middleware to protect routes
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'Missing token' });
  const parts = auth.split(' ');
  if (parts.length !== 2) return res.status(401).json({ error: 'Bad auth' });
  const token = parts[1];
  try {
    const decoded = jwt.verify(token, SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Role helpers
const isAdmin = (req) => req.user && req.user.role === 'Administrador';
const isGerencial = (req) => req.user && req.user.role === 'Gerencial';
const isVisual = (req) => req.user && req.user.role === 'Visualização';

// List users (all roles can access)
app.get('/users', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, email, access_level FROM users ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Create user (only admin)
app.post('/users', authMiddleware, async (req, res) => {
  try {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    const { name, email, access_level, password } = req.body;
    const hashed = await bcrypt.hash(password || 'changeme123', 10);
    const result = await pool.query('INSERT INTO users (name, email, access_level, password) VALUES ($1,$2,$3,$4) RETURNING id, name, email, access_level', [name,email,access_level,hashed]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Update user (admin or gerencial)
app.put('/users/:id', authMiddleware, async (req, res) => {
  try {
    if (!isAdmin(req) && !isGerencial(req)) return res.status(403).json({ error: 'Forbidden' });
    const { id } = req.params;
    const { name, email, access_level, password } = req.body;
    let hashed = undefined;
    if (password) hashed = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'UPDATE users SET name=$1, email=$2, access_level=$3' + (hashed ? ', password=$4' : '') + ' WHERE id=$5 RETURNING id,name,email,access_level',
      hashed ? [name,email,access_level,hashed,id] : [name,email,access_level,null,id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Delete user (admin only)
app.delete('/users/:id', authMiddleware, async (req, res) => {
  try {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    const { id } = req.params;
    await pool.query('DELETE FROM users WHERE id=$1', [id]);
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

// Start
app.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT}`);
});

// Apenas para criar admin inicial
// Acessar no navegador http://localhost:4000/seed-admin
app.get('/seed-admin', async (req, res) => {
  try {
    const hashed = await bcrypt.hash('Admin123!', 10);
    const result = await pool.query(
      "INSERT INTO users (name,email,access_level,password) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING RETURNING *",
      ['Administrador', 'admin@local', 'Administrador', hashed]
    );
    res.json(result.rows[0] || { message: 'Admin already exists' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erro ao criar admin' });
  }
});