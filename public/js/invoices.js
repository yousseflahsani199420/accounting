const InvoicesPage = {
  invoices: [],
  currentPage: 1,
  invoiceItems: [],
  currentCustomer: null,

  async load() {
    const urlParams = new URLSearchParams(window.location.search);
    const type = urlParams.get('type') || 'sale';
    
    document.getElementById('page-content').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">📝 إدارة الفواتير</h1>
        <div class="page-actions">
          <button class="btn btn-success" onclick="InvoicesPage.showCreateModal('sale')">
            <span>💰</span>
            <span>فاتورة بيع</span>
          </button>
          ${App.user.role !== 'accountant' ? `
            <button class="btn btn-warning" onclick="InvoicesPage.showCreateModal('purchase')">
              <span>📥</span>
              <span>فاتورة شراء</span>
            </button>
          ` : ''}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="tabs" style="margin: 0; border: none;">
            <button class="tab ${type === 'sale' ? 'active' : ''}" onclick="InvoicesPage.filterType('sale')">
              مبيعات (${type === 'sale' ? '...' : ''})
            </button>
            <button class="tab ${type === 'purchase' ? 'active' : ''}" onclick="InvoicesPage.filterType('purchase')">
              مشتريات
            </button>
            <button class="tab ${type === 'return' ? 'active' : ''}" onclick="InvoicesPage.filterType('return')">
              مرتجعات
            </button>
          </div>
        </div>
        <div class="card-body">
          <div id="invoices-table">
            <div class="loading" style="text-align: center; padding: 60px;">جاري تحميل الفواتير...</div>
          </div>
        </div>
      </div>
    `;

    await this.loadInvoices(type);
  },

  async loadInvoices(type = 'sale') {
    try {
      const apiType = type === 'return' ? 'return_sale' : type;
      const result = await API.get(`/api/invoices?type=${apiType}&page=${this.currentPage}`);
      this.invoices = result.data;

      this.renderTable(result.pagination, type);
    } catch (error) {
      document.getElementById('invoices-table').innerHTML = 
        UI.emptyState('⚠️', 'خطأ في التحميل', error.message);
    }
  },

  renderTable(pagination, type) {
    const container = document.getElementById('invoices-table');
    
    if (this.invoices.length === 0) {
      container.innerHTML = UI.emptyState('📝', 'لا توجد فواتير', 
        'لم يتم إنشاء أي فواتير بعد',
        { text: 'إنشاء فاتورة', onclick: `InvoicesPage.showCreateModal('${type === 'purchase' ? 'purchase' : 'sale'}')` }
      );
      return;
    }

    container.innerHTML = `
      <div class="table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>رقم الفاتورة</th>
              <th>التاريخ</th>
              <th>${type === 'purchase' ? 'المورد' : 'العميل'}</th>
              <th>الإجمالي</th>
              <th>المدفوع</th>
              <th>المتبقي</th>
              <th>الحالة</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${this.invoices.map(inv => `
              <tr>
                <td>
                  <div style="display: flex; flex-direction: column;">
                    <code style="background: var(--primary-light); color: var(--primary); padding: 4px 8px; border-radius: 4px; font-size: 12px; width: fit-content;">
                      ${inv.invoice_number}
                    </code>
                    <span style="font-size: 11px; color: var(--gray-500); margin-top: 4px;">
                      ${inv.payment_method === 'cash' ? '💵 نقدي' : '💳 آجل'}
                    </span>
                  </div>
                </td>
                <td>${Format.date(inv.invoice_date)}</td>
                <td>${inv.customer_name || inv.supplier_name || 'غير محدد'}</td>
                <td style="font-weight: 600;">${Format.currency(inv.total)}</td>
                <td style="color: var(--secondary);">${Format.currency(inv.paid_amount)}</td>
                <td style="color: ${inv.total - inv.paid_amount > 0 ? 'var(--danger)' : 'var(--gray-500)'};">
                  ${Format.currency(inv.total - inv.paid_amount)}
                </td>
                <td>
                  <span class="badge badge-${inv.payment_status === 'paid' ? 'success' : inv.payment_status === 'partial' ? 'warning' : 'danger'}">
                    ${inv.payment_status === 'paid' ? '✓ مدفوعة' : inv.payment_status === 'partial' ? '◐ جزئي' : '✕ غير مدفوعة'}
                  </span>
                </td>
                <td>
                  <div class="actions">
                    <button class="btn btn-sm btn-secondary" onclick="InvoicesPage.viewInvoice(${inv.id})">عرض</button>
                    <button class="btn btn-sm btn-primary" onclick="InvoicesPage.printInvoice(${inv.id})">🖨️</button>
                    ${inv.payment_status !== 'paid' ? `
                      <button class="btn btn-sm btn-success" onclick="InvoicesPage.showPaymentModal(${inv.id}, ${inv.total - inv.paid_amount})">دفع</button>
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
    
    return `
      <div class="pagination">
        <button class="page-btn" onclick="InvoicesPage.goToPage(${pagination.page - 1})" 
                ${pagination.page === 1 ? 'disabled' : ''}>السابق</button>
        ${Array.from({length: Math.min(5, pagination.pages)}, (_, i) => {
          const page = Math.max(1, Math.min(pagination.pages - 4, pagination.page - 2)) + i;
          return page <= pagination.pages ? `
            <button class="page-btn ${page === pagination.page ? 'active' : ''}" 
                    onclick="InvoicesPage.goToPage(${page})">${page}</button>
          ` : '';
        }).join('')}
        <button class="page-btn" onclick="InvoicesPage.goToPage(${pagination.page + 1})" 
                ${pagination.page === pagination.pages ? 'disabled' : ''}>التالي</button>
      </div>
    `;
  },

  filterType(type) {
    const url = new URL(window.location);
    url.searchParams.set('type', type);
    window.history.pushState({}, '', url);
    this.currentPage = 1;
    this.load(type);
  },

  goToPage(page) {
    this.currentPage = page;
    this.loadInvoices();
  },

  async showCreateModal(type) {
    this.invoiceItems = [];
    this.currentCustomer = null;

    const isSale = type === 'sale';
    
    UI.modal(`إنشاء فاتورة ${isSale ? 'بيع' : 'شراء'} جديدة`, `
      <form id="invoice-form">
        <div class="form-grid">
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>${isSale ? 'العميل' : 'المورد'} *</label>
            <select class="form-control" id="invoice-party" required onchange="InvoicesPage.onPartyChange(this.value, '${type}')">
              <option value="">اختر ${isSale ? 'العميل' : 'المورد'}...</option>
            </select>
          </div>
        </div>

        <div style="margin: 24px 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h4 style="font-size: 16px;">المنتجات</h4>
            <button type="button" class="btn btn-sm btn-secondary" onclick="InvoicesPage.addItemRow()">
              ➕ إضافة منتج
            </button>
          </div>
          
          <div class="invoice-item-header">
            <span>المنتج</span>
            <span>الكمية</span>
            <span>السعر</span>
            <span>الإجمالي</span>
            <span></span>
          </div>
          
          <div id="invoice-items">
            ${this.renderInvoiceItems()}
          </div>
        </div>

        <div class="invoice-summary">
          <div class="summary-row">
            <span>المجموع الفرعي:</span>
            <span id="subtotal">0.00 ر.س</span>
          </div>
          <div class="summary-row">
            <span>الخصم:</span>
            <input type="number" id="discount" class="form-control" style="width: 120px; text-align: left;" 
                   value="0" min="0" step="0.01" onchange="InvoicesPage.calculateTotals()">
          </div>
          <div class="summary-row">
            <span>الضريبة:</span>
            <input type="number" id="tax" class="form-control" style="width: 120px; text-align: left;" 
                   value="0" min="0" step="0.01" onchange="InvoicesPage.calculateTotals()">
          </div>
          <div class="summary-row">
            <span>الإجمالي:</span>
            <span id="total" style="color: var(--primary); font-size: 20px;">0.00 ر.س</span>
          </div>
        </div>

        <div class="form-grid" style="margin-top: 20px;">
          <div class="form-group">
            <label>المبلغ المدفوع</label>
            <input type="number" id="paid-amount" class="form-control" value="0" min="0" step="0.01" 
                   onchange="InvoicesPage.updatePaymentStatus()">
          </div>
          <div class="form-group">
            <label>طريقة الدفع</label>
            <select id="payment-method" class="form-control">
              <option value="cash">نقدي</option>
              <option value="credit">آجل</option>
              <option value="bank">تحويل بنكي</option>
            </select>
          </div>
          <div class="form-group" style="grid-column: 1 / -1;">
            <label>ملاحظات</label>
            <textarea id="notes" class="form-control" rows="2"></textarea>
          </div>
        </div>
      </form>
    `, [
      { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
      { text: 'حفظ الفاتورة', class: 'btn-primary', onclick: `InvoicesPage.submitInvoice('${type}')`, id: 'save-invoice-btn' }
    ]);

    // Load customers/suppliers
    const endpoint = isSale ? '/api/customers?limit=1000' : '/api/suppliers?limit=1000';
    const partySelect = document.getElementById('invoice-party');
    
    try {
      const result = await API.get(endpoint);
      const items = result.data || result; // Handle both paginated and non-paginated
      partySelect.innerHTML = `<option value="">اختر ${isSale ? 'العميل' : 'المورد'}...</option>` +
        items.map(p => `<option value="${p.id}">${p.name} ${p.phone ? `(${p.phone})` : ''}</option>`).join('');
    } catch (error) {
      console.error('Failed to load parties:', error);
    }

    // Add first item row
    this.addItemRow();
  },

  renderInvoiceItems() {
    if (this.invoiceItems.length === 0) return '';
    
    return this.invoiceItems.map((item, index) => `
      <div class="invoice-item" data-index="${index}">
        <div data-label="المنتج">
          <select class="form-control product-select" onchange="InvoicesPage.onProductChange(${index}, this.value)" required>
            <option value="">اختر المنتج...</option>
          </select>
        </div>
        <div data-label="الكمية">
          <input type="number" class="form-control quantity-input" value="${item.quantity}" 
                 min="1" onchange="InvoicesPage.updateItemQuantity(${index}, this.value)">
        </div>
        <div data-label="السعر">
          <input type="number" class="form-control price-input" value="${item.unit_price}" 
                 min="0" step="0.01" onchange="InvoicesPage.updateItemPrice(${index}, this.value)">
        </div>
        <div data-label="الإجمالي">
          <span class="item-total" style="font-weight: 600;">${Format.currency(item.quantity * item.unit_price)}</span>
        </div>
        <div>
          <button type="button" class="btn-remove-item" onclick="InvoicesPage.removeItem(${index})">🗑️</button>
        </div>
      </div>
    `).join('');
  },

  async addItemRow() {
    this.invoiceItems.push({
      product_id: null,
      quantity: 1,
      unit_price: 0,
      product_name: ''
    });
    
    const container = document.getElementById('invoice-items');
    const wasEmpty = container.children.length === 0;
    
    // Re-render all items
    container.innerHTML = this.renderInvoiceItems();
    
    // Load products for the new row
    const selects = container.querySelectorAll('.product-select');
    const lastSelect = selects[selects.length - 1];
    
    try {
      const result = await API.get('/api/products?limit=1000&is_active=1');
      lastSelect.innerHTML = '<option value="">اختر المنتج...</option>' +
        result.data.map(p => `<option value="${p.id}" data-price="${p.sale_price}" data-purchase="${p.purchase_price}">
          ${p.name} (${Format.currency(p.sale_price)})
        </option>`).join('');
    } catch (error) {
      console.error('Failed to load products:', error);
    }

    this.calculateTotals();
  },

  removeItem(index) {
    this.invoiceItems.splice(index, 1);
    document.getElementById('invoice-items').innerHTML = this.renderInvoiceItems();
    this.calculateTotals();
  },

  async onPartyChange(partyId, type) {
    this.currentCustomer = partyId;
    
    // If customer selected and it's a sale, check for special prices
    if (type === 'sale' && partyId) {
      // Will apply special prices when products are selected
    }
  },

  async onProductChange(index, productId) {
    if (!productId) return;
    
    try {
      const product = await API.get(`/api/products/${productId}`);
      
      // Check for special price if customer selected
      let price = product.sale_price;
      if (this.currentCustomer) {
        const specialPrice = await API.get(`/api/customers/${this.currentCustomer}`);
        const special = specialPrice.specialPrices?.find(sp => sp.product_id == productId);
        if (special) {
          price = special.special_price;
        }
      }
      
      this.invoiceItems[index].product_id = parseInt(productId);
      this.invoiceItems[index].unit_price = price;
      this.invoiceItems[index].product_name = product.name;
      
      // Update the price input
      const rows = document.querySelectorAll('.invoice-item');
      const priceInput = rows[index].querySelector('.price-input');
      priceInput.value = price;
      
      this.calculateTotals();
    } catch (error) {
      console.error('Failed to load product:', error);
    }
  },

  updateItemQuantity(index, quantity) {
    this.invoiceItems[index].quantity = parseInt(quantity) || 1;
    this.updateItemTotal(index);
    this.calculateTotals();
  },

  updateItemPrice(index, price) {
    this.invoiceItems[index].unit_price = parseFloat(price) || 0;
    this.updateItemTotal(index);
    this.calculateTotals();
  },

  updateItemTotal(index) {
    const item = this.invoiceItems[index];
    const total = item.quantity * item.unit_price;
    const rows = document.querySelectorAll('.invoice-item');
    rows[index].querySelector('.item-total').textContent = Format.currency(total);
  },

  calculateTotals() {
    const subtotal = this.invoiceItems.reduce((sum, item) => 
      sum + (item.quantity * item.unit_price), 0
    );
    
    const discount = parseFloat(document.getElementById('discount')?.value) || 0;
    const tax = parseFloat(document.getElementById('tax')?.value) || 0;
    const total = subtotal - discount + tax;
    
    document.getElementById('subtotal').textContent = Format.currency(subtotal);
    document.getElementById('total').textContent = Format.currency(total);
    
    // Update paid amount if it was 0 or equal to previous total
    const paidInput = document.getElementById('paid-amount');
    if (paidInput && (parseFloat(paidInput.value) === 0 || paidInput.dataset.auto === 'true')) {
      paidInput.value = total;
      paidInput.dataset.auto = 'true';
    }
  },

  updatePaymentStatus() {
    document.getElementById('paid-amount').dataset.auto = 'false';
  },

  async submitInvoice(type) {
    const partyId = document.getElementById('invoice-party').value;
    if (!partyId) {
      UI.toast(`الرجاء اختيار ${type === 'sale' ? 'العميل' : 'المورد'}`, 'warning');
      return;
    }

    const validItems = this.invoiceItems.filter(i => i.product_id && i.quantity > 0);
    if (validItems.length === 0) {
      UI.toast('الرجاء إضافة منتج واحد على الأقل', 'warning');
      return;
    }

    const data = {
      type,
      [type === 'sale' ? 'customer_id' : 'supplier_id']: parseInt(partyId),
      items: validItems.map(i => ({
        product_id: i.product_id,
        quantity: i.quantity,
        unit_price: i.unit_price
      })),
      discount_amount: parseFloat(document.getElementById('discount').value) || 0,
      tax_amount: parseFloat(document.getElementById('tax').value) || 0,
      paid_amount: parseFloat(document.getElementById('paid-amount').value) || 0,
      payment_method: document.getElementById('payment-method').value,
      notes: document.getElementById('notes').value
    };

    const btn = document.getElementById('save-invoice-btn');
    UI.loading(btn, true);

    try {
      const result = await API.post('/api/invoices', data);
      UI.closeModal();
      UI.toast('تم إنشاء الفاتورة بنجاح', 'success');
      
      // Ask to print
      setTimeout(() => {
        if (confirm('هل تريد طباعة الفاتورة؟')) {
          this.printInvoice(result.id);
        }
      }, 300);
      
      this.loadInvoices(type);
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  },

  async viewInvoice(id) {
    try {
      const invoice = await API.get(`/api/invoices/${id}`);
      
      UI.modal(`فاتورة ${invoice.invoice_number}`, `
        <div style="background: var(--gray-50); padding: 20px; border-radius: 12px; margin-bottom: 20px;">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
            <div>
              <div style="font-size: 12px; color: var(--gray-500);">رقم الفاتورة</div>
              <div style="font-weight: 600;">${invoice.invoice_number}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--gray-500);">التاريخ</div>
              <div style="font-weight: 600;">${Format.date(invoice.invoice_date)}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--gray-500);">${invoice.customer_id ? 'العميل' : 'المورد'}</div>
              <div style="font-weight: 600;">${invoice.customer_name || invoice.supplier_name || '-'}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--gray-500);">الحالة</div>
              <span class="badge badge-${invoice.payment_status === 'paid' ? 'success' : invoice.payment_status === 'partial' ? 'warning' : 'danger'}">
                ${invoice.payment_status === 'paid' ? 'مدفوعة' : invoice.payment_status === 'partial' ? 'جزئي' : 'غير مدفوعة'}
              </span>
            </div>
          </div>
        </div>

        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>المنتج</th>
                <th>الكمية</th>
                <th>السعر</th>
                <th>الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              ${invoice.items.map((item, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>${item.product_name} <code style="font-size: 11px;">${item.sku}</code></td>
                  <td>${Format.number(item.quantity)}</td>
                  <td>${Format.currency(item.unit_price)}</td>
                  <td style="font-weight: 600;">${Format.currency(item.total_price)}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot style="background: var(--gray-50); font-weight: 600;">
              <tr>
                <td colspan="4" style="text-align: left;">المجموع الفرعي:</td>
                <td>${Format.currency(invoice.subtotal)}</td>
              </tr>
              ${invoice.discount_amount > 0 ? `
                <tr>
                  <td colspan="4" style="text-align: left;">الخصم:</td>
                  <td style="color: var(--danger);">-${Format.currency(invoice.discount_amount)}</td>
                </tr>
              ` : ''}
              ${invoice.tax_amount > 0 ? `
                <tr>
                  <td colspan="4" style="text-align: left;">الضريبة:</td>
                  <td>${Format.currency(invoice.tax_amount)}</td>
                </tr>
              ` : ''}
              <tr style="font-size: 16px; color: var(--primary);">
                <td colspan="4" style="text-align: left;">الإجمالي:</td>
                <td>${Format.currency(invoice.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--gray-100);">
          <div style="display: flex; justify-content: space-between;">
            <div>
              <div style="font-size: 12px; color: var(--gray-500);">المبلغ المدفوع</div>
              <div style="font-weight: 600; color: var(--secondary);">${Format.currency(invoice.paid_amount)}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--gray-500);">المتبقي</div>
              <div style="font-weight: 600; color: ${invoice.total - invoice.paid_amount > 0 ? 'var(--danger)' : 'var(--gray-500)'};">
                ${Format.currency(invoice.total - invoice.paid_amount)}
              </div>
            </div>
          </div>
        </div>
      `, [
        { text: 'إغلاق', class: 'btn-secondary', onclick: 'UI.closeModal()' },
        { text: '🖨️ طباعة', class: 'btn-primary', onclick: `InvoicesPage.printInvoice(${invoice.id})` }
      ]);

    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  async showPaymentModal(invoiceId, amountDue) {
    UI.modal('إضافة دفعة', `
      <form id="payment-form">
        <div class="form-group">
          <label>المبلغ *</label>
          <input type="number" id="payment-amount" class="form-control" value="${amountDue}" 
                 min="0.01" max="${amountDue}" step="0.01" required>
        </div>
        <div class="form-group">
          <label>طريقة الدفع</label>
          <select id="payment-method-modal" class="form-control">
            <option value="cash">نقدي</option>
            <option value="bank">تحويل بنكي</option>
            <option value="check">شيك</option>
          </select>
        </div>
        <div class="form-group">
          <label>ملاحظات</label>
          <textarea id="payment-notes" class="form-control" rows="2"></textarea>
        </div>
      </form>
    `, [
      { text: 'إلغاء', class: 'btn-secondary', onclick: 'UI.closeModal()' },
      { text: 'تسجيل الدفع', class: 'btn-success', onclick: `InvoicesPage.submitPayment(${invoiceId})`, id: 'submit-payment-btn' }
    ]);
  },

  async submitPayment(invoiceId) {
    const amount = parseFloat(document.getElementById('payment-amount').value);
    if (!amount || amount <= 0) {
      UI.toast('الرجاء إدخال مبلغ صحيح', 'warning');
      return;
    }

    const btn = document.getElementById('submit-payment-btn');
    UI.loading(btn, true);

    try {
      await API.post(`/api/invoices/${invoiceId}/payment`, {
        amount,
        method: document.getElementById('payment-method-modal').value,
        notes: document.getElementById('payment-notes').value
      });
      
      UI.closeModal();
      UI.toast('تم تسجيل الدفع بنجاح', 'success');
      this.loadInvoices();
    } catch (error) {
      UI.toast(error.message, 'error');
    } finally {
      UI.loading(btn, false);
    }
  },

  async printInvoice(id) {
    try {
      const invoice = await API.get(`/api/invoices/${id}`);
      
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
          <title>فاتورة ${invoice.invoice_number}</title>
          <style>
            @media print {
              body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
              .no-print { display: none; }
            }
            body { direction: rtl; max-width: 800px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 20px; }
            .header h1 { margin: 0; }
            .info { display: flex; justify-content: space-between; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 12px; text-align: right; }
            th { background: #f5f5f5; }
            .totals { margin-top: 20px; border-top: 2px solid #333; padding-top: 20px; }
            .total-row { display: flex; justify-content: space-between; padding: 8px 0; }
            .grand-total { font-size: 20px; font-weight: bold; color: #2563EB; }
            .footer { margin-top: 40px; text-align: center; color: #666; }
          </style>
        </head>
        <body>
          <div class="no-print" style="text-align: center; padding: 20px;">
            <button onclick="window.print()" style="padding: 12px 24px; font-size: 16px; cursor: pointer;">
              🖨️ طباعة
            </button>
          </div>
          
          <div class="header">
            <h1>فاتورة ${invoice.type === 'sale' ? 'بيع' : 'شراء'}</h1>
            <p>رقم: ${invoice.invoice_number}</p>
          </div>
          
          <div class="info">
            <div>
              <p><strong>التاريخ:</strong> ${Format.date(invoice.invoice_date)}</p>
              <p><strong>${invoice.customer_id ? 'العميل' : 'المورد'}:</strong> 
                 ${invoice.customer_name || invoice.supplier_name || '-'}</p>
            </div>
            <div>
              <p><strong>الحالة:</strong> ${invoice.payment_status === 'paid' ? 'مدفوعة' : 'غير مدفوعة'}</p>
              <p><strong>طريقة الدفع:</strong> ${invoice.payment_method === 'cash' ? 'نقدي' : 'آجل'}</p>
            </div>
          </div>
          
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>المنتج</th>
                <th>الكمية</th>
                <th>السعر</th>
                <th>الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              ${invoice.items.map((item, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>${item.product_name}</td>
                  <td>${item.quantity}</td>
                  <td>${Format.currency(item.unit_price)}</td>
                  <td>${Format.currency(item.total_price)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          
          <div class="totals">
            <div class="total-row">
              <span>المجموع الفرعي:</span>
              <span>${Format.currency(invoice.subtotal)}</span>
            </div>
            ${invoice.discount_amount > 0 ? `
              <div class="total-row">
                <span>الخصم:</span>
                <span>-${Format.currency(invoice.discount_amount)}</span>
              </div>
            ` : ''}
            ${invoice.tax_amount > 0 ? `
              <div class="total-row">
                <span>الضريبة:</span>
                <span>${Format.currency(invoice.tax_amount)}</span>
              </div>
            ` : ''}
            <div class="total-row grand-total">
              <span>الإجمالي:</span>
              <span>${Format.currency(invoice.total)}</span>
            </div>
            <div class="total-row">
              <span>المدفوع:</span>
              <span>${Format.currency(invoice.paid_amount)}</span>
            </div>
            <div class="total-row">
              <span>المتبقي:</span>
              <span>${Format.currency(invoice.total - invoice.paid_amount)}</span>
            </div>
          </div>
          
          <div class="footer">
            <p>شكراً لتعاملكم معنا</p>
            <p>نظام المحاسبة المحلي - Accounting Pro</p>
          </div>
        </body>
        </html>
      `);
      printWindow.document.close();
      
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  }
};

window.InvoicesPage = InvoicesPage;