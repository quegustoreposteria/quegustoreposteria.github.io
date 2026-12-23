import { createApiClient } from './services/api.js';
import { createCartStore } from './state/cart-store.js';
import { buildBakingSlots, normalizeAvailability, shiftMonth } from './utils/delivery-schedule.js';
import { esc, hoy, safeImageUrl } from './utils/format.js';
import { deliveryCalendarView } from './ui/delivery-calendar.js';
import {
  catalogErrorView,
  catalogView,
  checkoutView,
  emptyCartView,
  landingView,
  loadingView,
  notFoundView,
  svg,
  thanksView
} from './ui/views.js';

const LANDING_PHOTOS = [
  { url: 'https://drive.google.com/thumbnail?id=1sXB18_u1lufD5UxSKLK1ptigVskaNm22&sz=w1200', name: 'Pausa con café' },
  { url: 'https://drive.google.com/thumbnail?id=1ccTc71vofgQ01PihtOEtXz5iTTgDUN-C&sz=w1200', name: 'Pausa de desayuno' },
  { url: 'https://drive.google.com/thumbnail?id=1e_S8vmDm0nsNVD1ytUiUpYEjlmM8tvsE&sz=w1200', name: 'Pausa en la montaña' },
  { url: 'https://drive.google.com/thumbnail?id=1jiVQZOwNsHpYjb1KWue46PMIKxYg_W8O&sz=w1200', name: 'Pausa de paseo' }
];

const $app = document.getElementById('app');
const api = createApiClient();
const cartStore = createCartStore();

let products = [];
let catalogLoaded = false;
let catalogLoadPromise = null;
let renderToken = 0;
let landingPhoto = null;
const unavailableLandingPhotos = new Set();
let filter = 'todo';
let lastOrder = null;
const AVAILABILITY_ERROR_CODES = new Set([
  'DATE_FULL',
  'CUTOFF_PASSED',
  'DATE_OUT_OF_RANGE',
  'DATE_NOT_ALLOWED'
]);
const CATALOG_CACHE_KEY = 'qg-catalog-cache-v1';
const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
let availabilityState = { status: 'idle', data: null, error: '' };
let availabilityLoadPromise = null;
let backgroundBootstrapPromise = null;
let calendarViewMonth = null;
let formDraft = {
  name: '',
  contact: '',
  delivery_date: '',
  baking_slot: '',
  franja: 'Mañana',
  metodoEntrega: 'Domicilio',
  direccion: '',
  notes: ''
};

function bindProductImageFallbacks() {
  $app.querySelectorAll('.qg-card__media img').forEach((image) => {
    image.addEventListener('error', () => {
      const media = image.parentElement;
      const tags = media.querySelector('.qg-card__tags');
      const disc = document.createElement('div');
      const label = document.createElement('span');
      disc.className = 'qg-card__disc';
      disc.setAttribute('aria-hidden', 'true');
      label.className = 'qg-card__ph caption';
      label.textContent = 'Hecho a mano, a su tiempo';
      media.insertBefore(disc, image);
      media.insertBefore(label, tags);
      image.remove();
    }, { once: true });
  });
}

function chooseLandingPhoto() {
  if (landingPhoto) return landingPhoto;

  const configuredPhotos = LANDING_PHOTOS.map((photo) => ({
    url: safeImageUrl(photo.url),
    name: photo.name
  })).filter((photo) => photo.url);
  const catalogPhotos = products
    .filter((product) => safeImageUrl(product.imagen))
    .map((product) => ({ url: safeImageUrl(product.imagen), name: product.nombre }));
  const uniquePhotos = [...new Map([...configuredPhotos, ...catalogPhotos].map((photo) => [photo.url, photo])).values()]
    .filter((photo) => !unavailableLandingPhotos.has(photo.url))
    .slice(0, 4);
  if (!uniquePhotos.length) return null;

  let previousUrl = '';
  try {
    previousUrl = sessionStorage.getItem('qg-landing-photo') || '';
  } catch (error) {
    console.warn('No se pudo recuperar la última foto de portada:', error);
  }
  const choices = uniquePhotos.filter((photo) => photo.url !== previousUrl);
  const pool = choices.length ? choices : uniquePhotos;
  landingPhoto = pool[Math.floor(Math.random() * pool.length)];
  try {
    sessionStorage.setItem('qg-landing-photo', landingPhoto.url);
  } catch (error) {
    console.warn('No se pudo guardar la foto de portada:', error);
  }
  return landingPhoto;
}

function viewLanding() {
  $app.innerHTML = landingView({
    photo: chooseLandingPhoto(),
    count: cartStore.count()
  });
  bindLandingImageFallbacks();
}

function bindLandingImageFallbacks() {
  $app.querySelectorAll('.qg-launch__photo img').forEach((image) => {
    image.addEventListener('error', () => {
      unavailableLandingPhotos.add(image.currentSrc || image.src);
      landingPhoto = null;
      viewLanding();
    }, { once: true });
  });
}

function viewCatalog() {
  $app.innerHTML = catalogView({
    products,
    filter,
    cart: cartStore.snapshot(),
    count: cartStore.count(),
    total: cartStore.total(products)
  });

  bindProductImageFallbacks();
  const discoverMenu = document.getElementById('discover-menu');
  if (discoverMenu) {
    discoverMenu.addEventListener('click', () => {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      document.getElementById('menu').scrollIntoView({ behavior, block: 'start' });
    });
  }
  $app.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      filter = button.dataset.filter;
      render({ scroll: false });
    });
  });
  bindCart();
}

function bindCart() {
  $app.querySelectorAll('[data-add], [data-inc]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.add || button.dataset.inc;
      cartStore.setQty(id, cartStore.quantity(id) + 1);
      if (availabilityState.status === 'idle') {
        loadAvailability();
      }
      render({ scroll: false });
      focusQuantityButton(id, ['inc', 'add']);
    });
  });

  $app.querySelectorAll('[data-dec]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.dec;
      cartStore.setQty(id, cartStore.quantity(id) - 1);
      render({ scroll: false });
      focusQuantityButton(id, ['dec', 'add']);
    });
  });

  $app.querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      cartStore.setQty(button.dataset.remove, 0);
      render({ scroll: false });
    });
  });
}

function focusQuantityButton(id, attributes) {
  const button = [...$app.querySelectorAll('[data-inc], [data-dec], [data-add]')]
    .find((element) => attributes.some((attribute) => element.dataset[attribute] === id));
  if (button) button.focus();
}

function syncDeliveryFields() {
  const isHomeDelivery = document.getElementById('f-metodo').value === 'Domicilio';
  const addressGroup = document.getElementById('g-address');
  const addressInput = document.getElementById('f-address');
  const addressRequired = document.getElementById('address-required');
  addressGroup.hidden = !isHomeDelivery;
  addressInput.required = isHomeDelivery;
  addressRequired.hidden = !isHomeDelivery;
}

function isSelectedSlotValid(dateStr, slotValue) {
  if (availabilityState.status !== 'ready' || !dateStr || !slotValue) return false;
  const detail = availabilityState.data.detailsByDate?.get(dateStr);
  const slots = buildBakingSlots(detail);
  return slots.some((slot) => !slot.reserved && String(slot.index) === String(slotValue));
}

function bindCalendarEvents() {
  const host = document.getElementById('qg-calendar-host');
  if (!host) return;

  host.querySelectorAll('[data-cal-date]').forEach((button) => {
    button.addEventListener('click', () => {
      const dateStr = button.dataset.calDate;
      const dateChanged = formDraft.delivery_date !== dateStr;
      formDraft = {
        ...formDraft,
        delivery_date: dateStr,
        baking_slot: dateChanged ? '' : formDraft.baking_slot
      };
      const dateGroup = document.getElementById('g-date');
      if (dateGroup) dateGroup.dataset.invalid = 'false';
      refreshCalendarDom({ restoreFocusSelector: `[data-cal-date="${dateStr}"]` });
    });
  });

  host.querySelectorAll('[data-cal-slot]').forEach((button) => {
    button.addEventListener('click', () => {
      const slotValue = button.dataset.calSlot;
      formDraft = { ...formDraft, baking_slot: slotValue };
      const dateGroup = document.getElementById('g-date');
      if (dateGroup) dateGroup.dataset.invalid = 'false';
      refreshCalendarDom({ restoreFocusSelector: `[data-cal-slot="${slotValue}"]` });
    });
  });

  host.querySelectorAll('[data-cal-nav]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!calendarViewMonth || availabilityState.status !== 'ready') return;
      const nav = button.dataset.calNav;
      calendarViewMonth = shiftMonth(calendarViewMonth, nav === 'prev' ? -1 : 1);
      refreshCalendarDom({ restoreFocusSelector: `[data-cal-nav="${nav}"]` });
    });
  });

  const retryBtn = host.querySelector('[data-cal-retry]');
  if (retryBtn) {
    retryBtn.addEventListener('click', () => loadAvailability({ force: true }));
  }
}

function refreshCalendarDom({ restoreFocusSelector } = {}) {
  const host = document.getElementById('qg-calendar-host');
  if (!host) return;
  host.innerHTML = deliveryCalendarView({
    availability: availabilityState,
    selectedDate: formDraft.delivery_date,
    selectedSlot: formDraft.baking_slot,
    viewMonth: calendarViewMonth
  });
  bindCalendarEvents();
  if (restoreFocusSelector) {
    const target = host.querySelector(restoreFocusSelector);
    if (target && !target.disabled) {
      target.focus();
    } else {
      const fallback = host.querySelector('[data-cal-slot]:not([disabled]), [data-cal-date]:not([disabled]), .qg-cal__nav:not([disabled])');
      fallback?.focus();
    }
  }
}

async function loadAvailability({ force = false } = {}) {
  if (!force && availabilityState.status === 'ready') return;
  if (availabilityLoadPromise && !force) return availabilityLoadPromise;

  availabilityState = { status: 'loading', data: null, error: '' };
  refreshCalendarDom();

  const requestPromise = api.getAvailability()
    .then((payload) => {
      const normalized = normalizeAvailability(payload);
      availabilityState = { status: 'ready', data: normalized, error: '' };
      if (
        formDraft.delivery_date &&
        normalized.statusByDate.get(formDraft.delivery_date) !== 'available'
      ) {
        formDraft = { ...formDraft, delivery_date: '', baking_slot: '' };
      } else if (
        formDraft.delivery_date &&
        formDraft.baking_slot &&
        !isSelectedSlotValid(formDraft.delivery_date, formDraft.baking_slot)
      ) {
        formDraft = { ...formDraft, baking_slot: '' };
      }
      calendarViewMonth = normalized.initialMonth;
    })
    .catch((error) => {
      console.error('Error al consultar disponibilidad:', error);
      availabilityState = {
        status: 'error',
        data: null,
        error: error && error.message ? error.message : 'No pudimos consultar las fechas disponibles.'
      };
    })
    .finally(() => {
      if (availabilityLoadPromise === requestPromise) {
        availabilityLoadPromise = null;
      }
      refreshCalendarDom();
    });

  availabilityLoadPromise = requestPromise;
  return requestPromise;
}

function viewCart() {
  const items = cartStore.entries()
    .map(([id, quantity]) => ({
      product: products.find((item) => String(item.id) === String(id)),
      quantity: Number(quantity)
    }))
    .filter((item) => item.product);

  if (!items.length) {
    $app.innerHTML = emptyCartView();
    return;
  }

  const total = cartStore.total(products);
  $app.innerHTML = checkoutView({
    items,
    draft: { ...formDraft, minDate: hoy() },
    count: cartStore.count(),
    total,
    availability: availabilityState,
    viewMonth: calendarViewMonth
  });

  bindCart();
  bindCalendarEvents();
  if (availabilityState.status === 'idle' || availabilityState.status === 'error') {
    loadAvailability();
  }
  const form = document.getElementById('order-form');
  syncDeliveryFields();
  form.addEventListener('input', () => {
    formDraft = Object.fromEntries(new FormData(form));
  });
  document.getElementById('f-metodo').addEventListener('change', () => {
    formDraft = Object.fromEntries(new FormData(form));
    syncDeliveryFields();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitOrder(form, items, total);
  });
}

async function submitOrder(form, items, total) {
  formDraft = Object.fromEntries(new FormData(form));
  const isHomeDelivery = formDraft.metodoEntrega === 'Domicilio';
  const isDateAvailable = availabilityState.status === 'ready' &&
    Boolean(formDraft.delivery_date) &&
    availabilityState.data.statusByDate.get(formDraft.delivery_date) === 'available';
  const isSlotValid = isDateAvailable && isSelectedSlotValid(formDraft.delivery_date, formDraft.baking_slot);
  const invalid = {
    name: formDraft.name.trim().length < 2,
    contact: formDraft.contact.trim().length < 5,
    date: !isDateAvailable || !isSlotValid,
    address: isHomeDelivery && formDraft.direccion.trim().length < 5
  };

  for (const [field, isInvalid] of Object.entries(invalid)) {
    const group = document.getElementById(`g-${field}`);
    if (group) {
      group.dataset.invalid = String(isInvalid);
      const input = group.querySelector('input:not([type="hidden"])');
      if (input) input.setAttribute('aria-invalid', String(isInvalid));
    }
  }
  if (Object.values(invalid).some(Boolean)) {
    const firstInvalid = Object.keys(invalid).find((field) => invalid[field]);
    if (firstInvalid === 'date' && isDateAvailable) {
      document.querySelector('#g-date [data-cal-slot]:not([disabled])')?.focus();
      return;
    }
    const focusTarget = document.querySelector(
      `#g-${firstInvalid} input:not([type="hidden"]), #g-${firstInvalid} select, #g-${firstInvalid} textarea, #g-${firstInvalid} button:not([disabled])`
    );
    focusTarget?.focus();
    return;
  }

  const button = document.getElementById('send');
  const errorBox = document.getElementById('form-error');
  button.disabled = true;
  button.textContent = 'Enviando tu solicitud…';
  errorBox.hidden = true;

  const payload = {
    nombreCliente: formDraft.name.trim(),
    whatsapp: formDraft.contact.trim(),
    fechaEntrega: formDraft.delivery_date,
    franja: formDraft.franja,
    metodoEntrega: formDraft.metodoEntrega,
    direccion: isHomeDelivery ? formDraft.direccion.trim() : '',
    observaciones: formDraft.notes.trim(),
    total,
    carrito: items.map(({ product, quantity }) => {
      return {
        idProducto: String(product.id),
        nombre: product.nombre,
        descripcion: product.descripcion || '',
        cantidad: quantity,
        subtotal: quantity * Number(product.precio)
      };
    })
  };

  try {
    const response = await api.createOrder({ accion: 'crearPedido', datos: payload });
    if (response && (response.status === 'success' || response.ok === true)) {
      lastOrder = {
        name: formDraft.name.trim(),
        contact: formDraft.contact.trim(),
        date: formDraft.delivery_date,
        id: response.orderId || '',
        avisos: Array.isArray(response.avisos) ? response.avisos : []
      };
      cartStore.clear();
      availabilityState = { status: 'idle', data: null, error: '' };
      calendarViewMonth = null;
      formDraft = {
        name: '',
        contact: '',
        delivery_date: '',
        baking_slot: '',
        franja: 'Mañana',
        metodoEntrega: 'Domicilio',
        direccion: '',
        notes: ''
      };
      location.hash = '#/gracias';
      return;
    }

    button.disabled = false;
    button.textContent = 'Enviar solicitud de pedido';
    if (response && AVAILABILITY_ERROR_CODES.has(response.code)) {
      formDraft = { ...formDraft, delivery_date: '', baking_slot: '' };
      const dateGroup = document.getElementById('g-date');
      if (dateGroup) dateGroup.dataset.invalid = 'true';
      loadAvailability({ force: true });
    }
    showOrderError(errorBox, response && response.message
      ? response.message
      : 'No pudimos registrar tu solicitud. Intenta de nuevo.');
  } catch (error) {
    button.disabled = false;
    button.textContent = 'Enviar solicitud de pedido';
    console.error('Error al procesar el pedido:', error);
    showOrderError(errorBox, 'Hubo un error de conexión. Intenta de nuevo.');
  }
}

function showOrderError(container, message) {
  container.innerHTML = `${svg('alert')}${esc(message)}`;
  container.hidden = false;
}

function viewThanks() {
  if (!lastOrder) {
    location.hash = '#/';
    return;
  }
  $app.innerHTML = thanksView(lastOrder, cartStore.count());
}

function viewNotFound() {
  $app.innerHTML = notFoundView(cartStore.count());
  const retryButton = document.getElementById('retry-404');
  const feedback = document.getElementById('retry-feedback');
  if (retryButton) {
    retryButton.addEventListener('click', () => {
      retryButton.disabled = true;
      retryButton.textContent = 'Revisando conexión…';
      if (feedback) {
        feedback.textContent = 'Revisando si ya estamos de vuelta…';
      }
      const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 320;
      window.setTimeout(() => {
        if (!catalogLoaded) {
          location.hash = '#/';
        } else {
          window.location.reload();
        }
      }, delay);
    }, { once: true });
  }
}

function readCachedCatalog() {
  try {
    const raw = sessionStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.productos) &&
      typeof parsed.savedAt === 'number' &&
      Date.now() - parsed.savedAt < CATALOG_CACHE_TTL_MS
    ) {
      return parsed.productos;
    }
  } catch (error) {
    console.warn('No se pudo leer la caché local del catálogo:', error);
  }
  return null;
}

function writeCachedCatalog(catalog) {
  try {
    sessionStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      productos: catalog
    }));
  } catch (error) {
    console.warn('No se pudo guardar la caché local del catálogo:', error);
  }
}

function applyAvailabilityPayload(payload) {
  const normalized = normalizeAvailability(payload);
  availabilityState = { status: 'ready', data: normalized, error: '' };
  if (
    formDraft.delivery_date &&
    normalized.statusByDate.get(formDraft.delivery_date) !== 'available'
  ) {
    formDraft = { ...formDraft, delivery_date: '', baking_slot: '' };
  } else if (
    formDraft.delivery_date &&
    formDraft.baking_slot &&
    !isSelectedSlotValid(formDraft.delivery_date, formDraft.baking_slot)
  ) {
    formDraft = { ...formDraft, baking_slot: '' };
  }
  calendarViewMonth = normalized.initialMonth;
}

function refreshBootstrapInBackground() {
  if (backgroundBootstrapPromise) return;
  backgroundBootstrapPromise = api.getBootstrap()
    .then(({ productos, disponibilidad }) => {
      const previousJson = JSON.stringify(products);
      products = productos;
      writeCachedCatalog(products);
      cartStore.reconcile(products);
      if (disponibilidad && availabilityState.status !== 'ready') {
        applyAvailabilityPayload(disponibilidad);
        refreshCalendarDom();
      } else if (!disponibilidad && availabilityState.status === 'idle') {
        loadAvailability();
      }
      if (JSON.stringify(products) !== previousJson) {
        const route = location.hash.replace(/^#/, '') || '/';
        if (route === '/productos' || route === '/pedido') {
          render({ scroll: false });
        }
      }
    })
    .catch((error) => {
      console.warn('No se pudo refrescar el catálogo en segundo plano:', error);
    })
    .finally(() => {
      backgroundBootstrapPromise = null;
    });
}

async function loadCatalog() {
  if (catalogLoaded) return;
  const cached = readCachedCatalog();
  if (cached) {
    products = cached;
    cartStore.reconcile(products);
    catalogLoaded = true;
    refreshBootstrapInBackground();
    return;
  }

  if (!catalogLoadPromise) {
    catalogLoadPromise = api.getBootstrap()
      .then(({ productos, disponibilidad }) => {
        products = productos;
        writeCachedCatalog(products);
        cartStore.reconcile(products);
        catalogLoaded = true;
        if (disponibilidad) {
          applyAvailabilityPayload(disponibilidad);
        } else if (availabilityState.status === 'idle') {
          loadAvailability();
        }
      })
      .finally(() => {
        catalogLoadPromise = null;
      });
  }
  await catalogLoadPromise;
}

async function render(options = {}) {
  const renderId = ++renderToken;
  let route = location.hash.replace(/^#/, '') || '/';
  if (options.scroll !== false) window.scrollTo(0, 0);

  const knownRoutes = new Set(['/', '/productos', '/pedido', '/gracias']);
  if (!knownRoutes.has(route)) {
    viewNotFound();
    if (options.focus) {
      requestAnimationFrame(() => {
        const heading = $app.querySelector('h1');
        if (heading) heading.setAttribute('tabindex', '-1');
        heading?.focus();
      });
    }
    return;
  }

  if (!catalogLoaded) {
    const isLanding = route === '/';
    $app.innerHTML = loadingView(isLanding);
    try {
      await loadCatalog();
    } catch (error) {
      if (renderId !== renderToken) return;
      route = location.hash.replace(/^#/, '') || '/';
      if (route === '/') {
        console.warn('No se pudieron cargar las fotos del catálogo:', error);
        viewLanding();
      } else {
        console.error('Error al cargar el catálogo:', error);
        $app.innerHTML = catalogErrorView();
        document.getElementById('retry-catalog').addEventListener('click', render, { once: true });
      }
      return;
    }
    if (renderId !== renderToken) return;
    route = location.hash.replace(/^#/, '') || '/';
  }

  if (route === '/') {
    viewLanding();
  } else if (route === '/productos') {
    viewCatalog();
  } else if (route === '/pedido') {
    viewCart();
  } else if (route === '/gracias') {
    viewThanks();
  } else {
    viewNotFound();
  }
  if (options.focus) {
    requestAnimationFrame(() => {
      const heading = $app.querySelector('h1');
      if (heading) heading.setAttribute('tabindex', '-1');
      heading?.focus();
    });
  }
}

window.addEventListener('hashchange', () => render({ focus: true }));
render();
