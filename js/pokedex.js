/* ============================================================
   POKEDEX.JS — Full Pokédex with PokéAPI
   ============================================================ */

const SPRITE         = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
const SPRITE_SHINY   = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;
const SPRITE_SM      = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const SPRITE_SM_SHINY= id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`;
const API      = 'https://pokeapi.co/api/v2';
const PAGE_SZ  = 60;

const TYPE_COLORS = {
  normal:'#9399a1', fire:'#ff9c54', water:'#4d90d5', electric:'#f3d23b',
  grass:'#5fbe62',  ice:'#74cec0',  fighting:'#ce4069', poison:'#ab6ac8',
  ground:'#d97746', flying:'#89aae8', psychic:'#f97176', bug:'#90c12c',
  rock:'#c7b78b',   ghost:'#5269ac', dragon:'#0a6dc4', dark:'#5a5366',
  steel:'#5a8ea2',  fairy:'#ec8fe6'
};

const STAT_COLORS = {
  hp:'#ff6b6b', attack:'#ffa64d', defense:'#f0c040',
  'special-attack':'#58a6ff', 'special-defense':'#3fb950', speed:'#da70d6'
};

const GEN_RANGES = {
  '1':[1,151],'2':[152,251],'3':[252,386],'4':[387,493],
  '5':[494,649],'6':[650,721],'7':[722,809],'8':[810,905],'9':[906,1025]
};

/* ── State ── */
let allPokemon   = [];   // [{id, name}]
let caughtSet    = new Set(JSON.parse(localStorage.getItem('caughtPokemon') || '[]'));
let typeCache    = {};   // type -> Set of ids
let detailCache  = {};   // id -> detail object
let filteredList = [];   // current filtered array
let pageOffset   = 0;
let showFilter   = 'all';// all | caught | missing
let shinyMode    = false;

/* ── DOM ── */
const grid           = document.getElementById('pokemon-grid');
const searchInput    = document.getElementById('search-input');
const typeFilter     = document.getElementById('type-filter');
const typeFilter2    = document.getElementById('type-filter-2');
const genFilter      = document.getElementById('gen-filter');
const sortFilter     = document.getElementById('sort-filter');
const caughtCountEl  = document.getElementById('caught-count');
const filteredCountEl= document.getElementById('filtered-count');
const totalCountEl   = document.getElementById('total-count');
const loadMoreWrap   = document.getElementById('load-more-wrap');
const loadMoreBtn    = document.getElementById('load-more-btn');
const modalOverlay   = document.getElementById('modal-overlay');
const modalName      = document.getElementById('m-name');
const modalBody      = document.getElementById('modal-body');
const modalClose     = document.getElementById('modal-close');
const shinyToggleBtn = document.getElementById('shiny-toggle');

/* ── Init ── */
async function init() {
  renderSkeletons(PAGE_SZ);
  try {
    const res  = await fetch(`${API}/pokemon?limit=1025&offset=0`);
    const data = await res.json();
    allPokemon = data.results.map((p, i) => {
      const parts = p.url.split('/').filter(Boolean);
      const id    = parseInt(parts[parts.length - 1]);
      return { id, name: p.name };
    }).filter(p => p.id <= 1025);
    totalCountEl.textContent = allPokemon.length;
    applyFilters();
  } catch(e) {
    grid.innerHTML = '<div class="no-results">⚠️ Impossibile caricare il Pokédex. Controlla la connessione.</div>';
  }
}

/* ── Filtering & sorting ── */
function applyFilters() {
  const q     = searchInput.value.trim().toLowerCase();
  const type  = typeFilter.value;
  const type2 = typeFilter2.value;
  const gen   = genFilter.value;
  const sort  = sortFilter.value;

  let list = allPokemon.slice();

  // generation filter
  if (gen) {
    const [lo, hi] = GEN_RANGES[gen];
    list = list.filter(p => p.id >= lo && p.id <= hi);
  }

  // search filter
  if (q) {
    list = list.filter(p =>
      p.name.includes(q) ||
      String(p.id).includes(q) ||
      String(p.id).padStart(4,'0').includes(q)
    );
  }

  // type filter (uses cached data)
  if (type) {
    if (typeCache[type]) {
      list = list.filter(p => typeCache[type].has(p.id));
    } else {
      fetchTypeAndFilter(type);
      return;
    }
  }

  // second type filter (dual-type search)
  if (type2) {
    if (typeCache[type2]) {
      list = list.filter(p => typeCache[type2].has(p.id));
    } else {
      fetchTypeAndFilter(type2);
      return;
    }
  }

  // caught filter
  if (showFilter === 'caught')  list = list.filter(p => caughtSet.has(p.id));
  if (showFilter === 'missing') list = list.filter(p => !caughtSet.has(p.id));

  // sort
  if      (sort === 'name')      list.sort((a,b) => a.name.localeCompare(b.name));
  else if (sort === 'name-desc') list.sort((a,b) => b.name.localeCompare(a.name));
  else if (sort === 'num-desc')  list.sort((a,b) => b.id - a.id);
  else                           list.sort((a,b) => a.id - b.id);

  filteredList  = list;
  pageOffset    = 0;
  filteredCountEl.textContent = list.length;
  renderPage(true);
}

async function fetchTypeAndFilter(type) {
  try {
    const res  = await fetch(`${API}/type/${type}`);
    const data = await res.json();
    typeCache[type] = new Set(
      data.pokemon
        .map(e => { const p = e.pokemon.url.split('/').filter(Boolean); return parseInt(p[p.length-1]); })
        .filter(id => id <= 1025)
    );
    applyFilters();
  } catch(e) { console.warn('Type fetch error', e); }
}

/* ── Render ── */
function renderPage(reset = false) {
  if (reset) grid.innerHTML = '';

  if (filteredList.length === 0) {
    grid.innerHTML = '<div class="no-results">Nessun Pokémon trovato 😅</div>';
    loadMoreWrap.style.display = 'none';
    return;
  }

  const chunk = filteredList.slice(pageOffset, pageOffset + PAGE_SZ);
  chunk.forEach(p => grid.appendChild(buildCard(p)));
  pageOffset += PAGE_SZ;

  // lazy-load types for newly added cards
  observeNewCards();

  loadMoreWrap.style.display = (pageOffset < filteredList.length) ? 'block' : 'none';
}

function buildCard(p) {
  const caught = caughtSet.has(p.id);
  const div    = document.createElement('div');
  div.className = `poke-card${caught ? ' caught' : ''}${shinyMode ? ' shiny' : ''}`;
  div.dataset.id = p.id;
  div.innerHTML  = `
    <div class="poke-num">#${String(p.id).padStart(4,'0')}</div>
    <div class="poke-img-wrap">
      <img src="${shinyMode ? SPRITE_SHINY(p.id) : SPRITE(p.id)}" alt="${p.name}" loading="lazy"
           onerror="this.src='${shinyMode ? SPRITE_SM_SHINY(p.id) : SPRITE_SM(p.id)}'">
    </div>
    <div class="poke-name">${p.name}</div>
    <div class="poke-types" id="types-${p.id}">
      ${detailCache[p.id] ? typeBadges(detailCache[p.id].types) : ''}
    </div>
    <button class="catch-btn${caught ? ' caught' : ''}" data-id="${p.id}" title="${caught ? 'Rimuovi' : 'Cattura'}">
      ${caught ? '✓' : '○'}
    </button>`;

  div.querySelector('.catch-btn').addEventListener('click', e => {
    e.stopPropagation();
    toggleCaught(p.id);
  });
  div.addEventListener('click', () => openModal(p.id, p.name));
  return div;
}

/* ── Type lazy loading via IntersectionObserver ── */
let typeObserver;
function observeNewCards() {
  if (!typeObserver) {
    typeObserver = new IntersectionObserver(async entries => {
      const toFetch = entries
        .filter(e => e.isIntersecting)
        .map(e => parseInt(e.target.dataset.id))
        .filter(id => !detailCache[id]);

      if (!toFetch.length) return;
      toFetch.forEach(id => typeObserver.unobserve(document.querySelector(`.poke-card[data-id="${id}"]`)));

      await Promise.allSettled(toFetch.map(id => fetchDetail(id)));
      toFetch.forEach(id => {
        const el = document.getElementById(`types-${id}`);
        if (el && detailCache[id]) el.innerHTML = typeBadges(detailCache[id].types);
      });
    }, { rootMargin: '120px' });
  }
  document.querySelectorAll('.poke-card').forEach(card => {
    if (!detailCache[parseInt(card.dataset.id)]) typeObserver.observe(card);
  });
}

async function fetchDetail(id) {
  if (detailCache[id]) return detailCache[id];
  try {
    const res  = await fetch(`${API}/pokemon/${id}`);
    const data = await res.json();
    detailCache[id] = {
      id,
      name:        data.name,
      types:       data.types.map(t => t.type.name),
      height:      data.height,
      weight:      data.weight,
      baseExp:     data.base_experience,
      abilities:   data.abilities.map(a => ({ name: a.ability.name, hidden: a.is_hidden })),
      stats:       data.stats.map(s => ({ name: s.stat.name, value: s.base_stat })),
      speciesUrl:  data.species.url,
      forms:       data.forms.map(f => ({ name: f.name, url: f.url })),
      varieties:   [],   // filled from species
      evoChain:    null  // filled from species
    };
    return detailCache[id];
  } catch(e) { return null; }
}

function typeBadges(types) {
  return types.map(t => `<span class="type-badge" style="background:${TYPE_COLORS[t]||'#888'}">${t}</span>`).join('');
}

/* ── Caught toggle ── */
function toggleCaught(id) {
  if (caughtSet.has(id)) caughtSet.delete(id);
  else                   caughtSet.add(id);

  localStorage.setItem('caughtPokemon', JSON.stringify([...caughtSet]));
  caughtCountEl.textContent = caughtSet.size;
  updateCardCaught(id);

  // re-filter if in caught/missing mode
  if (showFilter !== 'all') applyFilters();
}

function updateCardCaught(id) {
  const card = document.querySelector(`.poke-card[data-id="${id}"]`);
  if (!card) return;
  const btn = card.querySelector('.catch-btn');
  const c   = caughtSet.has(id);
  card.classList.toggle('caught', c);
  btn.classList.toggle('caught', c);
  btn.textContent = c ? '✓' : '○';
  btn.title       = c ? 'Rimuovi' : 'Cattura';
}

/* ── Evolution chain helpers ── */
function idFromUrl(url) {
  const parts = url.split('/').filter(Boolean);
  return parseInt(parts[parts.length - 1]);
}

function flattenEvoChain(node, chain = []) {
  const id = idFromUrl(node.species.url);
  chain.push({ id, name: node.species.name, trigger: null });
  node.evolves_to.forEach(next => {
    const childId = idFromUrl(next.species.url);
    const det = next.evolution_details[0] || {};
    let trigger = det.trigger?.name || '';
    if (det.min_level)    trigger = `Lv.${det.min_level}`;
    if (det.item)         trigger = det.item.name.replace(/-/g,' ');
    if (det.held_item)    trigger = det.held_item.name.replace(/-/g,' ');
    if (det.known_move)   trigger = det.known_move.name.replace(/-/g,' ');
    if (det.time_of_day)  trigger += ` (${det.time_of_day})`;
    flattenEvoChain(next, chain);
    chain.find(e => e.id === childId && !e.trigger).trigger = trigger || '→';
  });
  return chain;
}

async function fetchSpeciesExtras(d) {
  if (d.evoChain !== null) return; // already fetched
  try {
    const specRes  = await fetch(d.speciesUrl);
    const specData = await specRes.json();
    d.varieties    = specData.varieties.map(v => ({ name: v.pokemon.name, url: v.pokemon.url, isDefault: v.is_default }));

    const chainRes  = await fetch(specData.evolution_chain.url);
    const chainData = await chainRes.json();
    d.evoChain = flattenEvoChain(chainData.chain);
  } catch(e) { d.evoChain = []; }
}

/* ── Modal ── */
async function openModal(id, name) {
  modalName.textContent = `${name} #${String(id).padStart(4,'0')}`;
  modalBody.innerHTML   = '<div class="spinner"></div>';
  modalOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  const d = await fetchDetail(id);
  if (!d) {
    modalBody.innerHTML = '<p style="text-align:center;color:var(--text2)">Errore nel caricamento.</p>';
    return;
  }

  // render base shell with tabs immediately
  const caught  = caughtSet.has(id);
  const maxStat = 255;

  modalBody.innerHTML = `
    <div style="text-align:center;position:relative;margin-bottom:.5rem">
      <img class="modal-art" id="modal-art-img" src="${SPRITE(id)}" alt="${name}" onerror="this.src='${SPRITE_SM(id)}'">
      <button id="modal-shiny-btn" class="shiny-btn" style="margin:.5rem auto 0;display:block;font-size:.78rem">✨ Shiny</button>
    </div>
    <div class="modal-types">${typeBadges(d.types)}</div>
    <div class="modal-info-grid">
      <div class="info-item"><div class="val">${(d.height/10).toFixed(1)} m</div><div class="key">Altezza</div></div>
      <div class="info-item"><div class="val">${(d.weight/10).toFixed(1)} kg</div><div class="key">Peso</div></div>
      <div class="info-item"><div class="val">${d.baseExp ?? '—'}</div><div class="key">Exp Base</div></div>
    </div>

    <!-- Modal tabs -->
    <div class="modal-tabs">
      <button class="modal-tab active" data-mtab="stats">⚔️ Stats</button>
      <button class="modal-tab" data-mtab="evo">🔄 Evoluzioni</button>
      <button class="modal-tab" data-mtab="forms">✨ Forme &amp; Mega</button>
    </div>

    <!-- Stats panel -->
    <div class="modal-tab-panel active" id="mpanel-stats">
      <ul class="stat-list">
        ${d.stats.map(s => `
          <li class="stat-item">
            <div class="stat-row">
              <span class="stat-name">${s.name.replace('special-','sp.')}</span>
              <span class="stat-val">${s.value}</span>
              <div class="stat-bar">
                <div class="stat-fill" style="width:0%;background:${STAT_COLORS[s.name]||'var(--accent)'};"
                     data-w="${Math.round(s.value/maxStat*100)}"></div>
              </div>
            </div>
          </li>`).join('')}
      </ul>
      <p class="modal-section-title" style="margin-top:.75rem">🌿 Abilità</p>
      <div class="abilities-list">
        ${d.abilities.map(a => `<span class="ability-tag${a.hidden?' hidden-ability':''}">${a.name}${a.hidden?' <span style="font-size:.65rem;opacity:.7">(nascosta)</span>':''}</span>`).join('')}
      </div>
    </div>

    <!-- Evolutions panel -->
    <div class="modal-tab-panel" id="mpanel-evo">
      <div class="evo-loading"><div class="spinner" style="margin:1.5rem auto"></div></div>
    </div>

    <!-- Forms & Mega panel -->
    <div class="modal-tab-panel" id="mpanel-forms">
      <div class="evo-loading"><div class="spinner" style="margin:1.5rem auto"></div></div>
    </div>

    <div class="modal-caught-row">
      <input type="checkbox" class="catch-checkbox" id="modal-catch-cb" ${caught ? 'checked' : ''}>
      <label for="modal-catch-cb">Segnato come catturato</label>
    </div>`;

  // animate stat bars
  requestAnimationFrame(() => requestAnimationFrame(() => {
    modalBody.querySelectorAll('.stat-fill').forEach(el => el.style.width = el.dataset.w + '%');
  }));

  // caught checkbox
  document.getElementById('modal-catch-cb').addEventListener('change', e => {
    if (e.target.checked) caughtSet.add(id);
    else                  caughtSet.delete(id);
    localStorage.setItem('caughtPokemon', JSON.stringify([...caughtSet]));
    caughtCountEl.textContent = caughtSet.size;
    updateCardCaught(id);
  });

  // modal tab switching
  modalBody.querySelectorAll('.modal-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      modalBody.querySelectorAll('.modal-tab').forEach(b => b.classList.remove('active'));
      modalBody.querySelectorAll('.modal-tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('mpanel-' + btn.dataset.mtab).classList.add('active');
    });
  });

  // modal shiny toggle
  const modalShinyBtn = document.getElementById('modal-shiny-btn');
  const modalArtImg   = document.getElementById('modal-art-img');
  let modalShiny = false;
  modalShinyBtn.addEventListener('click', () => {
    modalShiny = !modalShiny;
    modalShinyBtn.classList.toggle('active', modalShiny);
    modalShinyBtn.textContent = modalShiny ? '✨ Shiny' : '✨ Normal';
    modalArtImg.src = modalShiny ? SPRITE_SHINY(id) : SPRITE(id);
    modalArtImg.onerror = () => { modalArtImg.src = modalShiny ? SPRITE_SM_SHINY(id) : SPRITE_SM(id); };
  });

  // fetch species data in background and populate evo + forms tabs
  fetchSpeciesExtras(d).then(() => {
    renderEvoPanel(d, document.getElementById('mpanel-evo'));
    renderFormsPanel(d, document.getElementById('mpanel-forms'));
  });
}

function renderEvoPanel(d, panel) {
  if (!d.evoChain || d.evoChain.length === 0) {
    panel.innerHTML = '<p style="text-align:center;color:var(--text2);padding:1rem">Nessuna evoluzione.</p>';
    return;
  }
  panel.innerHTML = `<div class="evo-chain">${d.evoChain.map((e, i) => {
    const isActive = e.id === d.id;
    return `
      ${i > 0 ? `<div class="evo-arrow"><span>${d.evoChain[i].trigger || '→'}</span></div>` : ''}
      <div class="evo-mon${isActive ? ' evo-active' : ''}" data-evo-id="${e.id}">
        <img src="${SPRITE_SM(e.id)}" alt="${e.name}" loading="lazy">
        <span>#${String(e.id).padStart(3,'0')}</span>
        <span>${e.name}</span>
      </div>`;
  }).join('')}</div>`;

  panel.querySelectorAll('.evo-mon').forEach(el => {
    el.addEventListener('click', () => {
      const evoId   = parseInt(el.dataset.evoId);
      const evoName = el.querySelectorAll('span')[1].textContent;
      closeModal();
      setTimeout(() => openModal(evoId, evoName), 220);
    });
  });
}

async function renderFormsPanel(d, panel) {
  const allForms = d.varieties.filter(v => !v.isDefault);
  if (allForms.length === 0) {
    panel.innerHTML = '<p style="text-align:center;color:var(--text2);padding:1rem">Nessuna forma alternativa.</p>';
    return;
  }

  // fetch IDs for varieties
  const items = await Promise.allSettled(allForms.map(async v => {
    const parts = v.url.split('/').filter(Boolean);
    const fid   = parseInt(parts[parts.length-1]);
    return { id: fid, name: v.name };
  }));

  const forms = items.filter(r => r.status === 'fulfilled').map(r => r.value);

  panel.innerHTML = `
    <div class="forms-grid">
      ${forms.map(f => {
        const isMega  = f.name.includes('mega');
        const isGmax  = f.name.includes('gmax');
        const label   = f.name.replace(/-/g,' ');
        return `
          <div class="form-card${isMega ? ' mega' : ''}${isGmax ? ' gmax' : ''}" data-form-id="${f.id}" data-form-name="${f.name}">
            <img src="${SPRITE(f.id)}" alt="${f.name}" loading="lazy" onerror="this.src='${SPRITE_SM(f.id)}'">
            <span>${label}</span>
            ${isMega ? '<span class="form-badge mega-badge">MEGA</span>' : ''}
            ${isGmax ? '<span class="form-badge gmax-badge">G-MAX</span>' : ''}
          </div>`;
      }).join('')}
    </div>`;

  panel.querySelectorAll('.form-card').forEach(el => {
    el.addEventListener('click', () => {
      const fid   = parseInt(el.dataset.formId);
      const fname = el.dataset.formName;
      closeModal();
      setTimeout(() => openModal(fid, fname), 220);
    });
  });
}

function closeModal() {
  modalOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

/* ── Skeletons ── */
function renderSkeletons(n) {
  grid.innerHTML = Array.from({length:n}, () => `
    <div class="poke-skeleton">
      <div class="skel skel-img"></div>
      <div class="skel skel-text"></div>
      <div class="skel skel-sm"></div>
    </div>`).join('');
}

/* ── Event listeners ── */
let searchTimer;
searchInput.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(applyFilters, 280); });
typeFilter.addEventListener('change',  applyFilters);
typeFilter2.addEventListener('change', applyFilters);
genFilter.addEventListener('change',   applyFilters);
sortFilter.addEventListener('change',  applyFilters);

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    showFilter = btn.dataset.show;
    applyFilters();
  });
});

loadMoreBtn.addEventListener('click', () => renderPage(false));
modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ── Shiny toggle ── */
shinyToggleBtn.addEventListener('click', () => {
  shinyMode = !shinyMode;
  shinyToggleBtn.classList.toggle('active', shinyMode);
  shinyToggleBtn.textContent = shinyMode ? '✨ Shiny ON' : '✨ Shiny';
  // update all visible card images instantly
  document.querySelectorAll('.poke-card').forEach(card => {
    const id  = parseInt(card.dataset.id);
    const img = card.querySelector('.poke-img-wrap img');
    if (img) {
      img.src = shinyMode ? SPRITE_SHINY(id) : SPRITE(id);
      img.onerror = () => { img.src = shinyMode ? SPRITE_SM_SHINY(id) : SPRITE_SM(id); };
    }
    card.classList.toggle('shiny', shinyMode);
  });
});

/* ── Start ── */
caughtCountEl.textContent = caughtSet.size;
init();
