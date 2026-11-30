// =========================================================================
// STATE & CACHE (Alimentado pela API - sem dados de negócios no localStorage)
// =========================================================================
let storesCache = [];
let carsCache = [];
let usersCache = [];
let currentUser = getSavedUser();
let currentView = 'marketplace';
let currentViewParam = null;

let activeStoreIdForCar = null;
let selectedCarFiles = [];
let activeObjectUrls = [];

function getStores() {
  return storesCache;
}

function getCars() {
  return carsCache;
}

function getUsers() {
  return usersCache;
}

function getRoleLabel(role) {
  if (role === 'super_admin') return 'Super Admin (Master)';
  if (role === 'store_admin') return 'Dono de Loja';
  if (role === 'store_vendor') return 'Vendedor';
  return 'Visitante';
}

// =========================================================================
// API SYNC & AUTH
// =========================================================================
async function refreshAllData() {
  try {
    const includeInactive = Boolean(currentUser && currentUser.role === 'super_admin');
    const [storesData, carsData] = await Promise.all([
      apiGetStores(includeInactive),
      apiGetCars()
    ]);
    storesCache = Array.isArray(storesData) ? storesData : [];
    carsCache = Array.isArray(carsData) ? carsData : [];

    if (currentUser && currentUser.role === 'super_admin' && getToken()) {
      try {
        const usersData = await apiGetUsers();
        usersCache = Array.isArray(usersData) ? usersData : [];
      } catch (err) {
        if (err.message.toLowerCase().includes('sessão') || err.message.toLowerCase().includes('token')) {
          await logoutUser();
          return;
        }
      }
    } else {
      usersCache = [];
    }
  } catch (err) {
    showToast('Erro de Conexão', err.message || 'Não foi possível carregar os dados da API.', true);
  }
}

async function logoutUser() {
  apiLogout();
  currentUser = null;
  usersCache = [];
  showToast('Sessão Encerrada', 'Você saiu da conta. Modo de navegação pública ativo.');
  await refreshAllData();
  if (['access-management', 'dashboard-select', 'dashboard-manage'].includes(currentView)) {
    navigate('marketplace');
  } else {
    render();
  }
}

async function handleRealLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    const user = await apiLogin(email, password);
    currentUser = user;
    closeLoginSwitcherModal();
    document.getElementById('real-login-form').reset();
    showToast('Login Realizado', `Bem-vindo, ${user.name}!`);
    await refreshAllData();
    render();
  } catch (err) {
    showToast('Falha no Login', err.message, true);
  }
}

function openLoginSwitcherModal() {
  const logoutSection = document.getElementById('modal-logout-section');
  if (logoutSection) {
    logoutSection.classList.toggle('hidden', !currentUser);
  }
  document.getElementById('login-modal').classList.remove('hidden');
}

function closeLoginSwitcherModal() {
  document.getElementById('login-modal').classList.add('hidden');
}

// =========================================================================
// NAVIGATION & UI HELPERS
// =========================================================================
function navigate(view, param = null) {
  if (!currentUser && ['access-management', 'dashboard-select', 'dashboard-manage'].includes(view)) {
    showToast('Acesso Restrito', 'Faça login para acessar a área administrativa.', true);
    openLoginSwitcherModal();
    return;
  }
  currentView = view;
  currentViewParam = param;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

function toggleMobileMenu() {
  document.getElementById('mobile-menu').classList.toggle('hidden');
}

function showToast(title, msg, isError = false) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-title').innerText = title;
  document.getElementById('toast-msg').innerText = msg;
  document.getElementById('toast-icon').className = isError
    ? 'fa-solid fa-circle-exclamation text-rose-400 text-xl'
    : 'fa-solid fa-circle-check text-emerald-400 text-xl';

  toast.classList.remove('translate-y-32', 'opacity-0');
  setTimeout(() => toast.classList.add('translate-y-32', 'opacity-0'), 3500);
}

function renderUserBadge() {
  const badge = document.getElementById('current-user-badge');
  const mobileText = document.getElementById('mobile-role-text');
  const isLoggedIn = Boolean(currentUser);

  const authOnlyElements = [
    'nav-access-btn',
    'nav-dashboard-btn',
    'header-credentials-btn',
    'header-logout-btn',
    'mobile-header-logout-btn',
    'mobile-menu-access-btn',
    'mobile-menu-dashboard-btn',
    'mobile-menu-credentials-btn',
    'mobile-menu-logout-btn',
    'bottom-nav-access-btn',
    'bottom-nav-dashboard-btn',
    'footer-access-link',
    'footer-dashboard-link',
    'footer-master-box'
  ];

  authOnlyElements.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      if (id.includes('credentials') || id === 'footer-master-box') {
        el.classList.toggle('hidden', !(isLoggedIn && currentUser.role === 'super_admin'));
      } else {
        el.classList.toggle('hidden', !isLoggedIn);
      }
    }
  });

  if (!isLoggedIn) {
    badge.innerHTML = `
      <i class="fa-solid fa-right-to-bracket text-blue-400 text-base"></i>
      <div class="text-left">
        <span class="text-xs font-bold text-white block leading-tight">Entrar</span>
        <span class="text-[10px] text-slate-400 block leading-tight">Modo Público</span>
      </div>
    `;
    if (mobileText) mobileText.innerText = 'Entrar';
    return;
  }

  const color =
    currentUser.role === 'super_admin'
      ? 'text-amber-400'
      : currentUser.role === 'store_admin'
      ? 'text-blue-400'
      : 'text-emerald-400';

  badge.innerHTML = `
    <i class="fa-solid fa-circle-user ${color} text-lg"></i>
    <div class="text-left">
      <span class="text-xs font-bold text-white block leading-tight truncate max-w-[120px]">${currentUser.name}</span>
      <span class="text-[10px] text-slate-400 block leading-tight">${getRoleLabel(currentUser.role)}</span>
    </div>
    <i class="fa-solid fa-chevron-down text-[10px] text-slate-400 ml-1"></i>
  `;
  if (mobileText) mobileText.innerText = currentUser.name.split(' ')[0];
}

function render() {
  renderUserBadge();
  const container = document.getElementById('app-content');
  container.innerHTML = '';

  if (currentView === 'marketplace') container.innerHTML = renderMarketplaceHTML();
  else if (currentView === 'store-showroom') container.innerHTML = renderStoreShowroomHTML(currentViewParam);
  else if (currentView === 'stores-list') container.innerHTML = renderStoresListHTML();
  else if (currentView === 'access-management' && currentUser) container.innerHTML = renderAccessManagementHTML();
  else if (currentView === 'dashboard-select' && currentUser) container.innerHTML = renderDashboardSelectHTML();
  else if (currentView === 'dashboard-manage' && currentUser) container.innerHTML = renderDashboardManageHTML(currentViewParam);
  else {
    currentView = 'marketplace';
    container.innerHTML = renderMarketplaceHTML();
  }
}

// =========================================================================
// VIEW 1: MARKETPLACE
// =========================================================================
function renderMarketplaceHTML() {
  const cars = getCars();
  const stores = getStores();
  const brands = [...new Set(cars.map((c) => c.brand))];

  return `
    <div class="bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 border-b border-slate-800 py-12 px-4 sm:px-6 lg:px-8 mb-8">
      <div class="max-w-4xl mx-auto text-center space-y-4">
        <span class="bg-blue-500/10 text-blue-400 border border-blue-500/30 text-xs px-3 py-1 rounded-full font-semibold">Shopping Oficial de Veículos</span>
        <h1 class="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">O Maior Shopping de Carros Online</h1>
        <p class="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">Encontre o seu próximo veículo entre as ${stores.length} concessionárias oficiais com gerenciamento completo de estoque e fotos.</p>
        
        <div class="bg-slate-800/90 border border-slate-700 p-3 rounded-2xl shadow-2xl flex flex-col sm:flex-row gap-3 mt-6">
          <div class="flex-1 relative">
            <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3.5 text-slate-400 text-xs"></i>
            <input type="text" id="filter-search" oninput="filterCars()" placeholder="Buscar por modelo, marca ou opcionais..." class="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500">
          </div>
          <div class="sm:w-48">
            <select id="filter-brand" onchange="filterCars()" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500">
              <option value="">Todas as Marcas</option>
              ${brands.map((b) => `<option value="${b}">${b}</option>`).join('')}
            </select>
          </div>
          <div class="sm:w-52">
            <select id="filter-store" onchange="filterCars()" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500">
              <option value="">Todas as Lojas (${stores.length})</option>
              ${stores.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12">
      <div class="flex justify-between items-center mb-6">
        <h2 class="text-lg font-bold text-white flex items-center"><i class="fa-solid fa-shop text-blue-400 mr-2"></i>Concessionárias Parceiras</h2>
        <button onclick="navigate('stores-list')" class="text-xs text-blue-400 hover:underline font-semibold">Ver todas (${stores.length})</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        ${stores
          .map(
            (store) => `
          <div onclick="navigate('store-showroom', '${store.id}')" class="bg-slate-800 border border-slate-700/80 rounded-2xl overflow-hidden hover:border-blue-500 transition-all cursor-pointer shadow-xl flex flex-col group">
            <div class="h-36 relative overflow-hidden bg-slate-900">
              <img src="${store.banner}" alt="${store.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" onerror="this.src='https://placehold.co/1200x400/0f172a/cbd5e1?text=${encodeURIComponent(store.name)}'">
              <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent"></div>
              <div class="absolute top-3 right-3 bg-slate-900/80 px-2.5 py-1 rounded-full text-[11px] font-semibold text-amber-400 border border-amber-400/30">
                <i class="fa-solid fa-star mr-1"></i> ${store.rating}
              </div>
              <div class="absolute bottom-3 left-4 flex items-center space-x-3">
                <img src="${store.logo}" alt="Logo" class="w-12 h-12 rounded-xl object-cover border-2 border-slate-800 bg-slate-800" onerror="this.src='https://placehold.co/200x200/1e293b/cbd5e1?text=Loja'">
                <div>
                  <h3 class="font-bold text-white text-base leading-snug">${store.name}</h3>
                  <span class="text-[11px] text-slate-300 flex items-center"><i class="fa-solid fa-location-dot text-blue-400 mr-1"></i>${store.address}</span>
                </div>
              </div>
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between">
              <p class="text-slate-300 text-xs line-clamp-2 mb-4">${store.description}</p>
              <div class="flex items-center justify-between pt-3 border-t border-slate-700/60 text-xs">
                <span class="text-blue-400 font-semibold"><i class="fa-solid fa-car mr-1"></i>${cars.filter((c) => c.storeId == store.id).length} veículos</span>
                <span class="bg-blue-600/20 text-blue-300 px-3 py-1.5 rounded-lg group-hover:bg-blue-600 group-hover:text-white transition-colors">Entrar na Loja</span>
              </div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
      <div class="flex justify-between items-center mb-6 pt-6 border-t border-slate-800">
        <div>
          <span class="text-xs font-semibold text-blue-400 uppercase tracking-wider">Estoque Geral</span>
          <h2 class="text-xl md:text-2xl font-bold text-white">Todos os Veículos Anunciados</h2>
        </div>
        <span id="car-count-badge" class="text-xs bg-slate-800 text-slate-300 px-3 py-1.5 rounded-xl border border-slate-700 font-medium">${cars.length} carros disponíveis</span>
      </div>
      <div id="cars-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        ${renderCarsCards(cars)}
      </div>
    </div>
  `;
}

function renderCarsCards(carsList) {
  const stores = getStores();
  if (carsList.length === 0) {
    return `
      <div class="col-span-full py-16 text-center bg-slate-800/40 border border-slate-800 rounded-2xl">
        <i class="fa-solid fa-car-burst text-4xl text-slate-600 mb-3"></i>
        <h3 class="text-lg font-bold text-white mb-1">Nenhum veículo encontrado</h3>
        <p class="text-slate-400 text-xs">Tente mudar os filtros de busca para encontrar o carro desejado.</p>
      </div>
    `;
  }

  return carsList
    .map((car) => {
      const store = car.store || stores.find((s) => s.id == car.storeId) || { name: 'Loja Parceira' };
      const formattedPrice = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(car.price);
      const coverImage =
        car.images && car.images.length > 0
          ? car.images[0]
          : 'https://placehold.co/600x400/1e293b/cbd5e1?text=Sem+Foto';

      return `
        <div class="bg-slate-800 border border-slate-700/80 rounded-2xl overflow-hidden hover:border-slate-600 transition-all shadow-xl flex flex-col group">
          <div class="relative h-48 sm:h-52 overflow-hidden bg-slate-900">
            <img src="${coverImage}" alt="${car.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" onerror="this.src='https://placehold.co/600x400/1e293b/cbd5e1?text=Sem+Foto'">
            <div class="absolute top-3 left-3 bg-slate-900/80 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full border border-slate-700">${car.brand}</div>
            <div class="absolute top-3 right-3 bg-slate-900/80 text-amber-400 text-[10px] font-bold px-2 py-1 rounded-full border border-slate-700"><i class="fa-solid fa-camera mr-1"></i>${car.images ? car.images.length : 1}/6</div>
            <div class="absolute bottom-3 right-3 bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">${formattedPrice}</div>
          </div>
          <div class="p-4 sm:p-5 flex-1 flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span class="flex items-center text-blue-400 font-medium cursor-pointer hover:underline truncate mr-2" onclick="navigate('store-showroom', '${car.storeId}')">
                  <i class="fa-solid fa-shop mr-1"></i>${store.name}
                </span>
                <span class="flex-shrink-0">${car.year} &bull; ${Number(car.km).toLocaleString('pt-BR')} km</span>
              </div>
              <h3 class="font-bold text-white text-base mb-2 group-hover:text-blue-400 transition-colors line-clamp-1">${car.title}</h3>
              <p class="text-slate-300 text-xs line-clamp-2 mb-4">${car.desc}</p>
            </div>
            <div class="pt-3 border-t border-slate-700/60">
              <button onclick="openCarModal('${car.id}')" class="w-full bg-slate-700 hover:bg-blue-600 text-white text-xs font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center space-x-2">
                <span>Ver Detalhes e Fotos (Max 6)</span>
                <i class="fa-solid fa-arrow-right text-[10px]"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

function filterCars() {
  const search = document.getElementById('filter-search').value.toLowerCase();
  const brand = document.getElementById('filter-brand').value;
  const storeId = document.getElementById('filter-store').value;
  const cars = getCars();

  const filtered = cars.filter((car) => {
    const matchSearch = car.title.toLowerCase().includes(search) || car.desc.toLowerCase().includes(search);
    const matchBrand = brand === '' || car.brand === brand;
    const matchStore = storeId === '' || car.storeId == storeId;
    return matchSearch && matchBrand && matchStore;
  });

  document.getElementById('cars-grid').innerHTML = renderCarsCards(filtered);
  document.getElementById('car-count-badge').innerText = `${filtered.length} carros encontrados`;
}

// =========================================================================
// VIEW 2: STORE SHOWROOM
// =========================================================================
function renderStoreShowroomHTML(storeId) {
  const stores = getStores();
  const store = stores.find((s) => s.id == storeId) || stores[0];
  if (!store) {
    return `
      <div class="max-w-3xl mx-auto px-4 py-16 text-center">
        <h2 class="text-xl font-bold text-white mb-2">Nenhuma loja cadastrada</h2>
        ${currentUser && currentUser.role === 'super_admin' ? `<button onclick="openAddStoreModal()" class="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-semibold">Cadastrar Primeira Loja</button>` : ''}
      </div>
    `;
  }
  const cars = getCars().filter((c) => c.storeId == store.id);
  const canManageThisStore = currentUser && (currentUser.role === 'super_admin' || currentUser.storeId == store.id);

  return `
    <div class="relative bg-slate-900 border-b border-slate-800">
      <div class="h-60 md:h-80 w-full relative overflow-hidden bg-slate-950">
        <img src="${store.banner}" alt="${store.name}" class="w-full h-full object-cover" onerror="this.src='https://placehold.co/1400x400/0f172a/cbd5e1?text=${encodeURIComponent(store.name)}'">
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent"></div>
      </div>
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative -mt-16 sm:-mt-20 pb-8 flex flex-col md:flex-row items-start md:items-end justify-between gap-6">
        <div class="flex flex-col sm:flex-row items-start sm:items-end space-y-4 sm:space-y-0 sm:space-x-6">
          <img src="${store.logo}" alt="Logo" class="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-4 border-slate-900 shadow-2xl bg-slate-800" onerror="this.src='https://placehold.co/200x200/1e293b/cbd5e1?text=Loja'">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-1">
              <h1 class="text-2xl md:text-3xl font-extrabold text-white">${store.name}</h1>
              <span class="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs px-2.5 py-0.5 rounded-full font-semibold"><i class="fa-solid fa-check-circle mr-1"></i>Loja Oficial</span>
            </div>
            <p class="text-slate-300 text-xs md:text-sm max-w-xl leading-relaxed mb-1">${store.description}</p>
            <span class="text-xs text-amber-400 font-semibold"><i class="fa-solid fa-star mr-1"></i>Avaliação: ${store.rating} / 5.0</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-2.5 w-full sm:w-auto">
          <a href="https://wa.me/55${store.whatsapp.replace(/\D/g, '')}" target="_blank" class="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-3 rounded-xl transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center space-x-2">
            <i class="fa-brands fa-whatsapp text-base"></i>
            <span>WhatsApp da Loja</span>
          </a>
          ${
            canManageThisStore
              ? `
            <button onclick="navigate('dashboard-manage', '${store.id}')" class="bg-slate-800 hover:bg-slate-700 text-blue-400 text-xs font-semibold px-4 py-3 rounded-xl transition-all border border-slate-700 flex items-center justify-center space-x-2">
              <i class="fa-solid fa-pen-to-square"></i>
              <span>Gerenciar Loja</span>
            </button>
          `
              : ''
          }
        </div>
      </div>
    </div>

    <div class="bg-slate-900/80 border-b border-slate-800 py-3.5">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
        <div class="flex flex-wrap items-center gap-4 sm:gap-6">
          <span class="flex items-center"><i class="fa-solid fa-location-dot text-blue-400 mr-1.5 text-sm"></i>${store.address}</span>
          <span class="flex items-center"><i class="fa-solid fa-phone text-blue-400 mr-1.5 text-sm"></i>${store.whatsapp}</span>
        </div>
        <div class="text-slate-400 font-medium">
          <i class="fa-solid fa-car text-blue-400 mr-1.5"></i> Exibindo <strong class="text-white">${cars.length}</strong> veículos nesta loja
        </div>
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h2 class="text-xl md:text-2xl font-bold text-white mb-6">Veículos no Showroom da ${store.name}</h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        ${renderCarsCards(cars)}
      </div>
    </div>
  `;
}

// =========================================================================
// VIEW 3: STORES DIRECTORY
// =========================================================================
function renderStoresListHTML() {
  const stores = getStores();
  const cars = getCars();
  const isMaster = currentUser && currentUser.role === 'super_admin';

  return `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 pb-6 border-b border-slate-800 gap-4">
        <div>
          <span class="text-xs font-semibold text-blue-400 uppercase tracking-wider">Shopping de Concessionárias</span>
          <h1 class="text-2xl md:text-3xl font-extrabold text-white mt-1">Concessionárias Credenciadas (${stores.length})</h1>
          <p class="text-slate-400 text-xs sm:text-sm mt-1">Conheça as lojas oficiais cadastradas no shopping virtual.</p>
        </div>
        ${
          isMaster
            ? `
          <button onclick="openAddStoreModal()" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-lg shadow-emerald-600/20 flex items-center space-x-2">
            <i class="fa-solid fa-plus"></i>
            <span>Nova Loja</span>
          </button>
        `
            : ''
        }
      </div>
      ${
        stores.length === 0
          ? `
        <div class="py-16 text-center bg-slate-800/40 border border-slate-800 rounded-2xl">
          <i class="fa-solid fa-shop text-4xl text-slate-600 mb-3"></i>
          <h3 class="text-lg font-bold text-white mb-1">Nenhuma loja cadastrada</h3>
          <p class="text-slate-400 text-xs">Nenhuma concessionária disponível no momento.</p>
        </div>
      `
          : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          ${stores
            .map((store) => {
              const count = cars.filter((c) => c.storeId == store.id).length;
              return `
                <div class="bg-slate-800 border border-slate-700/80 rounded-2xl overflow-hidden shadow-xl flex flex-col hover:border-slate-600 transition-all">
                  <div class="h-40 relative bg-slate-900 overflow-hidden">
                    <img src="${store.banner}" alt="${store.name}" class="w-full h-full object-cover" onerror="this.src='https://placehold.co/1200x400/0f172a/cbd5e1?text=${encodeURIComponent(store.name)}'">
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent"></div>
                    <div class="absolute top-3 right-3 bg-slate-900/80 px-2.5 py-1 rounded-full text-[11px] font-semibold text-amber-400 border border-amber-400/30">
                      <i class="fa-solid fa-star mr-1"></i> ${store.rating}
                    </div>
                    <div class="absolute bottom-3 left-4 flex items-center space-x-3">
                      <img src="${store.logo}" alt="Logo" class="w-12 h-12 rounded-xl object-cover border-2 border-slate-800 bg-slate-800" onerror="this.src='https://placehold.co/200x200/1e293b/cbd5e1?text=Loja'">
                      <div>
                        <h3 class="font-bold text-white text-base">${store.name}</h3>
                        <span class="text-[11px] text-emerald-400 font-medium"><i class="fa-solid fa-circle-check mr-1"></i>Loja Parceira</span>
                      </div>
                    </div>
                  </div>
                  <div class="p-5 flex-1 flex flex-col justify-between">
                    <p class="text-slate-300 text-xs mb-6 leading-relaxed">${store.description}</p>
                    <div class="space-y-2.5">
                      <div class="flex items-center text-xs text-slate-400"><i class="fa-solid fa-location-dot text-blue-400 w-5"></i><span class="truncate">${store.address}</span></div>
                      <div class="flex items-center text-xs text-slate-400"><i class="fa-solid fa-phone text-blue-400 w-5"></i><span>${store.whatsapp}</span></div>
                      <div class="flex items-center text-xs text-slate-400"><i class="fa-solid fa-car text-blue-400 w-5"></i><span>${count} veículos em estoque</span></div>
                      <div class="pt-3 flex items-center gap-2">
                        <button onclick="navigate('store-showroom', '${store.id}')" class="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold py-2.5 px-3 rounded-xl transition-colors shadow-lg shadow-blue-500/20 flex items-center justify-center space-x-1.5">
                          <span>Visitar Vitrine</span>
                          <i class="fa-solid fa-arrow-right text-[10px]"></i>
                        </button>
                        ${
                          isMaster
                            ? `
                          <button onclick="openEditStoreModal('${store.id}')" title="Editar Loja" class="px-3 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold rounded-xl border border-slate-600 transition-colors">
                            <i class="fa-solid fa-pen-to-square"></i>
                          </button>
                          <button onclick="deleteStore('${store.id}')" title="Excluir Loja" class="px-3 py-2.5 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white text-xs font-semibold rounded-xl border border-rose-500/30 transition-colors">
                            <i class="fa-solid fa-trash"></i>
                          </button>
                        `
                            : ''
                        }
                      </div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `
      }
    </div>
  `;
}

// =========================================================================
// STORE CRUD MODALS & HANDLERS (API)
// =========================================================================
function openAddStoreModal() {
  document.getElementById('store-form-title').innerHTML = '<i class="fa-solid fa-shop text-emerald-400 mr-2"></i>Cadastrar Nova Loja';
  document.getElementById('edit-store-id').value = '';
  document.getElementById('store-form').reset();
  document.getElementById('modal-store-rating').value = '5.0';
  document.getElementById('store-form-modal').classList.remove('hidden');
}

function openEditStoreModal(storeId) {
  const store = getStores().find((s) => s.id == storeId);
  if (!store) return;

  document.getElementById('store-form-title').innerHTML = '<i class="fa-solid fa-pen-to-square text-blue-400 mr-2"></i>Modificar Loja';
  document.getElementById('edit-store-id').value = store.id;
  document.getElementById('modal-store-name').value = store.name;
  document.getElementById('modal-store-whatsapp').value = store.whatsapp;
  document.getElementById('modal-store-address').value = store.address;
  document.getElementById('modal-store-banner').value = store.banner;
  document.getElementById('modal-store-logo').value = store.logo;
  document.getElementById('modal-store-rating').value = store.rating;
  document.getElementById('modal-store-desc').value = store.description;
  document.getElementById('store-form-modal').classList.remove('hidden');
}

function closeStoreFormModal() {
  document.getElementById('store-form-modal').classList.add('hidden');
}

async function handleStoreFormSubmit(event) {
  event.preventDefault();
  const editId = document.getElementById('edit-store-id').value || null;
  const payload = {
    name: document.getElementById('modal-store-name').value.trim(),
    whatsapp: document.getElementById('modal-store-whatsapp').value.trim(),
    address: document.getElementById('modal-store-address').value.trim(),
    banner: document.getElementById('modal-store-banner').value.trim(),
    logo: document.getElementById('modal-store-logo').value.trim(),
    rating: parseFloat(document.getElementById('modal-store-rating').value) || 5.0,
    description: document.getElementById('modal-store-desc').value.trim()
  };

  try {
    await apiSaveStore(payload, editId);
    closeStoreFormModal();
    showToast(editId ? 'Loja Atualizada' : 'Loja Criada', 'Dados salvos no servidor com sucesso!');
    await refreshAllData();
    render();
  } catch (err) {
    showToast('Erro na Loja', err.message, true);
  }
}

async function handleStoreUpdate(event, storeId) {
  event.preventDefault();
  const payload = {
    name: document.getElementById('store-name').value.trim(),
    banner: document.getElementById('store-banner-url').value.trim(),
    logo: document.getElementById('store-logo-url').value.trim(),
    whatsapp: document.getElementById('store-whatsapp').value.trim(),
    address: document.getElementById('store-address').value.trim(),
    description: document.getElementById('store-desc').value.trim()
  };

  try {
    await apiSaveStore(payload, storeId);
    showToast('Outdoor Salvo', 'As alterações da loja foram atualizadas!');
    await refreshAllData();
    render();
  } catch (err) {
    showToast('Erro ao Salvar', err.message, true);
  }
}

async function deleteStore(storeId) {
  const store = getStores().find((s) => s.id == storeId);
  const label = store ? `"${store.name}"` : 'esta loja';
  if (!confirm(`Deseja realmente excluir ${label}?`)) return;

  try {
    await apiDeleteStore(storeId);
    showToast('Loja Excluída', 'A loja foi removida do sistema.');
    await refreshAllData();
    if (currentView === 'store-showroom' || currentView === 'dashboard-manage') {
      navigate('stores-list');
    } else {
      render();
    }
  } catch (err) {
    showToast('Erro ao Excluir', err.message, true);
  }
}

// =========================================================================
// VIEW 4: ACCESS & USER MANAGEMENT
// =========================================================================
function renderAccessManagementHTML() {
  const users = getUsers();
  const stores = getStores();

  return `
    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-slate-800">
        <div>
          <span class="text-xs font-semibold text-amber-400 uppercase tracking-wider"><i class="fa-solid fa-user-shield mr-1"></i>Controle de Segurança</span>
          <h1 class="text-2xl md:text-3xl font-extrabold text-white mt-1">Gerenciamento de Acessos e Usuários</h1>
          <p class="text-slate-400 text-xs sm:text-sm mt-1">Crie contas reais para seus lojistas e vendedores, definindo papéis e lojas.</p>
        </div>
        <button onclick="openUserFormModal()" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-lg shadow-emerald-600/20 flex items-center space-x-2">
          <i class="fa-solid fa-user-plus"></i>
          <span>Criar Novo Usuário</span>
        </button>
      </div>

      <div class="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
        <div class="px-6 py-4 bg-slate-900/50 border-b border-slate-700 flex justify-between items-center">
          <h3 class="font-bold text-sm text-white flex items-center">
            <i class="fa-solid fa-users text-blue-400 mr-2"></i>Usuários Cadastrados (${users.length})
          </h3>
        </div>
        <div class="divide-y divide-slate-700/60 overflow-x-auto">
          ${users
            .map((u) => {
              const userStore = stores.find((s) => s.id == u.storeId);
              const badgeClass =
                u.role === 'super_admin'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  : u.role === 'store_admin'
                  ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
              return `
                <div class="p-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-700/30 transition-colors">
                  <div class="flex items-center space-x-3 min-w-0">
                    <div class="w-10 h-10 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-blue-400 font-bold text-sm flex-shrink-0">
                      ${u.name.charAt(0).toUpperCase()}
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center space-x-2">
                        <h4 class="font-bold text-white text-sm truncate">${u.name}</h4>
                        ${currentUser && u.id === currentUser.id ? '<span class="bg-slate-700 text-xs text-slate-300 px-2 py-0.5 rounded">(Atual)</span>' : ''}
                      </div>
                      <p class="text-xs text-slate-400 truncate">${u.email}</p>
                    </div>
                  </div>
                  <div class="text-left sm:text-right">
                    <span class="inline-block text-[10px] px-2.5 py-1 rounded-full font-semibold border ${badgeClass} mb-1">${getRoleLabel(u.role)}</span>
                    <span class="text-[11px] text-slate-400 block">${userStore ? userStore.name : 'Acesso Global'}</span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function openUserFormModal() {
  const stores = getStores();
  document.getElementById('user-store-id').innerHTML = stores.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
  document.getElementById('user-form').reset();
  document.getElementById('edit-user-id').value = '';
  toggleStoreSelectForRole();
  document.getElementById('user-form-modal').classList.remove('hidden');
}

function closeUserFormModal() {
  document.getElementById('user-form-modal').classList.add('hidden');
}

function toggleStoreSelectForRole() {
  const role = document.getElementById('user-role').value;
  const container = document.getElementById('user-store-container');
  if (role === 'super_admin') container.classList.add('hidden');
  else container.classList.remove('hidden');
}

async function handleUserFormSubmit(event) {
  event.preventDefault();
  const role = document.getElementById('user-role').value;
  const payload = {
    name: document.getElementById('user-name').value.trim(),
    email: document.getElementById('user-email').value.trim(),
    password: document.getElementById('user-password').value,
    role,
    storeId: role === 'super_admin' ? null : document.getElementById('user-store-id').value
  };

  try {
    await apiCreateUser(payload);
    closeUserFormModal();
    showToast('Usuário Criado', `A conta de ${payload.name} já pode fazer login.`);
    await refreshAllData();
    render();
  } catch (err) {
    showToast('Erro ao Criar Usuário', err.message, true);
  }
}

// =========================================================================
// VIEW 5 & 6: DASHBOARD SELECT & MANAGE
// =========================================================================
function renderDashboardSelectHTML() {
  const stores = getStores();
  const isMaster = currentUser.role === 'super_admin';
  let allowedStores = stores;
  if (!isMaster && currentUser.storeId) {
    allowedStores = stores.filter((s) => s.id == currentUser.storeId);
  }

  return `
    <div class="max-w-5xl mx-auto px-4 py-10">
      <div class="flex flex-col sm:flex-row justify-between items-center gap-4 mb-8">
        <div class="text-center sm:text-left">
          <span class="text-xs font-semibold text-blue-400 uppercase tracking-wider">Painel Administrativo</span>
          <h1 class="text-2xl md:text-3xl font-extrabold text-white mt-1 mb-1">Selecione a Concessionária para Gerenciar</h1>
          <p class="text-slate-400 text-xs sm:text-sm">
            Autenticado como <strong class="text-white">${currentUser.name}</strong> (${getRoleLabel(currentUser.role)}).
          </p>
        </div>
        ${
          isMaster
            ? `
          <button onclick="openAddStoreModal()" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-lg shadow-emerald-600/20 flex items-center space-x-2 flex-shrink-0">
            <i class="fa-solid fa-plus"></i>
            <span>Nova Loja</span>
          </button>
        `
            : ''
        }
      </div>
      ${
        allowedStores.length === 0
          ? `
        <div class="py-16 text-center bg-slate-800/40 border border-slate-800 rounded-2xl">
          <i class="fa-solid fa-shop text-4xl text-slate-600 mb-3"></i>
          <h3 class="text-lg font-bold text-white mb-1">Nenhuma loja disponível</h3>
          <p class="text-slate-400 text-xs">Cadastre uma nova loja ou vincule seu usuário a uma concessionária.</p>
        </div>
      `
          : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
          ${allowedStores
            .map(
              (store) => `
            <div class="bg-slate-800 border border-slate-700 p-5 rounded-2xl hover:border-blue-500 transition-all flex flex-col justify-between group shadow-lg">
              <div onclick="navigate('dashboard-manage', '${store.id}')" class="flex items-center space-x-4 mb-4 cursor-pointer">
                <img src="${store.logo}" alt="Logo" class="w-14 h-14 rounded-xl object-cover bg-slate-900 border border-slate-700" onerror="this.src='https://placehold.co/200x200/1e293b/cbd5e1?text=Loja'">
                <div class="min-w-0 flex-1">
                  <h4 class="font-bold text-white text-base group-hover:text-blue-400 transition-colors truncate">${store.name}</h4>
                  <p class="text-slate-400 text-xs truncate"><i class="fa-solid fa-location-dot mr-1"></i>${store.address}</p>
                </div>
              </div>
              <div class="pt-3 border-t border-slate-700/60 flex items-center justify-between text-xs gap-2">
                <button onclick="navigate('dashboard-manage', '${store.id}')" class="text-blue-400 hover:text-blue-300 font-medium flex items-center space-x-1">
                  <span>Abrir Painel</span>
                  <i class="fa-solid fa-chevron-right text-[10px]"></i>
                </button>
                ${
                  isMaster
                    ? `
                  <div class="flex items-center space-x-1.5">
                    <button onclick="openEditStoreModal('${store.id}')" title="Modificar Loja" class="p-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg border border-slate-600 transition-colors">
                      <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button onclick="deleteStore('${store.id}')" title="Excluir Loja" class="p-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white rounded-lg border border-rose-500/30 transition-colors">
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  </div>
                `
                    : ''
                }
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `
      }
    </div>
  `;
}

function renderDashboardManageHTML(storeId) {
  const stores = getStores();
  const store = stores.find((s) => s.id == storeId) || stores[0];
  if (!store) return renderDashboardSelectHTML();

  const cars = getCars().filter((c) => c.storeId == store.id);
  const isMaster = currentUser.role === 'super_admin';
  const canEditOutdoor = isMaster || (currentUser.role === 'store_admin' && currentUser.storeId == store.id);

  return `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow-xl mb-8">
        <div class="flex items-center space-x-4">
          <img src="${store.logo}" alt="Logo" class="w-16 h-16 rounded-2xl object-cover border border-slate-700 bg-slate-900" onerror="this.src='https://placehold.co/200x200/1e293b/cbd5e1?text=Loja'">
          <div>
            <h1 class="text-lg md:text-xl font-bold text-white">Painel: ${store.name}</h1>
            <p class="text-xs text-slate-400">Gerenciamento de estoque (até 6 fotos por veículo) e outdoor.</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="navigate('store-showroom', '${store.id}')" class="bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors flex items-center space-x-2">
            <i class="fa-solid fa-eye"></i><span>Ver Vitrine Pública</span>
          </button>
          <button onclick="navigate('dashboard-select')" class="bg-slate-900 hover:bg-slate-700 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors border border-slate-700">
            <i class="fa-solid fa-arrows-rotate mr-1"></i>Mudar Loja
          </button>
          ${
            isMaster
              ? `
            <button onclick="deleteStore('${store.id}')" class="bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors border border-rose-500/30 flex items-center space-x-1.5">
              <i class="fa-solid fa-trash"></i><span>Excluir Loja</span>
            </button>
          `
              : ''
          }
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div class="bg-slate-800 border border-slate-700 rounded-2xl p-5 shadow-xl h-fit">
          <h3 class="text-white font-bold text-sm mb-4 flex items-center pb-3 border-b border-slate-700">
            <i class="fa-solid fa-image text-blue-500 mr-2"></i>Outdoor e Perfil da Loja
          </h3>
          ${
            !canEditOutdoor
              ? `
            <div class="p-4 bg-slate-900/60 border border-amber-500/20 rounded-xl text-xs text-slate-300 space-y-2">
              <span class="text-amber-400 font-bold block"><i class="fa-solid fa-lock mr-1"></i>Permissão Restrita</span>
              <p>Sua conta possui papel de vendedor. Você pode cadastrar veículos, mas a edição do outdoor é reservada ao Lojista ou Master.</p>
            </div>
          `
              : `
            <form onsubmit="handleStoreUpdate(event, '${store.id}')" class="space-y-4">
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">Nome da Loja</label>
                <input type="text" id="store-name" value="${store.name}" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">URL do Banner (Outdoor)</label>
                <input type="url" id="store-banner-url" value="${store.banner}" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">URL do Logotipo</label>
                <input type="url" id="store-logo-url" value="${store.logo}" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">WhatsApp</label>
                <input type="text" id="store-whatsapp" value="${store.whatsapp}" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">Endereço (Cidade - UF)</label>
                <input type="text" id="store-address" value="${store.address}" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white">
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">Descrição</label>
                <textarea id="store-desc" rows="3" required class="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white">${store.description}</textarea>
              </div>
              <button type="submit" class="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-3 rounded-xl transition-colors shadow-lg shadow-blue-500/20">
                Salvar Outdoor
              </button>
            </form>
          `
          }
        </div>

        <div class="lg:col-span-2 bg-slate-800 border border-slate-700 rounded-2xl p-5 shadow-xl">
          <div class="flex justify-between items-center mb-6 pb-3 border-b border-slate-700">
            <h3 class="text-white font-bold text-sm flex items-center">
              <i class="fa-solid fa-car text-blue-500 mr-2"></i>Gerenciar Veículos (${cars.length})
            </h3>
            <button onclick="openAddCarModal('${store.id}')" class="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-lg shadow-emerald-600/20 flex items-center space-x-2">
              <i class="fa-solid fa-plus"></i><span>Anunciar Carro</span>
            </button>
          </div>
          <div class="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
            ${
              cars.length === 0
                ? `<div class="text-center py-12 text-slate-500 text-xs">Nenhum veículo cadastrado por esta loja ainda.</div>`
                : cars
                    .map((car) => {
                      const fmtPrice = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(car.price);
                      const cover = car.images && car.images.length > 0 ? car.images[0] : '';
                      return `
                        <div class="bg-slate-900 border border-slate-700/80 rounded-xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
                          <div class="flex items-center space-x-3.5 w-full sm:w-auto">
                            <img src="${cover}" class="w-20 h-16 rounded-lg object-cover bg-slate-800 flex-shrink-0" onerror="this.src='https://placehold.co/600x400/1e293b/cbd5e1?text=Sem+Foto'">
                            <div class="min-w-0">
                              <h4 class="font-bold text-white text-xs sm:text-sm truncate">${car.title}</h4>
                              <div class="flex items-center space-x-2 text-[11px] text-slate-400 mt-1">
                                <span class="text-blue-400 font-semibold">${fmtPrice}</span>
                                <span>&bull;</span><span>${car.year}</span>
                                <span>&bull;</span><span>${Number(car.km).toLocaleString('pt-BR')} km</span>
                                <span>&bull;</span><span class="text-amber-400">${car.images ? car.images.length : 1} foto(s)</span>
                              </div>
                            </div>
                          </div>
                          <div class="flex items-center space-x-2 w-full sm:w-auto justify-end">
                            <button onclick="deleteCar('${car.id}')" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white text-xs font-semibold rounded-lg border border-rose-500/30">
                              <i class="fa-solid fa-trash"></i> Excluir
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// CAR UPLOAD (MAX 6 PHOTOS VIA FORMDATA) & MODAL
// =========================================================================
function clearPreviewUrls() {
  activeObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  activeObjectUrls = [];
}

function resetCarPhotoSelection() {
  clearPreviewUrls();
  selectedCarFiles = [];
  const fileInput = document.getElementById('car-file-input');
  if (fileInput) fileInput.value = '';
  renderFormPhotosPreview();
}

function openAddCarModal(storeId) {
  activeStoreIdForCar = storeId;
  resetCarPhotoSelection();
  document.getElementById('car-form-title').innerText = 'Anunciar Novo Veículo';
  document.getElementById('edit-car-id').value = '';
  document.getElementById('car-form').reset();
  document.getElementById('car-form-modal').classList.remove('hidden');
}

function closeCarFormModal() {
  resetCarPhotoSelection();
  document.getElementById('car-form-modal').classList.add('hidden');
}

function handleCarFilesSelected(event) {
  const files = Array.from(event.target.files || []);
  if (files.length === 0) return;

  const urlInput = document.getElementById('car-images-input').value;
  const existingUrlsCount = urlInput.split(',').map((u) => u.trim()).filter(Boolean).length;
  const remainingSlots = Math.max(0, 6 - (selectedCarFiles.length + existingUrlsCount));

  if (remainingSlots === 0) {
    showToast('Limite Atingido', 'O limite máximo é de 6 fotos por veículo.', true);
    event.target.value = '';
    return;
  }

  const accepted = files.slice(0, remainingSlots);
  if (files.length > remainingSlots) {
    showToast('Limite de 6 Fotos', `Apenas ${remainingSlots} foto(s) adicionada(s) para manter o limite de 6.`);
  }

  selectedCarFiles = [...selectedCarFiles, ...accepted];
  renderFormPhotosPreview();
  event.target.value = '';
}

function renderFormPhotosPreview() {
  const previewEl = document.getElementById('car-photos-preview');
  if (!previewEl) return;

  clearPreviewUrls();

  if (selectedCarFiles.length === 0) {
    previewEl.innerHTML = '';
    return;
  }

  previewEl.innerHTML = selectedCarFiles
    .map((file, idx) => {
      const objectUrl = URL.createObjectURL(file);
      activeObjectUrls.push(objectUrl);
      return `
        <div class="relative group rounded-lg overflow-hidden border border-slate-700 bg-slate-900 h-14">
          <img src="${objectUrl}" class="w-full h-full object-cover">
          <button type="button" onclick="removeFormPhoto(${idx})" title="Remover foto" class="absolute top-0.5 right-0.5 bg-rose-600 text-white w-5 h-5 rounded-full text-[10px] flex items-center justify-center">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `;
    })
    .join('');
}

function removeFormPhoto(index) {
  selectedCarFiles.splice(index, 1);
  renderFormPhotosPreview();
}

async function handleCarFormSubmit(event) {
  event.preventDefault();

  const title = document.getElementById('car-title').value.trim();
  const brand = document.getElementById('car-brand').value.trim();
  const price = document.getElementById('car-price').value;
  const year = document.getElementById('car-year').value;
  const km = document.getElementById('car-km').value;
  const desc = document.getElementById('car-desc').value.trim();
  const imageUrls = document.getElementById('car-images-input').value.trim();

  const urlCount = imageUrls ? imageUrls.split(',').map((u) => u.trim()).filter(Boolean).length : 0;
  if (selectedCarFiles.length + urlCount === 0) {
    showToast('Foto Obrigatória', 'Envie ou informe pelo menos uma foto.', true);
    return;
  }

  if (selectedCarFiles.length + urlCount > 6) {
    showToast('Limite de 6 Fotos', 'Cada veículo aceita no máximo 6 fotos somando arquivos e URLs.', true);
    return;
  }

  const formData = new FormData();
  formData.append('title', title);
  formData.append('brand', brand);
  formData.append('price', price);
  formData.append('year', year);
  formData.append('km', km);
  formData.append('desc', desc);
  formData.append('storeId', activeStoreIdForCar);
  formData.append('imageUrls', imageUrls);

  selectedCarFiles.forEach((file) => {
    formData.append('photos', file);
  });

  try {
    await apiCreateCar(formData);
    closeCarFormModal();
    showToast('Veículo Anunciado', 'As fotos foram enviadas para a nuvem e o anúncio já está no ar!');
    await refreshAllData();
    render();
  } catch (err) {
    showToast('Erro ao Salvar', err.message, true);
  }
}

async function deleteCar(carId) {
  if (!confirm('Deseja realmente excluir este veículo?')) return;
  try {
    await apiDeleteCar(carId);
    showToast('Veículo Excluído', 'O anúncio foi removido.');
    await refreshAllData();
    render();
  } catch (err) {
    showToast('Erro ao Excluir', err.message, true);
  }
}

function openCarModal(carId) {
  const car = getCars().find((c) => c.id == carId);
  if (!car) return;
  const store = car.store || getStores().find((s) => s.id == car.storeId) || { name: 'Loja Oficial', whatsapp: '(11) 99999-9888' };
  const images = car.images && car.images.length > 0 ? car.images : ['https://placehold.co/800x600/1e293b/cbd5e1?text=Sem+Foto'];
  const fmtPrice = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(car.price);

  const modalContent = document.getElementById('car-modal-content');
  modalContent.innerHTML = `
    <div class="relative bg-slate-900 h-72 sm:h-96">
      <img id="active-car-preview" src="${images[0]}" class="w-full h-full object-cover" onerror="this.src='https://placehold.co/800x600/1e293b/cbd5e1?text=Sem+Foto'">
      <button onclick="closeCarModal()" class="absolute top-4 right-4 bg-slate-900/80 text-white w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-800"><i class="fa-solid fa-xmark text-lg"></i></button>
      <div class="absolute bottom-4 left-4 bg-blue-600 text-white font-bold px-4 py-1.5 rounded-xl text-sm shadow-lg">${fmtPrice}</div>
    </div>
    ${
      images.length > 1
        ? `
      <div class="bg-slate-950 p-3 flex space-x-2 overflow-x-auto border-t border-slate-800">
        ${images
          .map(
            (img) => `
          <img src="${img}" onclick="document.getElementById('active-car-preview').src='${img}'" class="w-16 h-12 rounded-lg object-cover cursor-pointer border-2 border-slate-700 hover:border-blue-500 transition-all flex-shrink-0">
        `
          )
          .join('')}
      </div>
    `
        : ''
    }
    <div class="p-6 space-y-4">
      <div class="flex justify-between items-start">
        <div>
          <span class="text-xs font-semibold text-blue-400 uppercase tracking-wider">${car.brand} &bull; Ano ${car.year}</span>
          <h2 class="text-xl sm:text-2xl font-bold text-white mt-1">${car.title}</h2>
        </div>
        <span class="text-xs bg-slate-900 text-slate-300 px-3 py-1.5 rounded-xl border border-slate-700">${Number(car.km).toLocaleString('pt-BR')} km</span>
      </div>
      <p class="text-slate-300 text-xs sm:text-sm leading-relaxed">${car.desc}</p>
      <div class="pt-4 border-t border-slate-700 flex flex-col sm:flex-row justify-between items-center gap-3">
        <div class="text-xs text-slate-400 flex items-center">
          <i class="fa-solid fa-shop text-blue-400 mr-1.5"></i> Concessionária: <strong class="text-white ml-1">${store.name}</strong>
        </div>
        <a href="https://wa.me/55${store.whatsapp.replace(/\D/g, '')}?text=Olá,%20tenho%20interesse%20no%20veículo:%20${encodeURIComponent(car.title)}" target="_blank" class="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-6 py-3 rounded-xl transition-colors shadow-lg flex items-center justify-center space-x-2">
          <i class="fa-brands fa-whatsapp text-base"></i>
          <span>Negociar via WhatsApp</span>
        </a>
      </div>
    </div>
  `;
  document.getElementById('car-modal').classList.remove('hidden');
}

function closeCarModal() {
  document.getElementById('car-modal').classList.add('hidden');
}

// =========================================================================
// INIT
// =========================================================================
window.addEventListener('DOMContentLoaded', async () => {
  await refreshAllData();
  render();
});