const ProductsPage = {
  products: [],
  categories: [],
  currentPage: 1,
  searchQuery: '',
  filters: {},

  async load() {
    const urlParams = new URLSearchParams(window.location.search);
    const lowStock = urlParams.get('low_stock') === 'true';
    
    document.getElementById('page-content').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">📦 إدارة المنتجات</h1>
        <div class="page-actions">
          ${App.user.role !== 'accountant' ? `
            <button class="btn btn-primary" onclick="ProductsPage.showAddModal()">
              <span>➕</span>
              <span>منتج جديد</span>
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div style="display: flex; gap: 12px; flex-wrap: wrap; flex: 1;">
            <div class="header-search" style="max-width: 250px;">
              <input type="text" placeholder="بحث..." id="product-search" 
                     oninput="ProductsPage.handleSearch(this.value)" value="${this.searchQuery}">
              <span class="search-icon">🔍</span>
            </div>
            <select class="form-control" id="category-filter" onchange="ProductsPage.filterCategory(this.value)" style="width: 150px;">
              <option value="">جميع التصنيفات</option>
            </select>
            <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
              <input type="checkbox" id="low-stock-filter" onchange="ProductsPage.toggleLowStock(this.checked)" 
                     ${lowStock ? 'checked' : ''}>
              <span>المخزون المنخفض فقط</span>
            </label>
          </div>
          <span id="products-count" style="color: var(--gray-500); font-size: 14px;">جاري التحميل...</span>
        </div>
        <div class="card-body">
          <div id="products-table">
            <div class="loading" style="text-align: center; padding: 60px;">جاري تحميل المنتجات...</div>
          </div>
        </div>
      </div>
    `;

    await this.loadProducts(lowStock);
    this.loadCategories();

    document.addEventListener('globalSearch', (e) => {
      document.getElementById('product-search').value = e.detail;
      this.handleSearch(e.detail);
    });
  },

  async loadProducts(lowStock = false) {
    try {
      let url = `/api/products?page=${this.currentPage}&search=${encodeURIComponent(this.searchQuery)}`;
      if (this.filters.category) url += `&category=${this.filters.category}`;
      if (lowStock || this.filters.low_stock) url += '&low_stock=true';

      const result = await API.get(url);
      this.products = result.data;
      this.categories = result.categories;

      document.getElementById('products-count').textContent = 
        `إجمالي: ${Format.number(result.pagination.total)} منتج`;

      this.renderTable(result.pagination);
    } catch (error) {
      document.getElementById('products-table').innerHTML = 
        UI.emptyState('⚠️', 'خطأ في التحميل', error.message);
    }
  },

  async loadCategories() {
    const select = document.getElementById('category-filter');
    if (select && this.categories) {
      select.innerHTML = '<option value="">جميع التصنيفات</option>' +
        this.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    }
  },

  renderTable(pagination) {
    const container = document.getElementById('products-table');
    
    if (this.products.length === 0) {
      container.innerHTML = UI.emptyState('📦', 'لا يوجد منتجات', 
        'لم يتم إضافة أي منتجات بعد',
        App.user.role !== 'accountant' ? { text: 'إضافة منتج', onclick: 'ProductsPage.showAddModal()' } : null
      );
      return;
    }

    container.innerHTML = `
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>المنتج</th>
              <th>الكود</th>
              <th>التصنيف</th>
              <th>سعر الشراء</th>
              <th>سعر البيع</th>
              <th>المخزون</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${this.products.map(p => `
              <tr>
                <td>
                  <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="width: 50px; height: 50px; background: ${p.image_path ? `url(${p.image_path}) center/cover` : p.category_color || '#E5E7EB'}; 
                                border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 20px;">
                      ${!p.image_path ? '📦' : ''}
                    </div>
                    <div>
                      <div style="font-weight: 600; color: var(--dark);">${p.name}</div>
                      ${p.barcode ? `<div style="font-size: 12px; color: var(--gray-500);">📊 ${p.barcode}</div>` : ''}
                    </div>
                  </div>
                </td>
                <td><code style="background: var(--gray-100); padding: 4px 8px; border-radius: 4px; font-size: 12px;">${p.sku}</code></td>
                <td><span class="badge" style="background: ${p.category_color}20; color: ${p.category_color};">${p.category_name || 'عام'}</span></td>
                <td>${Format.currency(p.purchase_price)}</td>
                <td style="font-weight: 600; color: var(--primary);">${Format.currency(p.sale_price)}</td>
                <td>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-weight: 600; color: ${p.quantity <= p.min_stock ? 'var(--danger)' : 'var(--secondary)'};">
                      ${Format.number(p.quantity)}
                    </span>
                    ${p.quantity <= p.min_stock ? '<span class="badge badge-danger">منخفض</span>' : ''}
                  </div>
                </td>
                <td>
                  <div class="actions">
                    <button class="btn btn-sm btn-secondary" onclick="ProductsPage.viewDetails(${p.id})">عرض</button>
                    ${App.user.role !== 'accountant' ? `
                      <button class="btn btn-sm btn-primary" onclick="ProductsPage.showEditModal(${p.id})">تعديل</button>
                    ` : ''}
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
        <button class="page-btn" onclick="ProductsPage.goToPage(${pagination.page - 1})" 
                ${pagination.page === 1 ? 'disabled' : ''}>السابق</button>
        ${pages.map(p => p === '...' ? '<span>...</span>' : `
          <button class="page-btn ${p === pagination.page ? 'active' : ''}" 
                  onclick="ProductsPage.goToPage(${p})">${p}</button>
        `).join('')}
        <button class="page-btn" onclick="ProductsPage.goToPage(${pagination.page + 1})" 
                ${pagination.page === pagination.pages ? 'disabled' : ''}>التالي</button>
      </div>
    `;
  },

  handleSearch(query) {
    this.searchQuery = query;
    this.currentPage = 1;
    this.loadProducts();
  },

  filterCategory(categoryId) {
    this.filters.category = categoryId;
    this.currentPage = 1;
    this.loadProducts();
  },

  toggleLowStock(checked) {
    this.filters.low_stock = checked;
    this.currentPage = 1;
    this.loadProducts(checked);
  },

  goToPage(page) {
    this.currentPage = page;
    this.loadProducts(this.filters.low_stock);
  },

  showAddModal() {
    UI.modal('إضافة منتج جديد', `
      <form id="product-form" enctype="multipart/form-data">
        <div class="form-grid">
          <div class="form-group">
            <label>اسم المنتج *</label>
            <input type="text" name="name" class="form-control" required>
          </div>
          <div class="form-group">
            <label>الكود (SKU)</label>
            <input type="text" name="sku" class="form-control" placeholder="تلقائي">
          </div>
          <div class="form-group">
            <label>التصنيف</label>
            <select name="category_id" class="form-control" id="product-category">
              <option value="">اختر التصنيف...</option>
            </select>
          </div>
          <div class="form-group">
            <label>الباركود</label>
            <input type="text" name="barcode" class="form-control">
          </div>
          <div class="form-group">
            <label>سعر الشراء *</label>
            <input type="number" name="purchase_price" class="form-control" min="0" step="0.01" required>
          </div>
          <div class="form-group">
            <label>سعر البيع *</label>
            <input type="number" name="sale_price" class="form-control" min="0" step="0.01" required>
          </div>
          <div class="form-group">
            <label>الكمية الابتدائية</label>
            <input type="number" name="quantity" class="form-control" min="0" value="0">
          </div>
          <div class="form-group">
            <label>الحد الأدنى للتنبيه</label>
            <input type="number" name="min_stock" class="form-control" min="0" value="5">
          </div>
          <div class="form-group">
            <label>الوحدة</label>
            <select name="unit" class="form-control">
              <option value="piece">قطعة</option>
              <option value="kg">كيلوغرام</option>
              <option value="meter">متر</option>
              <option value="liter">لتر</option>
              <option value="box">صندوق</option>
            </select>
          </div>
          <div class="form-group">
            <label>صورة المنتج</label>
            <input type="file" name="image" class="form-control" accept="image/*">
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>الوصف</label>
            <textarea name="description" class="form-control" rows="2"></textarea>
          </div>
        </div>
      </form>
    `, [
      { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
      { text: 'حفظ', class: 'btn-primary', onclick: 'ProductsPage.submitAdd()', id: 'save-btn' }
    ]);

    // Load categories
    API.get('/api/products?limit=1').then(result => {
      const select = document.getElementById('product-category');
      select.innerHTML = '<option value="">اختر التصنيف...</option>' +
        result.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    });
  },

  async submitAdd() {
    const form = document.getElementById('product-form');
    const formData = new FormData(form);
    
    // Validate
    if (!formData.get('name') || !formData.get('purchase_price') || !formData.get('sale_price')) {
      UI.toast('الرجاء ملء الحقول المطلوبة', 'warning');
      return;
    }

    const btn = document.getElementById('save-btn');
    UI.loading(btn, true);

    try {
      // If no image, send as JSON
      const imageFile = form.querySelector('[name="image"]').files[0];
      if (!imageFile) {
        const data = Object.fromEntries(formData);
        data.quantity = parseInt(data.quantity) || 0;
        data.purchase_price = parseFloat(data.purchase_price);
        data.sale_price = parseFloat(data.sale_price);
        data.min_stock = parseInt(data.min_stock) || 5;
        await API.post('/api/products', data);
      } else {
        // With image - would need FormData endpoint
        await API.post('/api/products', Object.fromEntries(formData));
      }
      
      UI.closeModal();
      UI.toast('تم إضافة المنتج بنجاح', 'success');
      this.loadProducts();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  },

  async viewDetails(id) {
    try {
      const product = await API.get(`/api/products/${id}`);
      
      UI.modal(`تفاصيل المنتج: ${product.name}`, `
        <div class="tabs">
          <button class="tab active" onclick="ProductsPage.switchTab(this, 'info')">المعلومات</button>
          <button class="tab" onclick="ProductsPage.switchTab(this, 'history')">تاريخ الأسعار</button>
          <button class="tab" onclick="ProductsPage.switchTab(this, 'movements')">حركات المخزون</button>
        </div>
        
        <div class="tab-content active" id="tab-info">
          <div style="display: flex; gap: 20px; margin-bottom: 20px;">
            <div style="width: 120px; height: 120px; background: ${product.image_path ? `url(${product.image_path}) center/cover` : '#E5E7EB'}; 
                        border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 48px; flex-shrink: 0;">
              ${!product.image_path ? '📦' : ''}
            </div>
            <div style="flex: 1;">
              <div class="form-grid">
                <div class="form-group">
                  <label>الكود</label>
                  <input type="text" class="form-control" value="${product.sku}" readonly>
                </div>
                <div class="form-group">
                  <label>الباركود</label>
                  <input type="text" class="form-control" value="${product.barcode || '-'}" readonly>
                </div>
                <div class="form-group">
                  <label>التصنيف</label>
                  <input type="text" class="form-control" value="${product.category_name || 'عام'}" readonly>
                </div>
                <div class="form-group">
                  <label>الوحدة</label>
                  <input type="text" class="form-control" value="${product.unit}" readonly>
                </div>
              </div>
            </div>
          </div>
          
          <div class="form-grid">
            <div class="form-group">
              <label>سعر الشراء</label>
              <input type="text" class="form-control" value="${Format.currency(product.purchase_price)}" readonly>
            </div>
            <div class="form-group">
              <label>سعر البيع</label>
              <input type="text" class="form-control" value="${Format.currency(product.sale_price)}" readonly 
                     style="color: var(--primary); font-weight: 600;">
            </div>
            <div class="form-group">
              <label>الكمية الحالية</label>
              <input type="text" class="form-control" value="${Format.number(product.quantity)}" readonly 
                     style="color: ${product.quantity <= product.min_stock ? 'var(--danger)' : 'var(--secondary)'}; font-weight: 600;">
            </div>
            <div class="form-group">
              <label>الحد الأدنى</label>
              <input type="text" class="form-control" value="${product.min_stock}" readonly>
            </div>
          </div>
          
          <div class="form-group">
            <label>الوصف</label>
            <textarea class="form-control" rows="2" readonly>${product.description || '-'}</textarea>
          </div>
          
          ${App.user.role !== 'accountant' ? `
            <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--gray-100);">
              <h4 style="margin-bottom: 16px;">تعديل المخزون</h4>
              <div style="display: flex; gap: 12px;">
                <input type="number" class="form-control" id="new-quantity" value="${product.quantity}" min="0">
                <input type="text" class="form-control" id="adjust-reason" placeholder="سبب التعديل" style="flex: 2;">
                <button class="btn btn-warning" onclick="ProductsPage.adjustStock(${product.id})">تعديل</button>
              </div>
            </div>
          ` : ''}
        </div>
        
        <div class="tab-content" id="tab-history">
          ${product.priceHistory?.length ? `
            <div class="table-container">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>سعر الشراء</th>
                    <th>سعر البيع</th>
                    <th>بواسطة</th>
                  </tr>
                </thead>
                <tbody>
                  ${product.priceHistory.map(h => `
                    <tr>
                      <td>${Format.dateTime(h.created_at)}</td>
                      <td>
                        ${h.old_purchase_price ? Format.currency(h.old_purchase_price) : '-'} 
                        → ${Format.currency(h.new_purchase_price)}
                      </td>
                      <td>
                        ${h.old_sale_price ? Format.currency(h.old_sale_price) : '-'} 
                        → ${Format.currency(h.new_sale_price)}
                      </td>
                      <td>${h.changed_by_name || 'النظام'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<p style="text-align: center; color: var(--gray-500); padding: 40px;">لا يوجد تاريخ للأسعار</p>'}
        </div>
        
        <div class="tab-content" id="tab-movements">
          ${product.transactions?.length ? `
            <div class="table-container">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>النوع</th>
                    <th>الكمية</th>
                    <th>المرجع</th>
                    <th>بواسطة</th>
                  </tr>
                </thead>
                <tbody>
                  ${product.transactions.map(t => `
                    <tr>
                      <td>${Format.dateTime(t.created_at)}</td>
                      <td><span class="badge badge-${t.type === 'in' ? 'success' : t.type === 'out' ? 'danger' : 'warning'}">
                        ${t.type === 'in' ? 'دخول' : t.type === 'out' ? 'خروج' : 'تعديل'}
                      </span></td>
                      <td style="font-weight: 600; color: ${t.quantity > 0 ? 'var(--secondary)' : 'var(--danger)'};">
                        ${t.quantity > 0 ? '+' : ''}${t.quantity}
                      </td>
                      <td>${t.reference_type || '-'}</td>
                      <td>${t.user_name || '-'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<p style="text-align: center; color: var(--gray-500); padding: 40px;">لا توجد حركات</p>'}
        </div>
      `);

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

  async adjustStock(productId) {
    const quantity = document.getElementById('new-quantity').value;
    const reason = document.getElementById('adjust-reason').value;

    if (!reason) {
      UI.toast('الرجاء إدخال سبب التعديل', 'warning');
      return;
    }

    try {
      await API.post(`/api/products/${productId}/adjust-stock`, {
        quantity: parseInt(quantity),
        reason
      });
      UI.toast('تم تعديل المخزون بنجاح', 'success');
      this.viewDetails(productId);
      this.loadProducts();
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  async showEditModal(id) {
    try {
      const product = await API.get(`/api/products/${id}`);
      
      UI.modal('تعديل منتج', `
        <form id="edit-product-form">
          <input type="hidden" name="id" value="${product.id}">
          <div class="form-grid">
            <div class="form-group">
              <label>اسم المنتج *</label>
              <input type="text" name="name" class="form-control" value="${product.name}" required>
            </div>
            <div class="form-group">
              <label>الكود</label>
              <input type="text" name="sku" class="form-control" value="${product.sku}" readonly>
            </div>
            <div class="form-group">
              <label>التصنيف</label>
              <select name="category_id" class="form-control" id="edit-product-category">
                <option value="">اختر التصنيف...</option>
              </select>
            </div>
            <div class="form-group">
              <label>الباركود</label>
              <input type="text" name="barcode" class="form-control" value="${product.barcode || ''}">
            </div>
            <div class="form-group">
              <label>سعر الشراء *</label>
              <input type="number" name="purchase_price" class="form-control" min="0" step="0.01" 
                     value="${product.purchase_price}" required>
            </div>
            <div class="form-group">
              <label>سعر البيع *</label>
              <input type="number" name="sale_price" class="form-control" min="0" step="0.01" 
                     value="${product.sale_price}" required>
            </div>
            <div class="form-group">
              <label>الحد الأدنى للتنبيه</label>
              <input type="number" name="min_stock" class="form-control" min="0" value="${product.min_stock}">
            </div>
            <div class="form-group">
              <label>الوحدة</label>
              <select name="unit" class="form-control">
                <option value="piece" ${product.unit === 'piece' ? 'selected' : ''}>قطعة</option>
                <option value="kg" ${product.unit === 'kg' ? 'selected' : ''}>كيلوغرام</option>
                <option value="meter" ${product.unit === 'meter' ? 'selected' : ''}>متر</option>
                <option value="liter" ${product.unit === 'liter' ? 'selected' : ''}>لتر</option>
                <option value="box" ${product.unit === 'box' ? 'selected' : ''}>صندوق</option>
              </select>
            </div>
            <div class="form-group" style="grid-column: 1 / -1;">
              <label>الوصف</label>
              <textarea name="description" class="form-control" rows="2">${product.description || ''}</textarea>
            </div>
            <div class="form-group">
              <label>
                <input type="checkbox" name="is_active" ${product.is_active ? 'checked' : ''}>
                نشط
              </label>
            </div>
          </div>
        </form>
      `, [
        { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
        { text: 'حفظ التغييرات', class: 'btn-primary', onclick: `ProductsPage.submitEdit(${id})`, id: 'save-btn' }
      ]);

      // Load categories
      const result = await API.get('/api/products?limit=1');
      const select = document.getElementById('edit-product-category');
      select.innerHTML = '<option value="">اختر التصنيف...</option>' +
        result.categories.map(c => `<option value="${c.id}" ${c.id === product.category_id ? 'selected' : ''}>${c.name}</option>`).join('');

    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  async submitEdit(id) {
    const form = document.getElementById('edit-product-form');
    if (!Form.validate(form)) return;

    const data = Form.serialize(form);
    data.is_active = form.querySelector('[name="is_active"]').checked ? 1 : 0;
    data.purchase_price = parseFloat(data.purchase_price);
    data.sale_price = parseFloat(data.sale_price);
    data.min_stock = parseInt(data.min_stock) || 5;
    
    const btn = document.getElementById('save-btn');
    UI.loading(btn, true);

    try {
      await API.put(`/api/products/${id}`, data);
      UI.closeModal();
      UI.toast('تم تحديث المنتج بنجاح', 'success');
      this.loadProducts();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  }
};

window.ProductsPage = ProductsPage;