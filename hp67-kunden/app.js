const CUSTOMER_KEY = 'hp67_customers_v2';
const ORDER_KEY = 'hp67_order_app_v2';
const INVOICE_KEY = 'hp67_invoices_v1';
const HANDOFF_KEY = 'hp67_customer_handoff_v1';

let customers = [];
let orders = [];
let invoices = [];
let currentId = null;
let toastTimer = null;

const messageTemplates = {
  status: 'Hallo {name},\n\nhier kommt ein kurzes Update zu deinem Auftrag bei HooDPlaka67:\n\n{summary}\n\nBei Fragen oder Änderungswünschen kannst du mir direkt hier schreiben.\n\nLiebe Grüße\nHooDPlaka67',
  offer: 'Hallo {name},\n\nvielen Dank für deine Anfrage. Hier ist die Zusammenfassung für dein gewünschtes Produkt:\n\n{summary}\n\nDer genannte Preis gilt wie besprochen. Wenn alles passt, bestätige mir den Auftrag bitte kurz hier im Chat.\n\nLiebe Grüße\nHooDPlaka67',
  payment: 'Hallo {name},\n\nfür deinen Auftrag beziehungsweise deine Rechnung ist noch eine Zahlung offen.\n\nOffener Betrag: {open}\n{summary}\n\nBitte gib bei der Zahlung die Auftrags- oder Rechnungsnummer an. Falls du bereits bezahlt hast, kannst du diese Nachricht ignorieren.\n\nLiebe Grüße\nHooDPlaka67',
  proof: 'Hallo {name},\n\nder Entwurf für deinen Auftrag ist vorbereitet. Bitte prüfe vor der Produktion noch einmal sorgfältig Rechtschreibung, Motiv, Farben, Maße, Größe und Position.\n\n{summary}\n\nWenn alles stimmt, antworte bitte mit „Freigabe erteilt“. Änderungen kannst du mir direkt hier nennen.\n\nLiebe Grüße\nHooDPlaka67',
  ready: 'Hallo {name},\n\ngute Nachrichten: Dein Auftrag ist fertig.\n\n{summary}\n\nSag mir bitte kurz, ob du Abholung, Übergabe oder Versand möchtest. Bei Versand sende ich dir die Sendungsdaten, sobald das Paket unterwegs ist.\n\nLiebe Grüße\nHooDPlaka67',
  shipping: 'Hallo {name},\n\ndein Auftrag wurde versendet.\n\n{summary}\n\nBitte prüfe die Ware nach der Ankunft. Wenn etwas nicht passen sollte, melde dich direkt bei mir.\n\nLiebe Grüße\nHooDPlaka67',
  followup: 'Hallo {name},\n\nich wollte kurz nachfragen, ob du zu deiner Anfrage oder deinem Auftrag noch Fragen oder Änderungswünsche hast.\n\n{summary}\n\nIch helfe dir gerne weiter.\n\nLiebe Grüße\nHooDPlaka67',
  thanks: 'Hallo {name},\n\nvielen Dank für deinen Auftrag bei HooDPlaka67. Ich hoffe, du bist mit dem Ergebnis zufrieden. Über eine kurze Rückmeldung oder ein Foto vom fertigen Produkt freue ich mich sehr.\n\nLiebe Grüße\nHooDPlaka67',
  custom: 'Hallo {name},\n\n',
};

const $ = (id) => document.getElementById(id);
const fieldIds = [
  'name', 'company', 'contactPerson', 'customerType', 'phone', 'email', 'instagram', 'tiktok',
  'preferredContact', 'tag', 'status', 'source', 'street', 'postalCode', 'city', 'country',
  'addressExtra', 'priceGroup', 'defaultDiscount', 'preferredPayment', 'customerSince', 'shirtSize',
  'hoodieSize', 'favoriteColors', 'favoriteProducts', 'lastContact', 'nextFollowUp', 'birthday', 'notes',
];

document.addEventListener('DOMContentLoaded', () => {
  bind();
  sync();
  render();
});

function bind() {
  $('syncBtn').addEventListener('click', () => { sync(); render(); notify('Daten wurden synchronisiert.'); });
  $('newBtn').addEventListener('click', newCustomer);
  $('search').addEventListener('input', renderList);
  ['tagFilter', 'statusFilter', 'sortCustomers'].forEach((id) => $(id).addEventListener('change', renderList));
  $('saveBtn').addEventListener('click', saveCustomer);
  $('deleteBtn').addEventListener('click', deleteCustomer);
  $('sendWaBtn').addEventListener('click', sendWhatsApp);
  $('copyMsgBtn').addEventListener('click', copyMessage);
  $('messageTemplate').addEventListener('change', fillMessage);
  $('messageOrder').addEventListener('change', fillMessage);
  $('newOrderBtn').addEventListener('click', () => openForCustomer('orders'));
  $('newInvoiceBtn').addEventListener('click', () => openForCustomer('invoices'));
  $('exportCustomerBtn').addEventListener('click', exportCurrentCustomer);
  fieldIds.forEach((id) => $(id).addEventListener('input', () => {
    if (['name', 'phone'].includes(id)) fillMessage();
  }));
}

function sync() {
  customers = loadJson(CUSTOMER_KEY, []);
  const state = loadJson(ORDER_KEY, {});
  orders = Array.isArray(state.orders) ? state.orders : [];
  invoices = loadJson(INVOICE_KEY, []);
  const fromOrders = orders
    .filter((order) => order.customer)
    .map((order) => ({
      name: order.customer,
      contact: order.contact,
      phone: order.contact,
      street: order.address || '',
      tag: 'Privatkunde',
      status: 'Aktiv',
      source: 'Auftrag',
    }));
  customers = mergeCustomers([...customers, ...fromOrders]);
  persist();
}

function render() {
  fillTemplates();
  fillTags();
  renderStats();
  renderList();
  if (!currentId && customers[0]) selectCustomer(customers[0].id || customers[0].name);
  else fillForm(getCurrent());
}

function fillTemplates() {
  const selected = $('messageTemplate').value || 'status';
  $('messageTemplate').innerHTML = Object.keys(messageTemplates)
    .map((key) => `<option value="${key}">${labelForTemplate(key)}</option>`).join('');
  $('messageTemplate').value = messageTemplates[selected] ? selected : 'status';
}

function labelForTemplate(key) {
  return ({
    status: 'Status-Update', offer: 'Angebot / Bestätigung', payment: 'Zahlungserinnerung',
    proof: 'Druckfreigabe', ready: 'Fertig / Abholung', shipping: 'Versandbestätigung',
    followup: 'Nachfassen', thanks: 'Danke / Feedback', custom: 'Eigener Text',
  })[key] || key;
}

function fillTags() {
  const selected = $('tagFilter').value;
  const tags = [...new Set(customers.map((customer) => customer.tag).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  $('tagFilter').innerHTML = '<option value="">Alle Gruppen</option>' + tags.map((tag) => `<option>${esc(tag)}</option>`).join('');
  if (tags.includes(selected)) $('tagFilter').value = selected;
}

function renderStats() {
  const repeatNames = new Set(groupByCustomer(orders).filter((entry) => entry.items.length > 1).map((entry) => entry.name));
  $('statCustomers').textContent = customers.length;
  $('statActive').textContent = customers.filter((customer) => customer.status === 'Aktiv').length;
  $('statOrders').textContent = orders.length;
  $('statRepeat').textContent = repeatNames.size;
  $('statInvoices').textContent = invoices.length;
  $('statOpen').textContent = money(invoices
    .filter((invoice) => !['Bezahlt', 'Storniert'].includes(invoice.status))
    .reduce((sum, invoice) => sum + invoiceTotal(invoice), 0));
}

function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const tag = $('tagFilter').value;
  const status = $('statusFilter').value;
  const sort = $('sortCustomers').value;
  const list = customers.filter((customer) => {
    const text = [
      customer.name, customer.company, customer.contactPerson, customer.phone, customer.email,
      customer.instagram, customer.tiktok, customer.street, customer.postalCode, customer.city,
      customer.notes, customer.tag, customer.status, customer.source,
    ].join(' ').toLowerCase();
    return (!q || text.includes(q)) && (!tag || customer.tag === tag) && (!status || customer.status === status);
  });

  list.sort((a, b) => {
    if (sort === 'updated') return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    if (sort === 'revenue') return customerRevenue(b.name) - customerRevenue(a.name);
    if (sort === 'followup') return (a.nextFollowUp || '9999').localeCompare(b.nextFollowUp || '9999');
    return String(a.name || '').localeCompare(String(b.name || ''), 'de');
  });

  $('customerList').innerHTML = list.length ? list.map((customer) => {
    const id = customer.id || customer.name;
    const related = ordersFor(customer.name);
    const meta = [customer.city, customer.phone || customer.contact, `${related.length} Aufträge`].filter(Boolean).join(' · ');
    const followUp = customer.nextFollowUp ? `<span class="follow-up">Wiedervorlage: ${deDate(customer.nextFollowUp)}</span>` : '';
    return `<button class="customer-card ${id === currentId ? 'active' : ''}" data-id="${escAttr(id)}" type="button">
      <span class="customer-card-head"><strong>${esc(customer.name || 'Ohne Name')}</strong><span class="pill">${esc(customer.tag || 'Kunde')}</span></span>
      <span>${esc(meta)}</span>${followUp}
    </button>`;
  }).join('') : '<div class="empty-state">Keine passenden Kunden gefunden.</div>';
  $('customerList').querySelectorAll('[data-id]').forEach((card) => card.addEventListener('click', () => selectCustomer(card.dataset.id)));
}

function selectCustomer(id) {
  currentId = id;
  fillForm(getCurrent());
  renderList();
}

function getCurrent() {
  return customers.find((customer) => (customer.id || customer.name) === currentId) || null;
}

function fillForm(customerValue) {
  const customer = customerValue || {};
  $('detailTitle').textContent = customer.name || 'Neuer Kunde';
  $('detailSub').textContent = customer.name
    ? 'Kontaktdaten, Konditionen und Wiedervorlagen zentral bearbeiten.'
    : 'Lege einen Kunden an und verwende ihn danach direkt in Aufträgen und Rechnungen.';
  const values = {
    name: customer.name, company: customer.company, contactPerson: customer.contactPerson,
    customerType: customer.customerType || 'Privatkunde', phone: customer.phone || customer.contact,
    email: customer.email, instagram: customer.instagram || customer.social, tiktok: customer.tiktok,
    preferredContact: customer.preferredContact || 'WhatsApp', tag: customer.tag || 'Privatkunde',
    status: customer.status || 'Aktiv', source: customer.source || 'Direkt / Lokal',
    street: customer.street || customer.address, postalCode: customer.postalCode, city: customer.city,
    country: customer.country || 'Deutschland', addressExtra: customer.addressExtra,
    priceGroup: customer.priceGroup || 'Standard', defaultDiscount: customer.defaultDiscount || '',
    preferredPayment: customer.preferredPayment || 'PayPal', customerSince: customer.customerSince || todayISO(),
    shirtSize: customer.shirtSize, hoodieSize: customer.hoodieSize, favoriteColors: customer.favoriteColors,
    favoriteProducts: customer.favoriteProducts, lastContact: customer.lastContact,
    nextFollowUp: customer.nextFollowUp, birthday: customer.birthday, notes: customer.notes,
  };
  fieldIds.forEach((id) => { $(id).value = values[id] ?? ''; });
  $('contactConsent').checked = Boolean(customer.contactConsent);
  $('deleteBtn').disabled = !customer.id;
  $('newOrderBtn').disabled = !customer.name;
  $('newInvoiceBtn').disabled = !customer.name;
  $('exportCustomerBtn').disabled = !customer.name;
  fillCustomerOrders(customer.name);
  renderLinked(customer);
  fillMessage();
}

function fillCustomerOrders(name) {
  const selected = $('messageOrder').value;
  const related = ordersFor(name);
  $('messageOrder').innerHTML = '<option value="">Allgemeine Nachricht</option>' + related.map((order, index) => {
    const title = [order.orderNum || `Auftrag ${index + 1}`, order.product, order.variant].filter(Boolean).join(' · ');
    return `<option value="${escAttr(order.id || order.orderNum || String(index))}">${esc(title)}</option>`;
  }).join('');
  if ([...$('messageOrder').options].some((option) => option.value === selected)) $('messageOrder').value = selected;
}

function renderLinked(customer = {}) {
  const relatedOrders = ordersFor(customer.name);
  const relatedInvoices = invoicesFor(customer.name);
  $('customerRevenue').textContent = `${money(customerRevenue(customer.name))} Umsatz`;
  const html = [
    ...relatedOrders.map((order) => `<article class="link-item"><div><strong>${esc(order.orderNum || 'Auftrag')}</strong><br><span>${esc(order.product || '')} · ${esc(order.pay || 'Zahlung offen')} · ${esc(order.prod || 'Planung')}</span></div><strong>${money(calcOrderTotal(order))}</strong></article>`),
    ...relatedInvoices.map((invoice) => `<article class="link-item"><div><strong>${esc(invoice.no || 'Rechnung')}</strong><br><span>${esc(invoice.type || 'Rechnung')} · ${esc(invoice.status || 'Offen')}</span></div><strong>${money(invoiceTotal(invoice))}</strong></article>`),
  ].join('');
  $('linkedData').innerHTML = html || '<div class="empty-state">Noch keine verknüpften Aufträge oder Rechnungen.</div>';
}

function newCustomer() {
  currentId = null;
  fillForm(null);
  renderList();
  $('name').focus();
}

function saveCustomer() {
  const name = $('name').value.trim();
  if (!name) {
    notify('Bitte mindestens einen Kundennamen eintragen.', true);
    $('name').focus();
    return;
  }
  const previous = getCurrent() || {};
  const customer = {
    ...previous,
    id: currentId || makeId(),
    name,
    company: $('company').value.trim(),
    contactPerson: $('contactPerson').value.trim(),
    customerType: $('customerType').value,
    contact: $('phone').value.trim(),
    phone: $('phone').value.trim(),
    email: $('email').value.trim(),
    instagram: $('instagram').value.trim(),
    tiktok: $('tiktok').value.trim(),
    social: [$('instagram').value.trim(), $('tiktok').value.trim()].filter(Boolean).join(' / '),
    preferredContact: $('preferredContact').value,
    tag: $('tag').value,
    status: $('status').value,
    source: $('source').value,
    street: $('street').value.trim(),
    postalCode: $('postalCode').value.trim(),
    city: $('city').value.trim(),
    country: $('country').value.trim(),
    addressExtra: $('addressExtra').value.trim(),
    address: formatAddressFromForm(),
    priceGroup: $('priceGroup').value,
    defaultDiscount: clamp(Number($('defaultDiscount').value || 0), 0, 100),
    preferredPayment: $('preferredPayment').value,
    customerSince: $('customerSince').value,
    shirtSize: $('shirtSize').value.trim(),
    hoodieSize: $('hoodieSize').value.trim(),
    favoriteColors: $('favoriteColors').value.trim(),
    favoriteProducts: $('favoriteProducts').value.trim(),
    lastContact: $('lastContact').value,
    nextFollowUp: $('nextFollowUp').value,
    birthday: $('birthday').value,
    contactConsent: $('contactConsent').checked,
    notes: $('notes').value.trim(),
    createdAt: previous.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const index = customers.findIndex((item) => (item.id || item.name) === currentId);
  if (index >= 0) customers[index] = customer;
  else customers.unshift(customer);
  currentId = customer.id;
  persist();
  render();
  notify('Kundendaten gespeichert.');
}

function deleteCustomer() {
  if (!currentId || !confirm('Diesen Kunden wirklich löschen? Verknüpfte Aufträge und Rechnungen bleiben erhalten.')) return;
  customers = customers.filter((customer) => (customer.id || customer.name) !== currentId);
  currentId = null;
  persist();
  render();
  notify('Kunde gelöscht.');
}

function fillMessage() {
  const customer = getFormCustomer();
  const order = selectedOrder(customer.name);
  const template = messageTemplates[$('messageTemplate').value] || messageTemplates.custom;
  $('messageText').value = template
    .replaceAll('{name}', customer.name || '')
    .replaceAll('{open}', money(openAmount(customer.name)))
    .replaceAll('{summary}', summaryFor(customer.name, order));
}

function selectedOrder(name) {
  const value = $('messageOrder').value;
  if (!value) return null;
  return ordersFor(name).find((order, index) => String(order.id || order.orderNum || index) === value) || null;
}

function sendWhatsApp() {
  const customer = getFormCustomer();
  openSafeWhatsApp(customer.phone, $('messageText').value);
}

async function copyMessage() {
  const ok = await copyText($('messageText').value);
  notify(ok ? 'Nachricht wurde kopiert.' : 'Nachricht konnte nicht kopiert werden.', !ok);
}

function getFormCustomer() {
  return { name: $('name').value.trim(), phone: $('phone').value.trim() };
}

function summaryFor(name, selected) {
  const order = selected || ordersFor(name)[0];
  if (!order) return 'Produkt und Ausführung werden nach deiner Bestätigung verbindlich festgehalten.';
  const lines = [
    order.orderNum ? `Auftrag: ${order.orderNum}` : '',
    order.product ? `Produkt: ${order.product}${order.variant ? `, ${order.variant}` : ''}` : '',
    order.qty ? `Menge: ${order.qty}` : '',
    `Gesamtbetrag: ${money(calcOrderTotal(order))}`,
    order.pay ? `Zahlung: ${order.pay}` : '',
    order.prod ? `Produktion: ${order.prod}` : '',
    order.ship ? `Übergabe / Versand: ${order.ship}` : '',
    order.due ? `Geplanter Termin: ${deDate(order.due)}` : '',
    order.tracking ? `Sendungsnummer: ${order.tracking}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

function openForCustomer(module) {
  const customer = getCurrent();
  if (!customer) return notify('Bitte zuerst einen Kunden auswählen oder speichern.', true);
  const handoff = { module, customer, createdAt: new Date().toISOString() };
  localStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff));
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'hp67-open-module', module }, window.location.origin);
  } else {
    window.location.href = module === 'orders' ? '../hp67-auftraege/index.html' : '../hp67-rechnungen/index.html';
  }
}

function exportCurrentCustomer() {
  const customer = getCurrent();
  if (!customer) return;
  const payload = {
    app: 'HooDPlaka67 Suite',
    type: 'customer-export',
    exportedAt: new Date().toISOString(),
    customer,
    orders: ordersFor(customer.name),
    invoices: invoicesFor(customer.name),
  };
  download(JSON.stringify(payload, null, 2), `kunde-${safeFileName(customer.name)}-${todayISO()}.json`, 'application/json');
  notify('Kundendaten wurden exportiert.');
}

function ordersFor(name) {
  const key = normalizeName(name);
  return orders.filter((order) => normalizeName(order.customer) === key)
    .sort((a, b) => String(b.createdAt || b.created || b.date || '').localeCompare(String(a.createdAt || a.created || a.date || '')));
}

function invoicesFor(name) {
  const key = normalizeName(name);
  return invoices.filter((invoice) => normalizeName(invoice.customer?.name || invoice.customer) === key)
    .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')));
}

function openAmount(name) {
  return invoicesFor(name)
    .filter((invoice) => !['Bezahlt', 'Storniert'].includes(invoice.status))
    .reduce((sum, invoice) => sum + invoiceTotal(invoice), 0);
}

function customerRevenue(name) {
  const customerInvoices = invoicesFor(name).filter((invoice) => invoice.status !== 'Storniert');
  if (customerInvoices.length) return customerInvoices.reduce((sum, invoice) => sum + invoiceTotal(invoice), 0);
  return ordersFor(name).reduce((sum, order) => sum + calcOrderTotal(order), 0);
}

function groupByCustomer(items) {
  const map = new Map();
  items.forEach((item) => {
    const name = normalizeName(item.customer);
    if (!name) return;
    if (!map.has(name)) map.set(name, []);
    map.get(name).push(item);
  });
  return [...map.entries()].map(([name, groupedItems]) => ({ name, items: groupedItems }));
}

function mergeCustomers(list) {
  const map = new Map();
  list.forEach((customer) => {
    if (!customer?.name) return;
    const key = normalizeName(customer.name);
    map.set(key, {
      id: customer.id || map.get(key)?.id || makeId(),
      tag: 'Privatkunde', status: 'Aktiv', customerType: 'Privatkunde', country: 'Deutschland',
      priceGroup: 'Standard', preferredContact: 'WhatsApp', preferredPayment: 'PayPal',
      ...map.get(key), ...customer,
    });
  });
  return [...map.values()];
}

function calcOrderTotal(order) {
  const subtotal = Number(order.price || 0) * Number(order.qty || 1);
  const afterDiscount = Math.max(0, subtotal - Number(order.discount || 0));
  return afterDiscount + afterDiscount * (Number(order.vat || 0) / 100);
}

function invoiceTotal(invoice) {
  const subtotal = (invoice.lines || []).reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.price || 0), 0);
  return Math.max(0, subtotal - Number(invoice.discount || 0));
}

function formatAddressFromForm() {
  return [
    $('street').value.trim(),
    [$('postalCode').value.trim(), $('city').value.trim()].filter(Boolean).join(' '),
    $('addressExtra').value.trim(),
    $('country').value.trim(),
  ].filter(Boolean).join('\n');
}

function persist() {
  localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customers));
}

function loadJson(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

function normalizePhone(value) {
  const raw = String(value || '').replace(/[^0-9+]/g, '');
  if (!raw) return '';
  if (raw.startsWith('+')) return raw.slice(1);
  if (raw.startsWith('00')) return raw.slice(2);
  if (raw.startsWith('0')) return `49${raw.slice(1)}`;
  return raw;
}

async function copyText(text) {
  try {
    await navigator.clipboard?.writeText(text);
    return true;
  } catch {}
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch { return false; }
}

async function openSafeWhatsApp(contact, message) {
  await copyText(message);
  if (navigator.onLine === false) {
    notify('WhatsApp-Text kopiert. Für das Öffnen von WhatsApp wird eine Internetverbindung benötigt.', true);
    return;
  }
  const phone = normalizePhone(contact);
  const base = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
  const popup = window.open(`${base}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  if (!popup) notify('WhatsApp-Text kopiert. Bitte im gewünschten Chat einfügen.', true);
}

function download(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function notify(message, error = false) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').classList.toggle('error', error);
  $('toast').classList.add('show');
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}

function money(value) {
  return Number(value || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

function todayISO() { return new Date().toISOString().slice(0, 10); }
function deDate(value) { return value ? new Date(`${value}T12:00:00`).toLocaleDateString('de-DE') : ''; }
function normalizeName(value) { return String(value || '').trim().toLocaleLowerCase('de-DE'); }
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function safeFileName(value) { return String(value || 'kunde').replace(/[^a-z0-9äöüß-]+/gi, '-').replace(/^-|-$/g, '').toLowerCase(); }
function makeId() { return crypto.randomUUID ? crypto.randomUUID() : `cust-${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[char])); }
function escAttr(value) { return esc(value).replace(/`/g, '&#096;'); }
