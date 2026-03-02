import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'database', 'accounting.db');

// Database connection pool
let dbInstance = null;

export const getDB = async () => {
  if (!dbInstance) {
    dbInstance = await open({
      filename: DB_PATH,
      driver: sqlite3.Database
    });
    await dbInstance.exec('PRAGMA foreign_keys = ON');
    await dbInstance.exec('PRAGMA journal_mode = WAL');
  }
  return dbInstance;
};

// Close database
export const closeDB = async () => {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
  }
};

// Initialize all tables
export const initializeDatabase = async () => {
  const db = await getDB();
  
  // Users table with roles
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      role TEXT CHECK(role IN ('admin', 'accountant', 'inventory')) DEFAULT 'accountant',
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME
    )
  `);

  // Activity log
  await db.exec(`
    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Categories
  await db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      color TEXT DEFAULT '#3B82F6',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Customers
  await db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      notes TEXT,
      balance REAL DEFAULT 0,
      credit_limit REAL DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Suppliers
  await db.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT,
      balance REAL DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Products
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      category_id INTEGER,
      purchase_price REAL DEFAULT 0,
      sale_price REAL DEFAULT 0,
      quantity INTEGER DEFAULT 0,
      min_stock INTEGER DEFAULT 5,
      unit TEXT DEFAULT 'piece',
      image_path TEXT,
      barcode TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    )
  `);

  // Customer special prices
  await db.exec(`
    CREATE TABLE IF NOT EXISTS customer_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      special_price REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      UNIQUE(customer_id, product_id)
    )
  `);

  // Product price history
  await db.exec(`
    CREATE TABLE IF NOT EXISTS price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      old_purchase_price REAL,
      new_purchase_price REAL,
      old_sale_price REAL,
      new_sale_price REAL,
      changed_by INTEGER,
      reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (changed_by) REFERENCES users(id)
    )
  `);

  // Invoices
  await db.exec(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE NOT NULL,
      type TEXT CHECK(type IN ('sale', 'purchase', 'return_sale', 'return_purchase')) NOT NULL,
      customer_id INTEGER,
      supplier_id INTEGER,
      user_id INTEGER NOT NULL,
      subtotal REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      tax_amount REAL DEFAULT 0,
      total REAL DEFAULT 0,
      paid_amount REAL DEFAULT 0,
      payment_status TEXT CHECK(payment_status IN ('paid', 'partial', 'unpaid')) DEFAULT 'unpaid',
      payment_method TEXT DEFAULT 'cash',
      notes TEXT,
      invoice_date DATE DEFAULT CURRENT_DATE,
      due_date DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Invoice items
  await db.exec(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // Inventory transactions
  await db.exec(`
    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT CHECK(type IN ('in', 'out', 'adjustment')) NOT NULL,
      quantity INTEGER NOT NULL,
      reference_type TEXT,
      reference_id INTEGER,
      notes TEXT,
      user_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Notifications
  await db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      link TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Settings
  await db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create default admin user
  const adminExists = await db.get('SELECT id FROM users WHERE username = ?', ['admin']);
  if (!adminExists) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await db.run(`
      INSERT INTO users (username, password_hash, full_name, email, role)
      VALUES (?, ?, ?, ?, ?)
    `, ['admin', hashedPassword, 'System Administrator', 'admin@local.com', 'admin']);
    console.log('Default admin created: admin / admin123');
  }

  // Create default category
  const categoryExists = await db.get('SELECT id FROM categories WHERE name = ?', ['General']);
  if (!categoryExists) {
    await db.run('INSERT INTO categories (name, description) VALUES (?, ?)', 
      ['General', 'Default category for products']);
  }

  console.log('Database initialized successfully');
  return db;
};

// Log activity
export const logActivity = async (userId, action, entityType = null, entityId = null, details = null) => {
  const db = await getDB();
  await db.run(`
    INSERT INTO activity_log (user_id, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?)
  `, [userId, action, entityType, entityId, details ? JSON.stringify(details) : null]);
};

// Create notification
export const createNotification = async (type, title, message, link = null) => {
  const db = await getDB();
  await db.run(`
    INSERT INTO notifications (type, title, message, link)
    VALUES (?, ?, ?, ?)
  `, [type, title, message, link]);
};

// Check low stock and create notifications
export const checkLowStock = async () => {
  const db = await getDB();
  const lowStockProducts = await db.all(`
    SELECT id, name, quantity, min_stock FROM products 
    WHERE quantity <= min_stock AND is_active = 1
  `);
  
  for (const product of lowStockProducts) {
    const exists = await db.get(`
      SELECT id FROM notifications 
      WHERE type = 'low_stock' AND link = ? AND is_read = 0
    `, [`/products?id=${product.id}`]);
    
    if (!exists) {
      await createNotification(
        'low_stock',
        'تنبيه نفاد المخزون',
        `المنتج "${product.name}" وصل للحد الأدنى (${product.quantity} متبقي)`,
        `/products?id=${product.id}`
      );
    }
  }
};

// Backup database
export const backupDatabase = async () => {
  const db = await getDB();
  const backupPath = path.join(__dirname, 'database', `backup_${Date.now()}.db`);
  await db.backup(backupPath);
  return backupPath;
};

// Dashboard statistics
export const getDashboardStats = async (period = 'month') => {
  const db = await getDB();
  
  let dateFilter = '';
  switch(period) {
    case 'today':
      dateFilter = "DATE(invoice_date) = DATE('now')";
      break;
    case 'week':
      dateFilter = "invoice_date >= DATE('now', '-7 days')";
      break;
    case 'month':
      dateFilter = "invoice_date >= DATE('now', '-30 days')";
      break;
    case 'year':
      dateFilter = "invoice_date >= DATE('now', '-1 year')";
      break;
    default:
      dateFilter = '1=1';
  }

  // Sales statistics
  const salesStats = await db.get(`
    SELECT 
      COALESCE(SUM(total), 0) as total_sales,
      COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total ELSE paid_amount END), 0) as collected,
      COUNT(*) as invoice_count
    FROM invoices 
    WHERE type = 'sale' AND ${dateFilter}
  `);

  // Purchases
  const purchaseStats = await db.get(`
    SELECT COALESCE(SUM(total), 0) as total_purchases
    FROM invoices 
    WHERE type = 'purchase' AND ${dateFilter}
  `);

  // Profit calculation
  const profitData = await db.all(`
    SELECT 
      ii.quantity,
      ii.unit_price,
      p.purchase_price
    FROM invoice_items ii
    JOIN invoices i ON ii.invoice_id = i.id
    JOIN products p ON ii.product_id = p.id
    WHERE i.type = 'sale' AND ${dateFilter.replace('invoice_date', 'i.invoice_date')}
  `);

  const totalProfit = profitData.reduce((sum, item) => {
    return sum + ((item.unit_price - item.purchase_price) * item.quantity);
  }, 0);

  // Counts
  const counts = await db.get(`
    SELECT 
      (SELECT COUNT(*) FROM customers WHERE is_active = 1) as customers,
      (SELECT COUNT(*) FROM products WHERE is_active = 1) as products,
      (SELECT COUNT(*) FROM invoices WHERE ${dateFilter}) as invoices,
      (SELECT COUNT(*) FROM products WHERE quantity <= min_stock AND is_active = 1) as low_stock
  `);

  // Chart data (last 12 months)
  const chartData = await db.all(`
    SELECT 
      strftime('%Y-%m', invoice_date) as month,
      SUM(CASE WHEN type = 'sale' THEN total ELSE 0 END) as sales,
      SUM(CASE WHEN type = 'purchase' THEN total ELSE 0 END) as purchases
    FROM invoices
    WHERE invoice_date >= DATE('now', '-12 months')
    GROUP BY month
    ORDER BY month
  `);

  // Recent activity
  const recentActivity = await db.all(`
    SELECT al.*, u.full_name as user_name
    FROM activity_log al
    LEFT JOIN users u ON al.user_id = u.id
    ORDER BY al.created_at DESC
    LIMIT 10
  `);

  // Unread notifications
  const notifications = await db.all(`
    SELECT * FROM notifications 
    WHERE is_read = 0 
    ORDER BY created_at DESC 
    LIMIT 5
  `);

  return {
    sales: salesStats.total_sales,
    profit: totalProfit,
    collected: salesStats.collected,
    purchases: purchaseStats.total_purchases,
    ...counts,
    chartData,
    recentActivity,
    notifications
  };
};