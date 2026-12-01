const API_URL = 'https://autoshoppingbackend.onrender.com/api';

function getToken() {
  return localStorage.getItem('autoshopping_token');
}

function getSavedUser() {
  const raw = localStorage.getItem('autoshopping_user');
  return raw ? JSON.parse(raw) : null;
}

function authHeaders(extra = {}) {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra };
}

async function apiLogin(email, password) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao entrar');

  localStorage.setItem('autoshopping_token', data.token);
  localStorage.setItem('autoshopping_user', JSON.stringify(data.user));
  return data.user;
}

function apiLogout() {
  localStorage.removeItem('autoshopping_token');
  localStorage.removeItem('autoshopping_user');
}

async function apiGetUsers() {
  const res = await fetch(`${API_URL}/auth/users`, {
    headers: authHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao buscar usuários');
  return data;
}

async function apiCreateUser(userData) {
  const res = await fetch(`${API_URL}/auth/users`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(userData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao criar usuário');
  return data;
}

async function apiGetStores(includeInactive = false) {
  const query = includeInactive ? '?all=true' : '';
  const res = await fetch(`${API_URL}/stores${query}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao buscar lojas');
  return data;
}

async function apiSaveStore(storeData, editId = null) {
  const method = editId ? 'PUT' : 'POST';
  const url = editId ? `${API_URL}/stores/${editId}` : `${API_URL}/stores`;

  const res = await fetch(url, {
    method,
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(storeData)
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao salvar loja');
  return data;
}

async function apiDeleteStore(storeId) {
  const res = await fetch(`${API_URL}/stores/${storeId}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao excluir loja');
  return data;
}

async function apiGetCars() {
  const res = await fetch(`${API_URL}/cars`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao buscar veículos');
  return data;
}

async function apiCreateCar(formData) {
  const res = await fetch(`${API_URL}/cars`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao salvar veículo');
  return data;
}

async function apiDeleteCar(carId) {
  const res = await fetch(`${API_URL}/cars/${carId}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao excluir veículo');
  return data;
}