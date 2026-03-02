const ReportsPage = {
  currentReport: 'sales',

  async load() {
    document.getElementById('page-content').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">📈 التقارير والإحصائيات</h1>
        <div class="page-actions">
          <button class="btn btn-secondary" onclick="ReportsPage.exportReport()">
            <span>📥</span>
            <span>تصدير</span>
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="tabs" style="margin: 0; border: none;">
            <button class="tab active" onclick="ReportsPage.switchReport('sales')">المبيعات</button>
            <button class="tab" onclick="ReportsPage.switchReport('products')">المنتجات</button>
            <button class="tab" onclick="ReportsPage.switchReport('customers')">العملاء</button>
            <button class="tab" onclick="ReportsPage.switchReport('profit')">الأرباح</button>
          </div>
        </div>
        <div class="card-body">
          <div style="display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap;">
            <input type="date" id="date-from" class="form-control" style="width: 150px;">
            <input type="date" id="date-to" class="form-control" style="width: 150px;">
            <button class="btn btn-primary" onclick="ReportsPage.loadCurrentReport()">تطبيق</button>
          </div>
          <div id="report-content">
            <div class="loading" style="text-align: center; padding: 60px;">اختر نوع التقرير</div>
          </div>
        </div>
      </div>
    `;

    // Set default dates
    const today = new Date().toISOString().split('T')[0];
    const lastMonth = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    document.getElementById('date-to').value = today;
    document.getElementById('date-from').value = lastMonth;

    this.loadCurrentReport();
  },

  switchReport(type) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    this.currentReport = type;
    this.loadCurrentReport();
  },

  async loadCurrentReport() {
    const from = document.getElementById('date-from').value;
    const to = document.getElementById('date-to').value;
    
    const loaders = {
      sales: () => this.loadSalesReport(from, to),
      products: () => this.loadProductsReport(from, to),
      customers: () => this.loadCustomersReport(),
      profit: () => this.loadProfitReport(from, to)
    };

    document.getElementById('report-content').innerHTML = 
      '<div class="loading" style="text-align: center; padding: 60px;">جاري التحميل...</div>';
    
    await loaders[this.currentReport]();
  },

  async loadSalesReport(from, to) {
    try {
      const data = await API.get(`/api/reports/sales?date_from=${from}&date_to=${to}`);
      
      const totalSales = data.reduce((sum, d) => sum + d.total_sales, 0);
      const totalInvoices = data.reduce((sum, d) => sum + d.invoice_count, 0);

      document.getElementById('report-content').innerHTML = `
        <div class="stats-grid" style="margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-icon blue">💰</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي المبيعات</div>
              <div class="stat-value">${Format.currency(totalSales)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">📝</div>
            <div class="stat-content">
              <div class="stat-label">عدد الفواتير</div>
              <div class="stat-value">${Format.number(totalInvoices)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon purple">📊</div>
            <div class="stat-content">
              <div class="stat-label">متوسط قيمة الفاتورة</div>
              <div class="stat-value">${Format.currency(totalInvoices ? totalSales / totalInvoices : 0)}</div>
            </div>
          </div>
        </div>

        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>الفترة</th>
                <th>عدد الفواتير</th>
                <th>إجمالي المبيعات</th>
                <th>التحصيل</th>
                <th>المستحق</th>
              </tr>
            </thead>
            <tbody>
              ${data.map(d => `
                <tr>
                  <td>${d.period}</td>
                  <td>${Format.number(d.invoice_count)}</td>
                  <td style="font-weight: 600;">${Format.currency(d.total_sales)}</td>
                  <td style="color: var(--secondary);">${Format.currency(d.total_paid)}</td>
                  <td style="color: ${d.total_due > 0 ? 'var(--danger)' : 'var(--gray-500)'};">
                    ${Format.currency(d.total_due)}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      document.getElementById('report-content').innerHTML = 
        UI.emptyState('⚠️', 'خطأ', error.message);
    }
  },

  async loadProductsReport(from, to) {
    try {
      const data = await API.get(`/api/reports/products?date_from=${from}&date_to=${to}&limit=50`);
      
      const totalRevenue = data.reduce((sum, d) => sum + d.total_revenue, 0);
      const totalProfit = data.reduce((sum, d) => sum + d.total_profit, 0);

      document.getElementById('report-content').innerHTML = `
        <div class="stats-grid" style="margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-icon blue">📦</div>
            <div class="stat-content">
              <div class="stat-label">المنتجات المباعة</div>
              <div class="stat-value">${Format.number(data.length)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">💰</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي الإيرادات</div>
              <div class="stat-value">${Format.currency(totalRevenue)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon purple">📈</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي الأرباح</div>
              <div class="stat-value">${Format.currency(totalProfit)}</div>
            </div>
          </div>
        </div>

        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>المنتج</th>
                <th>الكمية المباعة</th>
                <th>الإيرادات</th>
                <th>الربح</th>
                <th>هامش الربح</th>
              </tr>
            </thead>
            <tbody>
              ${data.map((d, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>
                    <div style="font-weight: 600;">${d.name}</div>
                    <code style="font-size: 11px;">${d.sku}</code>
                  </td>
                  <td>${Format.number(d.total_quantity)}</td>
                  <td style="font-weight: 600;">${Format.currency(d.total_revenue)}</td>
                  <td style="color: ${d.total_profit >= 0 ? 'var(--secondary)' : 'var(--danger)'};">
                    ${Format.currency(d.total_profit)}
                  </td>
                  <td>
                    <span class="badge badge-${d.total_profit / d.total_revenue > 0.2 ? 'success' : d.total_profit / d.total_revenue > 0.1 ? 'warning' : 'danger'}">
                      ${d.total_revenue ? ((d.total_profit / d.total_revenue) * 100).toFixed(1) : 0}%
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      document.getElementById('report-content').innerHTML = 
        UI.emptyState('⚠️', 'خطأ', error.message);
    }
  },

  async loadCustomersReport() {
    try {
      const data = await API.get('/api/reports/customers');
      
      const totalSales = data.reduce((sum, d) => sum + (d.total_purchases || 0), 0);

      document.getElementById('report-content').innerHTML = `
        <div class="stats-grid" style="margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-icon blue">👥</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي العملاء</div>
              <div class="stat-value">${Format.number(data.length)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">💰</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي المشتريات</div>
              <div class="stat-value">${Format.currency(totalSales)}</div>
            </div>
          </div>
        </div>

        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>العميل</th>
                <th>عدد الفواتير</th>
                <th>إجمالي المشتريات</th>
                <th>المدفوع</th>
                <th>الرصيد</th>
              </tr>
            </thead>
            <tbody>
              ${data.map((d, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>
                    <div style="font-weight: 600;">${d.name}</div>
                    <div style="font-size: 12px; color: var(--gray-500);">${d.phone || ''}</div>
                  </td>
                  <td>${Format.number(d.invoice_count)}</td>
                  <td style="font-weight: 600;">${Format.currency(d.total_purchases || 0)}</td>
                  <td style="color: var(--secondary);">${Format.currency(d.total_paid || 0)}</td>
                  <td style="color: ${d.current_balance > 0 ? 'var(--danger)' : 'var(--gray-500)'};">
                    ${Format.currency(d.current_balance)}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (error) {
      document.getElementById('report-content').innerHTML = 
        UI.emptyState('⚠️', 'خطأ', error.message);
    }
  },

  async loadProfitReport(from, to) {
    document.getElementById('report-content').innerHTML = 
      '<div class="loading" style="text-align: center; padding: 60px;">جاري حساب الأرباح...</div>';
    
    try {
      // Get sales and purchases data
      const [sales, purchases, products] = await Promise.all([
        API.get(`/api/reports/sales?date_from=${from}&date_to=${to}`),
        API.get(`/api/invoices?type=purchase&date_from=${from}&date_to=${to}&limit=1000`),
        API.get(`/api/reports/products?date_from=${from}&date_to=${to}&limit=1000`)
      ]);

      const totalSales = sales.reduce((sum, s) => sum + s.total_sales, 0);
      const totalPurchases = purchases.data?.reduce((sum, p) => sum + p.total, 0) || 0;
      const totalProfit = products.reduce((sum, p) => sum + p.total_profit, 0);

      document.getElementById('report-content').innerHTML = `
        <div class="stats-grid" style="margin-bottom: 24px;">
          <div class="stat-card">
            <div class="stat-icon blue">💰</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي المبيعات</div>
              <div class="stat-value">${Format.currency(totalSales)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon orange">📥</div>
            <div class="stat-content">
              <div class="stat-label">إجمالي المشتريات</div>
              <div class="stat-value">${Format.currency(totalPurchases)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">📈</div>
            <div class="stat-content">
              <div class="stat-label">صافي الربح</div>
              <div class="stat-value">${Format.currency(totalProfit)}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon purple">📊</div>
            <div class="stat-content">
              <div class="stat-label">نسبة الربح</div>
              <div class="stat-value">${totalSales ? ((totalProfit / totalSales) * 100).toFixed(1) : 0}%</div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">ملخص الربحية</h3>
          </div>
          <div class="card-body">
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px;">
              <div style="padding: 20px; background: var(--secondary-light); border-radius: 12px;">
                <div style="font-size: 14px; color: #065F46; margin-bottom: 8px;">إجمالي الإيرادات</div>
                <div style="font-size: 24px; font-weight: 700; color: #065F46;">${Format.currency(totalSales)}</div>
              </div>
              <div style="padding: 20px; background: var(--danger-light); border-radius: 12px;">
                <div style="font-size: 14px; color: #991B1B; margin-bottom: 8px;">تكلفة البضاعة المباعة</div>
                <div style="font-size: 24px; font-weight: 700; color: #991B1B;">${Format.currency(totalSales - totalProfit)}</div>
              </div>
              <div style="padding: 20px; background: var(--primary-light); border-radius: 12px;">
                <div style="font-size: 14px; color: #1E40AF; margin-bottom: 8px;">صافي الربح</div>
                <div style="font-size: 24px; font-weight: 700; color: #1E40AF;">${Format.currency(totalProfit)}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    } catch (error) {
      document.getElementById('report-content').innerHTML = 
        UI.emptyState('⚠️', 'خطأ', error.message);
    }
  },

  exportReport() {
    const content = document.getElementById('report-content');
    const table = content.querySelector('table');
    
    if (!table) {
      UI.toast('لا يوجد بيانات للتصدير', 'warning');
      return;
    }

    // Create CSV
    let csv = '\uFEFF'; // BOM for Arabic
    const rows = table.querySelectorAll('tr');
    
    rows.forEach(row => {
      const cells = row.querySelectorAll('th, td');
      const rowData = Array.from(cells).map(cell => {
        let text = cell.textContent.replace(/"/g, '""');
        return `"${text}"`;
      }).join(',');
      csv += rowData + '\n';
    });

    // Download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `report_${this.currentReport}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    UI.toast('تم تصدير التقرير بنجاح', 'success');
  }
};

window.ReportsPage = ReportsPage;