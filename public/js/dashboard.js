const DashboardPage = {
  chartData: null,

  async load() {
    const period = new URLSearchParams(window.location.search).get('period') || 'month';
    
    document.getElementById('page-content').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">📊 لوحة التحكم</h1>
        <div class="page-actions">
          <select class="form-control" id="period-filter" onchange="DashboardPage.changePeriod(this.value)">
            <option value="today" ${period === 'today' ? 'selected' : ''}>اليوم</option>
            <option value="week" ${period === 'week' ? 'selected' : ''}>آخر 7 أيام</option>
            <option value="month" ${period === 'month' ? 'selected' : ''}>آخر 30 يوم</option>
            <option value="year" ${period === 'year' ? 'selected' : ''}>آخر سنة</option>
          </select>
        </div>
      </div>

      <div class="stats-grid" id="stats-grid">
        ${this.renderSkeletonStats()}
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 20px; margin-bottom: 24px;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">📈 المبيعات والمشتريات</h3>
          </div>
          <div class="card-body">
            <div class="chart-container" id="sales-chart">
              <div class="loading" style="text-align: center; padding: 60px;">جاري التحميل...</div>
            </div>
          </div>
        </div>
        
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">⚠️ تنبيهات المخزون</h3>
          </div>
          <div class="card-body" id="alerts-container">
            <div class="loading" style="text-align: center; padding: 40px;">جاري التحميل...</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">🕐 النشاط الأخير</h3>
        </div>
        <div class="card-body">
          <div id="activity-list">
            <div class="loading" style="text-align: center; padding: 40px;">جاري التحميل...</div>
          </div>
        </div>
      </div>
    `;

    await this.loadData(period);
  },

  renderSkeletonStats() {
    return Array(5).fill(0).map((_, i) => `
      <div class="stat-card">
        <div class="stat-icon" style="background: #E5E7EB;"></div>
        <div class="stat-content">
          <div class="stat-label" style="background: #E5E7EB; height: 14px; width: 80px; border-radius: 4px;"></div>
          <div class="stat-value" style="background: #E5E7EB; height: 32px; width: 120px; border-radius: 4px; margin: 8px 0;"></div>
        </div>
      </div>
    `).join('');
  },

  async loadData(period) {
    try {
      const data = await API.get(`/api/dashboard?period=${period}`);
      this.chartData = data.chartData;

      this.renderStats(data);
      this.renderChart();
      this.renderAlerts(data);
      this.renderActivity(data.recentActivity);

    } catch (error) {
      document.getElementById('stats-grid').innerHTML = 
        UI.emptyState('⚠️', 'خطأ في التحميل', error.message);
    }
  },

  renderStats(data) {
    const stats = [
      { 
        icon: '💰', color: 'blue', 
        label: 'إجمالي المبيعات', 
        value: Format.currency(data.sales),
        change: data.sales > 0 ? '↑ نشط' : 'لا يوجد نشاط'
      },
      { 
        icon: '💵', color: 'green', 
        label: 'الأرباح الصافية', 
        value: Format.currency(data.profit),
        change: data.profit > 0 ? '↑ ربح' : 'لا يوجد ربح'
      },
      { 
        icon: '👥', color: 'purple', 
        label: 'العملاء النشطين', 
        value: Format.number(data.customers),
        change: 'إجمالي العملاء'
      },
      { 
        icon: '📦', color: 'orange', 
        label: 'المنتجات', 
        value: Format.number(data.products),
        change: data.low_stock > 0 ? `⚠️ ${data.low_stock} منخفض` : 'مخزون جيد'
      },
      { 
        icon: '📋', color: 'red', 
        label: 'الفواتير', 
        value: Format.number(data.invoices),
        change: 'فواتير الفترة'
      }
    ];

    document.getElementById('stats-grid').innerHTML = stats.map(s => `
      <div class="stat-card">
        <div class="stat-icon ${s.color}">${s.icon}</div>
        <div class="stat-content">
          <div class="stat-label">${s.label}</div>
          <div class="stat-value">${s.value}</div>
          <div class="stat-change ${s.change.includes('↑') ? 'positive' : s.change.includes('⚠️') ? 'negative' : ''}">
            ${s.change}
          </div>
        </div>
      </div>
    `).join('');
  },

  renderChart() {
    if (!this.chartData || this.chartData.length === 0) {
      document.getElementById('sales-chart').innerHTML = 
        UI.emptyState('📊', 'لا توجد بيانات', 'لا توجد بيانات كافية لعرض الرسم البياني');
      return;
    }

    const maxValue = Math.max(...this.chartData.map(d => Math.max(d.sales, d.purchases)));
    const months = this.chartData.map(d => {
      const [year, month] = d.month.split('-');
      return `${month}/${year.slice(2)}`;
    });

    document.getElementById('sales-chart').innerHTML = `
      <div class="chart-bar">
        ${this.chartData.map((d, i) => `
          <div class="chart-bar-item">
            <div class="chart-bar-fill" 
                 style="height: ${maxValue > 0 ? (d.sales / maxValue * 180) : 0}px;"
                 data-value="${Format.currency(d.sales, '')}"></div>
            <div class="chart-bar-label">${months[i]}</div>
          </div>
        `).join('')}
      </div>
      <div style="display: flex; justify-content: center; gap: 24px; margin-top: 16px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="width: 16px; height: 16px; background: var(--primary); border-radius: 4px;"></div>
          <span style="font-size: 13px; color: var(--gray-500);">المبيعات</span>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="width: 16px; height: 16px; background: var(--warning); border-radius: 4px;"></div>
          <span style="font-size: 13px; color: var(--gray-500);">المشتريات</span>
        </div>
      </div>
    `;
  },

  renderAlerts(data) {
    // This would show low stock items from notifications
    const container = document.getElementById('alerts-container');
    
    if (!data.notifications || data.notifications.length === 0) {
      container.innerHTML = UI.emptyState('✅', 'لا توجد تنبيهات', 'جميع المخزونات في حالة جيدة');
      return;
    }

    container.innerHTML = data.notifications.slice(0, 5).map(n => `
      <div style="display: flex; align-items: flex-start; gap: 12px; padding: 12px; background: ${n.type === 'low_stock' ? '#FEF3C7' : '#DBEAFE'}; border-radius: 8px; margin-bottom: 8px;">
        <span style="font-size: 20px;">${n.type === 'low_stock' ? '⚠️' : 'ℹ️'}</span>
        <div style="flex: 1;">
          <div style="font-weight: 600; font-size: 13px; margin-bottom: 4px;">${n.title}</div>
          <div style="font-size: 12px; color: var(--gray-500);">${n.message}</div>
        </div>
      </div>
    `).join('');
  },

  renderActivity(activities) {
    const container = document.getElementById('activity-list');
    
    if (!activities || activities.length === 0) {
      container.innerHTML = UI.emptyState('🕐', 'لا يوجد نشاط', 'لم يتم تسجيل أي نشاط بعد');
      return;
    }

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        ${activities.map(a => `
          <div style="display: flex; align-items: flex-start; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--gray-100);">
            <div style="width: 40px; height: 40px; background: var(--primary-light); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0;">
              ${this.getActivityIcon(a.action)}
            </div>
            <div style="flex: 1;">
              <div style="font-weight: 500; margin-bottom: 4px;">
                ${this.getActivityText(a)}
              </div>
              <div style="font-size: 12px; color: var(--gray-500);">
                ${a.user_name || 'النظام'} • ${Format.relativeTime(a.created_at)}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  },

  getActivityIcon(action) {
    const icons = {
      create_invoice: '📝',
      create_customer: '👤',
      create_product: '📦',
      update_product: '✏️',
      adjust_stock: '📊',
      create_user: '👥',
      password_changed: '🔒',
      create_backup: '💾'
    };
    return icons[action] || '📌';
  },

  getActivityText(activity) {
    const texts = {
      create_invoice: `إنشاء فاتورة ${activity.details?.invoice_number || ''}`,
      create_customer: `إضافة عميل جديد: ${activity.details?.name || ''}`,
      create_product: `إضافة منتج: ${activity.details?.name || ''}`,
      update_product: `تحديث منتج: ${activity.details?.name || ''}`,
      adjust_stock: `تعديل مخزون: ${activity.details?.old_quantity} → ${activity.details?.new_quantity}`,
      create_user: `إضافة مستخدم: ${activity.details?.username || ''}`,
      password_changed: 'تغيير كلمة المرور',
      create_backup: 'إنشاء نسخة احتياطية'
    };
    return texts[activity.action] || activity.action;
  },

  changePeriod(period) {
    const url = new URL(window.location);
    url.searchParams.set('period', period);
    window.history.pushState({}, '', url);
    this.loadData(period);
  }
};

window.DashboardPage = DashboardPage;