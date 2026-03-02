// ==================== Application State ====================
const App = {
  currentPage: 'dashboard',
  user: null,
  sidebarCollapsed: false,
  darkMode: false,
  notifications: [],

  // Initialize application
  async init() {
    // Check authentication - use 'auth_token' (not 'token')
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token) {
      window.location.href = '/';
      return;
    }

    // Load user
    this.user = JSON.parse(localStorage.getItem('user') || 'null') || {};
    this.updateUserUI();

    // Load settings
    this.darkMode = Storage.get('darkMode', false);
    this.sidebarCollapsed = Storage.get('sidebarCollapsed', false);
    this.applySettings();

    // Setup event listeners
    this.setupEventListeners();

    // Load initial page
    this.navigate(window.location.hash.slice(1) || 'dashboard');

    // Start periodic updates
    this.startPeriodicUpdates();
  },

  updateUserUI() {
    document.getElementById('user-name').textContent = this.user.full_name || this.user.username;
    document.getElementById('user-role').textContent = 
      this.user.role === 'admin' ? 'مدير النظام' :
      this.user.role === 'accountant' ? 'محاسب' : 'مخزن';
    document.getElementById('user-avatar').textContent = 
      (this.user.full_name || this.user.username || 'A').charAt(0).toUpperCase();

    // Hide settings for non-admin
    if (this.user.role !== 'admin') {
      document.getElementById('settings-link')?.classList.add('hidden');
    }
  },

  applySettings() {
    // Dark mode
    if (this.darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.getElementById('theme-toggle').textContent = '☀️';
    }

    // Sidebar
    if (this.sidebarCollapsed) {
      document.getElementById('sidebar').classList.add('collapsed');
    }
  },

  setupEventListeners() {
    // Sidebar toggle
    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('collapsed');
      this.sidebarCollapsed = !this.sidebarCollapsed;
      Storage.set('sidebarCollapsed', this.sidebarCollapsed);
    });

    // Mobile menu
    document.getElementById('menu-toggle')?.addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('show');
    });

    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = link.dataset.page;
        this.navigate(page);
        document.getElementById('sidebar').classList.remove('show');
      });
    });

    // Hash change
    window.addEventListener('hashchange', () => {
      const page = window.location.hash.slice(1) || 'dashboard';
      this.navigate(page);
    });

    // Theme toggle
    document.getElementById('theme-toggle')?.addEventListener('click', () => {
      this.darkMode = !this.darkMode;
      document.documentElement.setAttribute('data-theme', this.darkMode ? 'dark' : '');
      document.getElementById('theme-toggle').textContent = this.darkMode ? '☀️' : '🌙';
      Storage.set('darkMode', this.darkMode);
    });

    // Logout
    document.getElementById('logout-btn')?.addEventListener('click', () => {
      UI.confirm('هل أنت متأكد من تسجيل الخروج؟', () => {
        localStorage.removeItem('auth_token');
        sessionStorage.removeItem('auth_token');
        localStorage.removeItem('user');
        window.location.href = '/';
      });
    });

    // Notifications
    document.getElementById('notifications-btn')?.addEventListener('click', () => {
      document.getElementById('notifications-panel').classList.toggle('show');
    });

    document.getElementById('close-notifications')?.addEventListener('click', () => {
      document.getElementById('notifications-panel').classList.remove('show');
    });

    // Backup
    document.getElementById('backup-btn')?.addEventListener('click', this.createBackup);

    // Global search
    const searchInput = document.getElementById('global-search');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((e) => {
        this.handleGlobalSearch(e.target.value);
      }, 300));
    }
  },

  // Navigation
  navigate(page) {
    this.currentPage = page;
    
    // Update active nav
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === page);
    });

    // Update hash
    window.location.hash = page;

    // Load page content
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="loading" style="padding: 40px; text-align: center;">جاري التحميل...</div>';

    // Call page loader
    const pageLoader = {
      dashboard: () => DashboardPage.load(),
      customers: () => CustomersPage.load(),
      products: () => ProductsPage.load(),
      invoices: () => InvoicesPage.load(),
      reports: () => ReportsPage.load(),
      settings: () => this.loadSettings()
    }[page];

    if (pageLoader) {
      pageLoader().catch(err => {
        content.innerHTML = UI.emptyState('⚠️', 'خطأ في التحميل', err.message);
      });
    } else {
      content.innerHTML = UI.emptyState('🔍', 'الصفحة غير موجودة', 'الصفحة المطلوبة غير موجودة');
    }
  },

  // Global search
  async handleGlobalSearch(query) {
    if (!query || query.length < 2) return;
    
    // Search in current page context
    const searchEvent = new CustomEvent('globalSearch', { detail: query });
    document.dispatchEvent(searchEvent);
  },

  // Create backup
  async createBackup() {
    try {
      UI.toast('جاري إنشاء النسخة الاحتياطية...', 'info');
      const result = await API.post('/api/backup');
      UI.toast('تم إنشاء النسخة الاحتياطية بنجاح', 'success');
      console.log('Backup created:', result.path);
    } catch (error) {
      UI.toast('فشل إنشاء النسخة الاحتياطية', 'error');
    }
  },

  // Load notifications
  async loadNotifications() {
    try {
      const result = await API.get('/api/notifications');
      this.notifications = result.notifications;
      
      // Update badge
      const dot = document.getElementById('notification-dot');
      if (result.unread_count > 0) {
        dot.classList.add('show');
      }

      // Update panel
      const list = document.getElementById('notifications-list');
      if (this.notifications.length === 0) {
        list.innerHTML = '<div class="empty-state" style="padding: 40px 20px;"><div class="empty-icon" style="width: 80px; height: 80px; font-size: 40px;">🔔</div><p>لا توجد إشعارات</p></div>';
        return;
      }

      list.innerHTML = this.notifications.map(n => `
        <div class="notification-item ${n.is_read ? 'read' : ''}" data-id="${n.id}">
          <div class="notification-icon">${this.getNotificationIcon(n.type)}</div>
          <div class="notification-content">
            <div class="notification-title">${n.title}</div>
            <div class="notification-text">${n.message}</div>
            <div class="notification-time">${Format.relativeTime(n.created_at)}</div>
          </div>
        </div>
      `).join('');

      // Mark as read on click
      list.querySelectorAll('.notification-item').forEach(item => {
        item.addEventListener('click', async () => {
          const id = item.dataset.id;
          await API.put(`/api/notifications/${id}/read`);
          item.classList.add('read');
        });
      });

    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  },

  getNotificationIcon(type) {
    const icons = {
      low_stock: '📦',
      payment: '💰',
      info: 'ℹ️',
      warning: '⚠️'
    };
    return icons[type] || '📌';
  },

  // Settings page
  loadSettings() {
    if (this.user.role !== 'admin') {
      document.getElementById('page-content').innerHTML = UI.emptyState('🔒', 'غير مصرح', 'ليس لديك صلاحية الوصول للإعدادات');
      return;
    }

    document.getElementById('page-content').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">⚙️ الإعدادات</h1>
      </div>
      
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">إدارة المستخدمين</h3>
          <button class="btn btn-primary" onclick="App.showAddUserModal()">
            <span>➕</span>
            <span>مستخدم جديد</span>
          </button>
        </div>
        <div class="card-body" id="users-container">
          <div class="loading" style="text-align: center; padding: 40px;">جاري التحميل...</div>
        </div>
      </div>
    `;

    this.loadUsers();
  },

  async loadUsers() {
    try {
      const users = await API.get('/api/users');
      const container = document.getElementById('users-container');
      
      container.innerHTML = `
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>المستخدم</th>
                <th>الدور</th>
                <th>الحالة</th>
                <th>آخر دخول</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              ${users.map(u => `
                <tr>
                  <td>
                    <div style="display: flex; align-items: center; gap: 12px;">
                      <div class="user-avatar" style="width: 40px; height: 40px; font-size: 14px;">
                        ${u.full_name.charAt(0)}
                      </div>
                      <div>
                        <div style="font-weight: 600;">${u.full_name}</div>
                        <div style="font-size: 12px; color: var(--gray-500);">${u.username}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="badge ${u.role === 'admin' ? 'badge-danger' : u.role === 'accountant' ? 'badge-info' : 'badge-warning'}">
                      ${u.role === 'admin' ? 'مدير' : u.role === 'accountant' ? 'محاسب' : 'مخزن'}
                    </span>
                  </td>
                  <td>
                    <span class="badge ${u.is_active ? 'badge-success' : 'badge-danger'}">
                      ${u.is_active ? 'نشط' : 'معطل'}
                    </span>
                  </td>
                  <td>${u.last_login ? Format.relativeTime(u.last_login) : '从未'}</td>
                  <td>
                    <div class="actions">
                      <button class="btn btn-sm btn-secondary" onclick="App.resetPassword(${u.id})">إعادة تعيين</button>
                      <button class="btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-success'}" 
                              onclick="App.toggleUser(${u.id}, ${!u.is_active})">
                        ${u.is_active ? 'تعطيل' : 'تفعيل'}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      document.getElementById('users-container').innerHTML = 
        UI.emptyState('⚠️', 'خطأ', 'فشل تحميل المستخدمين');
    }
  },

  showAddUserModal() {
    UI.modal('إضافة مستخدم جديد', `
      <form id="add-user-form">
        <div class="form-grid">
          <div class="form-group">
            <label>اسم المستخدم *</label>
            <input type="text" name="username" class="form-control" required>
          </div>
          <div class="form-group">
            <label>الاسم الكامل *</label>
            <input type="text" name="full_name" class="form-control" required>
          </div>
          <div class="form-group">
            <label>كلمة المرور *</label>
            <input type="password" name="password" class="form-control" required minlength="6">
          </div>
          <div class="form-group">
            <label>البريد الإلكتروني</label>
            <input type="email" name="email" class="form-control">
          </div>
          <div class="form-group">
            <label>الهاتف</label>
            <input type="tel" name="phone" class="form-control">
          </div>
          <div class="form-group">
            <label>الدور *</label>
            <select name="role" class="form-control" required>
              <option value="accountant">محاسب</option>
              <option value="inventory">مخزن</option>
              <option value="admin">مدير</option>
            </select>
          </div>
        </div>
      </form>
    `, [
      { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
      { text: 'حفظ', class: 'btn-primary', onclick: 'App.submitAddUser()', id: 'save-user-btn' }
    ]);
  },

  async submitAddUser() {
    const form = document.getElementById('add-user-form');
    if (!Form.validate(form)) return;

    const data = Form.serialize(form);
    const btn = document.getElementById('save-user-btn');
    UI.loading(btn, true);

    try {
      await API.post('/api/users', data);
      UI.closeModal();
      UI.toast('تم إضافة المستخدم بنجاح', 'success');
      this.loadUsers();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  },

  startPeriodicUpdates() {
    // Load notifications initially and every 30 seconds
    this.loadNotifications();
    setInterval(() => this.loadNotifications(), 30000);

    // Check low stock
    setInterval(async () => {
      try {
        const stats = await API.get('/api/dashboard?period=today');
        const badge = document.getElementById('stock-badge');
        if (badge && stats.low_stock > 0) {
          badge.textContent = stats.low_stock;
          badge.style.display = 'flex';
        }
      } catch (e) {}
    }, 60000);
  }
};

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => App.init());