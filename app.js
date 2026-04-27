const LS_KEY = "greenmap_spaces";

const TYPE_ICONS = {
  "Public Park":       "park",
  "Garden":            "filter_vintage",
  "Nature Reserve":    "eco",
  "Community Garden":  "agriculture",
  "Forest":            "forest",
};

const TYPE_COLORS = {
  "Public Park":      "bg-secondary",
  "Garden":           "bg-tertiary",
  "Nature Reserve":   "bg-primary",
  "Community Garden": "bg-tertiary",
  "Forest":           "bg-primary",
};

const FAC_ICONS = {
  "Benches":              "chair_alt",
  "Walking Trails":       "directions_walk",
  "Children's Play Area": "toys",
  "Parking":              "local_parking",
  "Toilets":              "wc",
  "Café":                 "local_cafe",
  "Sports Area":          "sports_soccer",
  "Playground":           "toys",
  "Dog Friendly":         "pets"
};

const MAP_STYLES = {
    light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    satellite: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
};

const ECO_TIPS = [
    "Did you know urban parks can reduce city temperatures by up to 2°C?",
    "A single mature tree can absorb 48lbs of CO2 per year.",
    "Native plants in community gardens save 30% more water than lawns.",
    "Green corridors help local birds migrate safely through concrete cities.",
    "Soil in forests can act as a massive sponge, preventing urban floods."
];

let map;
let baseLayer;
let markersLayer = L.layerGroup();
let allSpaces = [];
let filteredSpaces = [];
let currentView = "map";
let activeMarkerId = null;
let currentMapStyle = 'light';

function loadSpaces() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return null;
}

function saveSpaces(spaces) {
  localStorage.setItem(LS_KEY, JSON.stringify(spaces));
}

function initData() {
  let stored = loadSpaces();
  if (!stored || stored.length === 0) {
    stored = SAMPLE_GREEN_SPACES.map((s) => ({ ...s }));
    saveSpaces(stored);
  }
  allSpaces = stored;
}

function switchView(viewName) {
    currentView = viewName;
    
    document.querySelectorAll('.app-view').forEach(view => {
        view.classList.remove('active');
    });
    const targetView = document.getElementById(`view-${viewName}`);
    if (targetView) targetView.classList.add('active');
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active-nav');
    });
    const targetNav = document.getElementById(`nav-${viewName}`);
    if (targetNav) targetNav.classList.add('active-nav');

    if (targetView) {
        targetView.classList.add('view-fade-enter');
        setTimeout(() => targetView.classList.remove('view-fade-enter'), 400);
    }

    if (viewName === 'map') {
        setTimeout(() => { if (map) map.invalidateSize(); }, 200);
        renderFeaturedCarousel();
    } else if (viewName === 'list') {
        renderListView(filteredSpaces);
    } else if (viewName === 'add') {
        resetForm();
        cycleEcoTips();
    } else if (viewName === 'profile') {
        updateImpactStats();
    }
}

function initMap() {
  map = L.map("map", {
    center: [20.5937, 78.9629],
    zoom: 5,
    zoomControl: false,
  });

  baseLayer = L.tileLayer(MAP_STYLES.light, {
      attribution: '&copy; Arbor & Earth',
      maxZoom: 19,
  }).addTo(map);

  markersLayer.addTo(map);
  
  map.on('click', (e) => {
    if (e.originalEvent.target.id === 'map') {
        hidePeekCard();
    }
  });
}

function createMarkerIcon(type) {
  const icon = TYPE_ICONS[type] || "forest";
  const bgColor = TYPE_COLORS[type] || "bg-primary";
  
  return L.divIcon({
    className: "",
    html: `
        <div class="group cursor-pointer">
            <div class="leaf-pin w-10 h-10 ${bgColor} shadow-lg transition-transform group-hover:scale-110">
                <div class="leaf-pin-inner">
                    <span class="material-symbols-outlined text-white text-[16px]" style="font-variation-settings: 'FILL' 1;">${icon}</span>
                </div>
            </div>
        </div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
  });
}

function renderMarkers(spaces) {
  markersLayer.clearLayers();

  spaces.forEach((space) => {
    if (!space.lat || !space.lng) return;

    const marker = L.marker([space.lat, space.lng], {
      icon: createMarkerIcon(space.type),
    });

    marker.on("click", () => {
        showPeekCard(space);
        map.flyTo([space.lat, space.lng], 14, { duration: 0.8 });
    });

    markersLayer.addLayer(marker);
  });
}

function changeMapStyle(style, el) {
    if (!MAP_STYLES[style]) return;
    currentMapStyle = style;
    baseLayer.setUrl(MAP_STYLES[style]);
    
    document.querySelectorAll('.layer-btn').forEach(btn => btn.classList.remove('active'));
    if (el) el.classList.add('active');
    
    showToast(`🗺️ Map style: ${style}`, "info");
}

function renderFeaturedCarousel() {
    const carousel = document.getElementById('featured-carousel');
    const featured = [...allSpaces].sort((a,b) => b.rating - a.rating).slice(0, 5);
    
    carousel.innerHTML = featured.map(space => `
        <div onclick="focusSpace(${space.id})" class="featured-card w-64 bg-surface-container-lowest/80 backdrop-blur-xl rounded-2xl overflow-hidden border border-outline-variant/10 shadow-lg cursor-pointer transition-all hover:scale-[1.02] active:scale-95">
            <img src="${space.photo_url || 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400'}" class="h-24 w-full object-cover"/>
            <div class="p-3">
                <div class="flex justify-between items-center mb-1">
                    <span class="text-[8px] font-bold uppercase tracking-widest text-primary opacity-60">${space.type}</span>
                    <span class="text-[10px] font-bold">⭐ ${space.rating}</span>
                </div>
                <h4 class="font-headline font-bold text-sm text-primary truncate">${space.name}</h4>
            </div>
        </div>
    `).join('');
}

function focusSpace(id) {
    const space = allSpaces.find(s => s.id === id);
    if (!space) return;
    map.flyTo([space.lat, space.lng], 15, { duration: 1.2 });
    showPeekCard(space);
}

function showPeekCard(space) {
    const card = document.getElementById('peek-card');
    const img = document.getElementById('peek-img');
    const name = document.getElementById('peek-name');
    const type = document.getElementById('peek-type');
    const desc = document.getElementById('peek-desc');
    const rating = document.getElementById('peek-rating');
    const viewBtn = document.getElementById('peek-view-details');

    img.src = space.photo_url || 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?q=80&w=1000&auto=format&fit=crop';
    name.textContent = space.name;
    type.textContent = space.type;
    desc.textContent = space.description;
    rating.textContent = space.rating;

    viewBtn.onclick = () => openModal(space.id);

    card.classList.remove('hidden');
    document.getElementById('featured-section').style.transform = 'translateY(150%)';
    
    setTimeout(() => {
        card.classList.remove('opacity-0', 'translate-y-4');
    }, 10);
    activeMarkerId = space.id;
}

function hidePeekCard() {
    const card = document.getElementById('peek-card');
    card.classList.add('opacity-0', 'translate-y-4');
    
    document.getElementById('featured-section').style.transform = 'translateY(0)';

    setTimeout(() => {
        card.classList.add('hidden');
    }, 300);
    activeMarkerId = null;
}

function renderListView(spaces) {
    const list = document.getElementById('spaces-list');
    if (spaces.length === 0) {
        list.innerHTML = `<div class="p-8 text-center text-outline font-medium bg-surface-container-low rounded-2xl">No sanctuaries found in this area.</div>`;
        return;
    }

    list.innerHTML = spaces.map(space => `
        <article onclick="openModal(${space.id})" class="flex flex-col md:flex-row bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(25,28,26,0.06)] group cursor-pointer transition-transform duration-300 hover:-translate-y-1">
            <div class="w-full md:w-1/3 h-48 md:h-auto relative overflow-hidden">
                <img src="${space.photo_url || 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=400'}" class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="${space.name}"/>
                <div class="absolute top-4 left-4 bg-surface/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold font-label text-primary tracking-tighter uppercase">
                    ${space.lat > 20 ? 'Northern' : 'Southern'} Sanctuary
                </div>
            </div>
            <div class="p-6 md:w-2/3 flex flex-col justify-between">
                <div>
                    <div class="flex justify-between items-start">
                        <h3 class="text-xl font-headline font-bold text-primary tracking-tight">${space.name}</h3>
                        <span class="text-xs font-label font-bold text-on-surface-variant bg-surface-container px-2 py-1 rounded">⭐ ${space.rating}</span>
                    </div>
                    <p class="text-on-surface-variant text-sm mt-1 leading-relaxed line-clamp-2">${space.description}</p>
                </div>
                <div class="flex items-center justify-between mt-6">
                    <div class="flex gap-3">
                        ${(space.facilities || []).slice(0,3).map(f => `<span class="material-symbols-outlined text-on-secondary-fixed-variant bg-secondary-fixed p-1.5 rounded-full text-lg">${FAC_ICONS[f] || 'check'}</span>`).join('')}
                    </div>
                    <span class="material-symbols-outlined text-primary-container">arrow_forward</span>
                </div>
            </div>
        </article>
    `).join('');
}

function applyFilters() {
    const query = document.getElementById("search-input").value.toLowerCase().trim();
    
    const activeType = document.querySelector('.type-filter-btn.active-nav')?.dataset.type;
    
    const activeFacs = [...document.querySelectorAll('.fac-filter-btn.active-nav')].map(b => b.dataset.fac);

    filteredSpaces = allSpaces.filter(s => {
        const matchName = !query || s.name.toLowerCase().includes(query);
        const matchType = !activeType || s.type.includes(activeType);
        const matchFac = activeFacs.length === 0 || activeFacs.every(f => (s.facilities || []).includes(f));
        return matchName && matchType && matchFac;
    });

    renderMarkers(filteredSpaces);
    if (currentView === 'list') renderListView(filteredSpaces);
}

let currentDetailId = null;

function openModal(id) {
    const space = allSpaces.find(s => s.id === id);
    if (!space) return;
    currentDetailId = id;

    document.getElementById('modal-img').src = space.photo_url || 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=800';
    document.getElementById('modal-name').textContent = space.name;
    document.getElementById('modal-type').textContent = space.type;
    document.getElementById('modal-desc').textContent = space.description;
    document.getElementById('modal-rating').textContent = space.rating;
    document.getElementById('modal-area').textContent = space.area_acres ? `${space.area_acres} Acres` : 'N/A';
    document.getElementById('modal-date').textContent = space.date_added || 'Unknown';

    const facContainer = document.getElementById('modal-facilities');
    facContainer.innerHTML = (space.facilities || []).map(f => `
        <div class="flex items-center gap-2 bg-secondary-fixed px-3 py-1.5 rounded-full text-xs font-bold text-on-secondary-fixed-variant">
            <span class="material-symbols-outlined text-sm">${FAC_ICONS[f] || 'check'}</span> ${f}
        </div>
    `).join('');

    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('pointer-events-none', 'opacity-0');
    document.getElementById('modal').classList.remove('translate-y-8');
    
    document.getElementById('modal-share').onclick = () => {
        const text = `Check out this green sanctuary: ${space.name} on Arbor & Earth! 🌿`;
        if (navigator.share) {
            navigator.share({ title: space.name, text: text, url: window.location.href });
        } else {
            navigator.clipboard.writeText(text);
            showToast("📋 Link copied to clipboard!", "success");
        }
    };
}

function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.add('opacity-0', 'pointer-events-none');
    document.getElementById('modal').classList.add('translate-y-8');
    currentDetailId = null;
}

function resetForm() {
    const form = document.getElementById('add-form');
    if (form) form.reset();
    document.querySelectorAll('.fac-toggle').forEach(btn => btn.classList.remove('checked'));
}

function useMyLocation() {
    if (!navigator.geolocation) return showToast("Geolocation not supported", "error");
    navigator.geolocation.getCurrentPosition(
        pos => {
            document.getElementById('f-lat').value = pos.coords.latitude.toFixed(6);
            document.getElementById('f-lng').value = pos.coords.longitude.toFixed(6);
            showToast("📍 Coordinates captured!", "success");
        },
        err => showToast("Could not get location", "error")
    );
}

function cycleEcoTips() {
    const tipText = document.getElementById('eco-tip-text');
    const randomTip = ECO_TIPS[Math.floor(Math.random() * ECO_TIPS.length)];
    tipText.style.opacity = '0';
    setTimeout(() => {
        tipText.textContent = randomTip;
        tipText.style.opacity = '1';
    }, 500);
}

function updateImpactStats() {
    const totalAcres = allSpaces.reduce((sum, s) => sum + (parseFloat(s.area_acres) || 0), 0);
    const carbonOffset = Math.round(totalAcres * 45); 
    
    document.getElementById('stat-spaces').textContent = allSpaces.length;
    document.getElementById('stat-photos').textContent = allSpaces.length * 3; 
    document.getElementById('impact-carbon').textContent = carbonOffset.toLocaleString();
    
    let badge = "Seed Sower";
    if (carbonOffset > 500) badge = "Leaf Listener";
    if (carbonOffset > 2000) badge = "Forest Guardian";
    if (carbonOffset > 10000) badge = "Earth Architect";
    
    document.getElementById('impact-badge').textContent = badge;
}

function handleFormSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('f-name').value.trim();
    const type = document.getElementById('f-type').value;
    const lat = parseFloat(document.getElementById('f-lat').value);
    const lng = parseFloat(document.getElementById('f-lng').value);

    if (!name || !type || isNaN(lat) || isNaN(lng)) {
        return showToast("Please fill all required fields", "error");
    }

    const facilities = [...document.querySelectorAll('.fac-toggle.checked')].map(b => b.dataset.fac);

    const newSpace = {
        id: Date.now(),
        name,
        type,
        lat,
        lng,
        area_acres: parseFloat(document.getElementById('f-area')?.value) || 0,
        facilities,
        description: document.getElementById('f-desc').value.trim(),
        photo_url: document.getElementById('f-photo').value.trim(),
        rating: 4.5, 
        date_added: new Date().toISOString().split('T')[0]
    };

    allSpaces.unshift(newSpace);
    saveSpaces(allSpaces);
    applyFilters();
    showToast(`🌿 "${name}" added!`, "success");
    switchView('map');
    map.flyTo([lat, lng], 14, { duration: 1.5 });
}

function deleteCurrentSpace() {
    if (!currentDetailId) return;
    if (!confirm("Remove this sanctuary?")) return;
    allSpaces = allSpaces.filter(s => s.id !== currentDetailId);
    saveSpaces(allSpaces);
    applyFilters();
    closeModal();
    showToast("Sanctuary removed", "info");
}

function exportCurrentSpace() {
    if (!currentDetailId) return;
    const space = allSpaces.find(s => s.id === currentDetailId);
    if (!space) return;
    const blob = new Blob([JSON.stringify(space, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${space.name.replace(/\s+/g, '_')}.json`;
    a.click();
}

function exportAll() {
  const blob = new Blob([JSON.stringify(allSpaces, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "arbor_earth_data.json";
  a.click();
  showToast("📥 All data exported!", "success");
}

function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = "toastOut 0.3s ease forwards";
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

document.addEventListener("DOMContentLoaded", () => {
    initData();
    initMap();
    applyFilters();

    document.getElementById('search-input').addEventListener('input', applyFilters);
    document.getElementById('add-form').addEventListener('submit', handleFormSubmit);

    document.querySelectorAll('.fac-filter-btn, .type-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.classList.toggle('active-nav');
            applyFilters();
        });
    });

    document.querySelectorAll('.fac-toggle').forEach(btn => {
        btn.addEventListener('click', () => btn.classList.toggle('checked'));
    });

    document.getElementById('modal-overlay').addEventListener('click', (e) => {
        if(e.target.id === 'modal-overlay') closeModal();
    });

    switchView('map');
});
