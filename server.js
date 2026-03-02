import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3000;

// JWT Secret
const JWT_SECRET = 'your-secret-key-change-in-production';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Database setup
const DB_PATH = path.join(__dirname, 'database', 'accounting.db');

async function getDB() {
  return open({
    filename: DB_PATH,
    driver: sqlite3.Database
  });
}

async function initDatabase() {
  const db = await getDB();
  
  // Users table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT DEFAULT 'accountant',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Check if admin exists
  const admin = await db.get('SELECT * FROM users WHERE username = ?', ['admin']);
  if (!admin) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await db.run(`
      INSERT INTO users (username, password_hash, full_name, role)
      VALUES (?, ?, ?, ?)
    `, ['admin', hashedPassword, 'System Administrator', 'admin']);
    console.log('✅ Default admin created: admin / admin123');
  }
  
  await db.close();
}

// Auth Middleware - SIMPLIFIED
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.substring(7); // Remove "Bearer "
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    console.log('Token verification failed:', error.message);
    res.status(401).json({ error: 'Invalid token' });
  }
}
// Generate Token
function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// ==================== ROUTES ====================

// Login API
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const db = await getDB();
    
    const user = await db.get('SELECT * FROM users WHERE username = ? AND is_active = 1', [username]);
    
    if (!user || !await bcrypt.compare(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);
    
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role
      }
    });
    
    await db.close();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dashboard API - with debug
app.get('/api/dashboard', authenticate, async (req, res) => {
  console.log('✅ Dashboard API called by user:', req.user?.username || 'unknown');
  res.json({
    sales: 15000,
    profit: 5000,
    customers: 25,
    products: 150,
    invoices: 45,
    low_stock: 3
  });
});

// ==================== FRONTEND ====================

// Login page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// App/Dashboard page
app.get('/app', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
await initDatabase();

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════╗
║                                                   ║
║   ✅ Server running on http://localhost:${PORT}      ║
║                                                   ║
║   📊 Login: admin / admin123                      ║
║                                                   ║
╚═══════════════════════════════════════════════════╝
  `);
});