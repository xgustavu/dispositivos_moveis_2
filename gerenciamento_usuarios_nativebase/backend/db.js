const { Client } = require('pg');
const bcrypt = require('bcrypt');

async function ensureDatabase() {
  // connect to default postgres DB to create database if missing
  const client = new Client({
    user: 'postgres',
    host: 'localhost',
    password: 'senha',
    port: 5432,
    database: 'postgres'
  });
  await client.connect();
  const dbName = 'gerenciamento_usuarios';
  const res = await client.query(`SELECT 1 FROM pg_database WHERE datname=$1`, [dbName]);
  if (res.rowCount === 0) {
    await client.query(`CREATE DATABASE ${dbName}`);
    console.log('Created database', dbName);
  } else {
    console.log('Database exists:', dbName);
  }
  await client.end();

  // connect to target DB and ensure table/columns
  const client2 = new Client({
    user: 'postgres',
    host: 'localhost',
    password: 'senha',
    port: 5432,
    database: dbName
  });
  await client2.connect();

  // Create table if not exists with expected columns
  await client2.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(200) NOT NULL,
      email VARCHAR(200) UNIQUE NOT NULL,
      access_level VARCHAR(50) NOT NULL,
      password VARCHAR(200)
    )
  `);

  // Ensure missing columns exist (in case table existed from older schema)
  const needed = [
    { name: 'name', def: "VARCHAR(200) NOT NULL" },
    { name: 'email', def: "VARCHAR(200) UNIQUE NOT NULL" },
    { name: 'access_level', def: "VARCHAR(50) NOT NULL" },
    { name: 'password', def: "VARCHAR(200)" }
  ];
  for (const col of needed) {
    try {
      await client2.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${col.name} ${col.def}`);
    } catch (e) {
      console.warn('Could not add column', col.name, e.message);
    }
  }

  // Seed admin user (only if not exists)
  const adminEmail = 'admin@local';
  const adminPass = 'Admin123!';
  const r = await client2.query('SELECT id FROM users WHERE email=$1', [adminEmail]);
  if (r.rowCount === 0) {
    const hashed = await bcrypt.hash(adminPass, 10);
    await client2.query('INSERT INTO users (name,email,access_level,password) VALUES ($1,$2,$3,$4)', ['Administrador', adminEmail, 'Administrador', hashed]);
    console.log('Seeded admin user -> email:', adminEmail, 'password:', adminPass);
  } else {
    console.log('Admin user already exists');
  }

  await client2.end();
}

module.exports = { ensureDatabase };
