const CustomersPage = {
  customers: [],
  currentPage: 1,
  searchQuery: '',

  async load() {
    document.getElementById('page-content').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">👥 إدارة العملاء</h1>
        <div class="page-actions">
          <button class="btn btn-primary" onclick="CustomersPage.showAddModal()">
            <span>➕</span>
            <span>عميل جديد</span>
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div style="display: flex; gap: 12px; flex: 1;">
            <div class="header-search" style="max-width: 300px;">
              <input type="text" placeholder="بحث في العملاء..." id="customer-search" oninput="CustomersPage.handleSearch(this.value)">
              <span class="search-icon">🔍</span>
            </div>
          </div>
          <span id="customers-count" style="color: var(--gray-500); font-size: 14px;">جاري التحميل...</span>
        </div>
        <div class="card-body">
          <div id="customers-table">
            <div class="loading" style="text-align: center; padding: 60px;">جاري تحميل العملاء...</div>
          </div>
        </div>
      </div>
    `;

    await this.loadCustomers();

    // Global search listener
    document.addEventListener('globalSearch', (e) => {
      document.getElementById('customer-search').value = e.detail;
      this.handleSearch(e.detail);
    });
  },

  async loadCustomers() {
    try {
      const result = await API.get(`/api/customers?page=${this.currentPage}&search=${encodeURIComponent(this.searchQuery)}`);
      this.customers = result.data;
      
      document.getElementById('customers-count').textContent = 
        `إجمالي: ${Format.number(result.pagination.total)} عميل`;

      this.renderTable(result.pagination);
    } catch (error) {
      document.getElementById('customers-table').innerHTML = 
        UI.emptyState('⚠️', 'خطأ في التحميل', error.message);
    }
  },

  renderTable(pagination) {
    const container = document.getElementById('customers-table');
    
    if (this.customers.length === 0) {
      container.innerHTML = UI.emptyState('👥', 'لا يوجد عملاء', 
        this.searchQuery ? 'لا توجد نتائج للبحث' : 'لم يتم إضافة أي عملاء بعد',
        { text: 'إضافة عميل', onclick: 'CustomersPage.showAddModal()' }
      );
      return;
    }

    container.innerHTML = `
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>العميل</th>
              <th>الكود</th>
              <th>الهاتف</th>
              <th>الرصيد</th>
              <th>إجمالي المشتريات</th>
              <th>الفواتير</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${this.customers.map(c => `
              <tr>
                <td>
                  <div style="display: flex; align-items: center; gap: 12px;">
                    <div class="user-avatar" style="width: 44px; height: 44px; background: linear-gradient(135deg, #8B5CF6, #7C3AED);">
                      ${c.name.charAt(0)}
                    </div>
                    <div>
                      <div style="font-weight: 600; color: var(--dark);">${c.name}</div>
                      ${c.email ? `<div style="font-size: 12px; color: var(--gray-500);">${c.email}</div>` : ''}
                    </div>
                  </div>
                </td>
                <td><code style="background: var(--gray-100); padding: 4px 8px; border-radius: 4px; font-size: 12px;">${c.code}</code></td>
                <td>${c.phone || '-'}</td>
                <td style="font-weight: 600; color: ${c.balance > 0 ? 'var(--danger)' : 'var(--secondary)'};">
                  ${Format.currency(c.balance)}
                </td>
                <td>${Format.currency(c.total_sales || 0)}</td>
                <td>${Format.number(c.invoice_count || 0)}</td>
                <td>
                  <div class="actions">
                    <button class="btn btn-sm btn-secondary" onclick="CustomersPage.viewDetails(${c.id})">عرض</button>
                    <button class="btn btn-sm btn-primary" onclick="CustomersPage.showEditModal(${c.id})">تعديل</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${this.renderPagination(pagination)}
    `;
  },

  renderPagination(pagination) {
    if (pagination.pages <= 1) return '';
    
    let pages = [];
    for (let i = 1; i <= pagination.pages; i++) {
      if (i === 1 || i === pagination.pages || (i >= pagination.page - 1 && i <= pagination.page + 1)) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== '...') {
        pages.push('...');
      }
    }

    return `
      <div class="pagination">
        <button class="page-btn" onclick="CustomersPage.goToPage(${pagination.page - 1})" 
                ${pagination.page === 1 ? 'disabled' : ''}>السابق</button>
        ${pages.map(p => p === '...' ? '<span>...</span>' : `
          <button class="page-btn ${p === pagination.page ? 'active' : ''}" 
                  onclick="CustomersPage.goToPage(${p})">${p}</button>
        `).join('')}
        <button class="page-btn" onclick="CustomersPage.goToPage(${pagination.page + 1})" 
                ${pagination.page === pagination.pages ? 'disabled' : ''}>التالي</button>
      </div>
    `;
  },

  handleSearch(query) {
    this.searchQuery = query;
    this.currentPage = 1;
    this.loadCustomers();
  },

  goToPage(page) {
    this.currentPage = page;
    this.loadCustomers();
  },

  showAddModal() {
    UI.modal('إضافة عميل جديد', `
      <form id="customer-form">
        <div class="form-grid">
          <div class="form-group">
            <label>الاسم *</label>
            <input type="text" name="name" class="form-control" required>
          </div>
          <div class="form-group">
            <label>الهاتف</label>
            <input type="tel" name="phone" class="form-control">
          </div>
          <div class="form-group">
            <label>البريد الإلكتروني</label>
            <input type="email" name="email" class="form-control">
          </div>
          <div class="form-group">
            <label>حد الائتمان</label>
            <input type="number" name="credit_limit" class="form-control" min="0" step="0.01" value="0">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>العنوان</label>
            <input type="text" name="address" class="form-control">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>ملاحظات</label>
            <textarea name="notes" class="form-control" rows="3"></textarea>
          </div>
        </div>
      </form>
    `, [
      { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
      { text: 'حفظ', class: 'btn-primary', onclick: 'CustomersPage.submitAdd()', id: 'save-btn' }
    ]);
  },

  async submitAdd() {
    const form = document.getElementById('customer-form');
    if (!Form.validate(form)) return;

    const data = Form.serialize(form);
    const btn = document.getElementById('save-btn');
    UI.loading(btn, true);

    try {
      await API.post('/api/customers', data);
      UI.closeModal();
      UI.toast('تم إضافة العميل بنجاح', 'success');
      this.loadCustomers();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  },

  async viewDetails(id) {
    try {
      const customer = await API.get(`/api/customers/${id}`);
      
      UI.modal(`تفاصيل العميل: ${customer.name}`, `
        <div class="tabs">
          <button class="tab active" onclick="CustomersPage.switchTab(this, 'info')">المعلومات</button>
          <button class="tab" onclick="CustomersPage.switchTab(this, 'invoices')">الفواتير (${customer.invoices?.length || 0})</button>
          <button class="tab" onclick="CustomersPage.switchTab(this, 'prices')">الأسعار الخاصة</button>
        </div>
        
        <div class="tab-content active" id="tab-info">
          <div class="form-grid" style="margin-bottom: 20px;">
            <div class="form-group">
              <label>الكود</label>
              <input type="text" class="form-control" value="${customer.code}" readonly>
            </div>
            <div class="form-group">
              <label>الاسم</label>
              <input type="text" class="form-control" value="${customer.name}" readonly>
            </div>
            <div class="form-group">
              <label>الهاتف</label>
              <input type="text" class="form-control" value="${customer.phone || '-'}" readonly>
            </div>
            <div class="form-group">
              <label>البريد</label>
              <input type="text" class="form-control" value="${customer.email || '-'}" readonly>
            </div>
            <div class="form-group">
              <label>الرصيد الحالي</label>
              <input type="text" class="form-control" value="${Format.currency(customer.balance)}" readonly 
                     style="color: ${customer.balance > 0 ? 'var(--danger)' : 'var(--secondary)'}; font-weight: 600;">
            </div>
            <div class="form-group">
              <label>إجمالي المشتريات</label>
              <input type="text" class="form-control" value="${Format.currency(customer.total_sales || 0)}" readonly>
            </div>
          </div>
          <div class="form-group">
            <label>العنوان</label>
            <input type="text" class="form-control" value="${customer.address || '-'}" readonly>
          </div>
        </div>
        
        <div class="tab-content" id="tab-invoices">
          ${customer.invoices?.length ? `
            <div class="table-container">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>رقم الفاتورة</th>
                    <th>التاريخ</th>
                    <th>الإجمالي</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  ${customer.invoices.map(inv => `
                    <tr>
                      <td>${inv.invoice_number}</td>
                      <td>${Format.date(inv.invoice_date)}</td>
                      <td>${Format.currency(inv.total)}</td>
                      <td><span class="badge badge-${inv.payment_status === 'paid' ? 'success' : inv.payment_status === 'partial' ? 'warning' : 'danger'}">
                        ${inv.payment_status === 'paid' ? 'مدفوعة' : inv.payment_status === 'partial' ? 'جزئي' : 'غير مدفوعة'}
                      </span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<p style="text-align: center; color: var(--gray-500); padding: 40px;">لا توجد فواتير</p>'}
        </div>
        
        <div class="tab-content" id="tab-prices">
          ${customer.specialPrices?.length ? `
            <div class="table-container">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>السعر العادي</th>
                    <th>السعر الخاص</th>
                  </tr>
                </thead>
                <tbody>
                  ${customer.specialPrices.map(sp => `
                    <tr>
                      <td>${sp.product_name} (${sp.sku})</td>
                      <td>${Format.currency(sp.sale_price || 0)}</td>
                      <td style="color: var(--primary); font-weight: 600;">${Format.currency(sp.special_price)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<p style="text-align: center; color: var(--gray-500); padding: 40px;">لا توجد أسعار خاصة</p>'}
          
          ${App.user.role !== 'inventory' ? `
            <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--gray-100);">
              <h4 style="margin-bottom: 16px;">إضافة سعر خاص</h4>
              <div style="display: flex; gap: 12px;">
                <select class="form-control" id="special-product" style="flex: 2;">
                  <option value="">اختر المنتج...</option>
                </select>
                <input type="number" class="form-control" id="special-price" placeholder="السعر الخاص" step="0.01" style="flex: 1;">
                <button class="btn btn-primary" onclick="CustomersPage.addSpecialPrice(${customer.id})">إضافة</button>
              </div>
            </div>
          ` : ''}
        </div>
      `);

      // Load products for special price
      if (App.user.role !== 'inventory') {
        const products = await API.get('/api/products?limit=1000');
        const select = document.getElementById('special-product');
        select.innerHTML = '<option value="">اختر المنتج...</option>' + 
          products.data.map(p => `<option value="${p.id}">${p.name} (${Format.currency(p.sale_price)})</option>`).join('');
      }

    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  switchTab(btn, tabId) {
    btn.parentElement.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById(`tab-${tabId}`).classList.add('active');
  },

  async addSpecialPrice(customerId) {
    const productId = document.getElementById('special-product').value;
    const price = document.getElementById('special-price').value;

    if (!productId || !price) {
      UI.toast('الرجاء اختيار المنتج وتحديد السعر', 'warning');
      return;
    }

    try {
      await API.post(`/api/customers/${customerId}/special-prices`, {
        product_id: parseInt(productId),
        special_price: parseFloat(price)
      });
      UI.toast('تم إضافة السعر الخاص بنجاح', 'success');
      this.viewDetails(customerId); // Refresh
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  async showEditModal(id) {
    try {
      const customer = await API.get(`/api/customers/${id}`);
      
      UI.modal('تعديل بيانات العميل', `
        <form id="edit-customer-form">
          <input type="hidden" name="id" value="${customer.id}">
          <div class="form-grid">
            <div class="form-group">
              <label>الاسم *</label>
              <input type="text" name="name" class="form-control" value="${customer.name}" required>
            </div>
            <div class="form-group">
              <label>الهاتف</label>
              <input type="tel" name="phone" class="form-control" value="${customer.phone || ''}">
            </div>
            <div class="form-group">
              <label>البريد الإلكتروني</label>
              <input type="email" name="email" class="form-control" value="${customer.email || ''}">
            </div>
            <div class="form-group">
              <label>حد الائتمان</label>
              <input type="number" name="credit_limit" class="form-control" min="0" step="0.01" value="${customer.credit_limit}">
            </div>
            <div class="form-group" style="grid-column: 1 / -1;">
              <label>العنوان</label>
              <input type="text" name="address" class="form-control" value="${customer.address || ''}">
            </div>
            <div class="form-group" style="grid-column: 1 / -1;">
              <label>ملاحظات</label>
              <textarea name="notes" class="form-control" rows="3">${customer.notes || ''}</textarea>
            </div>
            <div class="form-group">
              <label>
                <input type="checkbox" name="is_active" ${customer.is_active ? 'checked' : ''}>
                نشط
              </label>
            </div>
          </div>
        </form>
      `, [
        { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
        { text: 'حفظ التغييرات', class: 'btn-primary', onclick: `CustomersPage.submitEdit(${id})`, id: 'save-btn' }
      ]);

    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  async submitEdit(id) {
    const form = document.getElementById('edit-customer-form');
    if (!Form.validate(form)) return;

    const data = Form.serialize(form);
    data.is_active = form.querySelector('[name="is_active"]').checked ? 1 : 0;
    
    const btn = document.getElementById('save-btn');
    UI.loading(btn, true);

    try {
      await API.put(`/api/customers/${id}`, data);
      UI.closeModal();
      UI.toast('تم تحديث بيانات العميل بنجاح', 'success');
      this.loadCustomers();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  }
};

window.CustomersPage = CustomersPage;