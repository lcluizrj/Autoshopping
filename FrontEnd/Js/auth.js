const AUTH_TOKEN_KEY = 'autoshopping_token';
const AUTH_USER_KEY = 'autoshopping_user';

function getBaseApiUrl() {
  if (typeof API_URL !== 'undefined' && API_URL) {
    return API_URL.replace(/\/+$/, '');
  }
  return 'https://autoshoppingbackend.onrender.com/api';
}

function getToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

function setToken(token) {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

function getSavedUser() {
  const raw = localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(AUTH_USER_KEY);
    return null;
  }
}

function setSavedUser(user) {
  if (user) {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(AUTH_USER_KEY);
  }
}

function authHeaders(extra = {}) {
  const token = getToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra
  };
}

async function apiRequest(endpoint, options = {}) {
  const url = `${getBaseApiUrl()}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...authHeaders(options.headers || {})
  };

  if (!isFormData && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const msg =
      (data && (data.error || data.message)) ||
      `Erro na requisição (${response.status}).`;
    throw new Error(msg);
  }

  return data;
}

// =========================================================================
// AUTENTICAÇÃO
// =========================================================================
async function apiLogin(email, password) {
  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });

  if (data && data.token) {
    setToken(data.token);
  }
  const user = data && data.user ? data.user : data;
  setSavedUser(user);
  return user;
}

function apiLogout() {
  setToken(null);
  setSavedUser(null);
}

// =========================================================================
// LOJAS, VEÍCULOS E USUÁRIOS
// =========================================================================
async function apiGetStores(includeInactive = false) {
  const query = includeInactive ? '?includeInactive=true' : '';
  return apiRequest(`/stores${query}`, { method: 'GET' });
}

async function apiSaveStore(payload, storeId = null) {
  if (storeId) {
    return apiRequest(`/stores/${storeId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }
  return apiRequest('/stores', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

async function apiDeleteStore(storeId) {
  return apiRequest(`/stores/${storeId}`, {
    method: 'DELETE'
  });
}

async function apiGetCars() {
  return apiRequest('/cars', { method: 'GET' });
}

async function apiCreateCar(formData) {
  return apiRequest('/cars', {
    method: 'POST',
    body: formData
  });
}

async function apiDeleteCar(carId) {
  return apiRequest(`/cars/${carId}`, {
    method: 'DELETE'
  });
}

async function apiGetUsers() {
  return apiRequest('/users', { method: 'GET' });
}

async function apiCreateUser(payload) {
  return apiRequest('/users', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}