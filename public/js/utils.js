// Minimal utils.js - save to public/js/utils.js
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

const Storage = {
  get(key, defaultValue = null) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
      return defaultValue;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

const API = {
  async request(url, options = {}) {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : '',
        ...options.headers
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
  get(url) { return this.request(url); },
  post(url, data) { return this.request(url, { method: 'POST', body: JSON.stringify(data) }); },
  put(url, data) { return this.request(url, { method: 'PUT', body: JSON.stringify(data) }); }
};

const UI = {
  toast(message, type = 'info') {
    alert(message); // Simple fallback
  },
  confirm(message, onConfirm) {
    if (confirm(message)) onConfirm();
  },
  modal(title, content, buttons) {
    // Simple fallback
    console.log('Modal:', title);
  },
  closeModal() {},
  loading(element, isLoading) {
    if (element) element.disabled = isLoading;
  },
  emptyState(icon, title, message) {
    return `<div style="text-align:center;padding:40px;"><div style="font-size:48px;">${icon}</div><h3>${title}</h3><p>${message}</p></div>`;
  }
};

const Format = {
  currency(amount) {
    return amount ? amount.toLocaleString('ar-EG') + ' ج.م' : '-';
  },
  number(num) {
    return num ? num.toLocaleString('ar-EG') : '-';
  },
  relativeTime(date) {
    return date ? new Date(date).toLocaleDateString('ar-EG') : '-';
  }
};

const Form = {
  validate(form) { return form ? form.checkValidity() : false; },
  serialize(form) {
    const data = {};
    if (form) {
      new FormData(form).forEach((value, key) => data[key] = value);
    }
    return data;
  }
};