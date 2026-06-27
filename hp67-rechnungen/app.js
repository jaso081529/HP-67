const INVOICE_KEY = 'hp67_invoices_v1';
const ORDER_KEY = 'hp67_order_app_v2';
const CUSTOMER_KEY = 'hp67_customers_v2';
const TEMPLATE_KEY = 'hp67_templates_v2';
const SETTINGS_KEY = 'hp67_settings_v2';
const PRODUCT_KEY = 'hp67_product_price_manager_v3';
const ACCOUNTING_KEY = 'hp67_buchhaltung_v3_mobile_fix';
const AUDIT_KEY = 'hp67_audit_log_v1';

const paymentMethods = [
  'Offen',
  'Bar',
  'PayPal',
  'PayPal Freunde',
  'Banküberweisung',
  'Vorkasse',
  'Karte',
  'EC Karte',
  'Kreditkarte',
  'Klarna',
  'Shopify Payments',
  'TikTok Shop',
  'Apple Pay',
  'Google Pay',
  'Rechnung',
  'Gutschein',
  'Teilzahlung',
  'Anzahlung',
  'Sonstiges',
];

const textileProducts = [
  ['T-Shirt einseitig bedruckt', 17.00, 'B&C, 1 Motiv'],
  ['T-Shirt beidseitig bedruckt', 24.90, 'B&C, vorne + hinten'],
  ['T-Shirt weiteres Motiv', 4.00, 'Aufpreis pro Motiv'],
  ['Pullover / Hoodie beidseitig bedruckt', 49.99, 'Russell Athletics'],
  ['Zip Hoodie beidseitig bedruckt', 49.99, 'B&C'],
  ['Windbreaker beidseitig bedruckt', 49.99, 'Eigenmarke'],
  ['Neuer Schlauchschal ohne Druck', 6.99, 'Beechfield'],
  ['Neue Schlauchschals Doppelpack', 11.99, 'Beechfield, 2 Stück'],
  ['Dicker Schlauchschal ohne Druck', 12.99, 'Standard'],
  ['Dicker Schlauchschal mit Druck', 14.99, '1 Motiv'],
  ['Dicker Schlauchschal mit großem Druck', 16.99, 'großer Druck'],
  ['Kleiner Anglerhut ohne Druck', 7.99, 'klein'],
  ['Kleiner Anglerhut mit Druck', 10.00, 'klein, 1 Motiv'],
  ['Kleiner Anglerhut großer Druck', 14.99, 'klein, 2 Motive'],
  ['Großer Anglerhut ohne Druck', 9.49, 'groß'],
  ['Großer Anglerhut mit Druck', 11.50, 'groß, 1 Motiv'],
  ['Großer Anglerhut großer Druck', 16.49, 'groß, 2 Motive'],
].map(([name, price, variant], index) => ({
  id: `textile-${index}`,
  name,
  price,
  variant,
  source: 'Textilpreisliste',
}));

const templates = {
  classic: 'Klassisch',
  compact: 'Kompakt',
  merch: 'Merch',
};

let invoices = loadJson(INVOICE_KEY, []).map(normalizeInvoice);
let auditLog = loadJson(AUDIT_KEY, []);
let linked = {};
let current = emptyInvoice();
let activeTemplate = 'classic';
let editingCustomerId = null;

const $ = (id) => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
  fillStaticSelects();
  syncLinkedData();
  bindEvents();
  newInvoice();
  applyCustomerHandoff();
  renderAll();
});

function bindEvents() {
  document.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => show(button.dataset.view));
  });
  document.querySelectorAll('.template-chip').forEach((button) => {
    button.addEventListener('click', () => {
      activeTemplate = button.dataset.template;
      renderPreview();
    });
  });
  $('newBtn').addEventListener('click', newInvoice);
  $('whatsappCurrentBtn').addEventListener('click', () => openWhatsApp(current.customer, invoiceMessage(current)));
  $('syncBtn').addEventListener('click', () => {
    syncLinkedData();
    renderAll();
    toast('Daten neu verknüpft.');
  });
  $('customerSelect').addEventListener('change', applySelectedCustomer);
  $('customerOrderSelect').addEventListener('change', applySelectedCustomerOrder);
  $('messageTemplate').addEventListener('change', applyMessageTemplate);
  $('productSelect').addEventListener('change', () => {});
  $('addProductBtn').addEventListener('click', addSelectedProduct);
  $('saveInvoiceBtn').addEventListener('click', saveInvoice);
  $('duplicateInvoiceBtn').addEventListener('click', duplicateCurrent);
  $('printBtn').addEventListener('click', () => {
    show('preview');
    setTimeout(() => window.print(), 100);
  });
  $('htmlBtn').addEventListener('click', exportHtml);
  $('addCustomerBtn').addEventListener('click', () => openCustomerEditor());
  $('closeCustomerBtn').addEventListener('click', () => $('customerDialog').close());
  $('saveCustomerBtn').addEventListener('click', saveCustomer);
  $('saveSettingsBtn').addEventListener('click', saveSettings);
  $('exportJsonBtn').addEventListener('click', exportJson);
  $('importJson').addEventListener('change', importJson);
  [
    'templateSelect', 'docType', 'invoiceNo', 'invoiceDate', 'serviceDate', 'dueDate', 'paymentMethod',
    'paymentStatus', 'customerType', 'discount', 'customerName', 'customerContact', 'customerAddress',
    'invoiceNote', 'companyName', 'companyWebsite', 'companyAddress', 'companyBank',
    'taxNumber', 'taxId', 'invoiceEmail', 'nextNo',
  ].forEach((id) => $(id).addEventListener('input', readFormAndRender));
}

function fillStaticSelects() {
  $('paymentMethod').innerHTML = paymentMethods.map((p) => `<option>${esc(p)}</option>`).join('');
  $('templateSelect').innerHTML = Object.entries(templates).map(([key, label]) => `<option value="${key}">${label}</option>`).join('');
}

function syncLinkedData() {
  const orderState = loadJson(ORDER_KEY, {});
  linked.orders = Array.isArray(orderState.orders) ? orderState.orders : [];
  linked.customers = loadJson(CUSTOMER_KEY, []);
  linked.orderTemplates = loadJson(TEMPLATE_KEY, []);
  linked.products = normalizeProducts(loadJson(PRODUCT_KEY, []));
  linked.settings = {
    prefix: 'HP67',
    nextNum: 1,
    company: 'HooDPlaka67',
    address: 'hoodplaka67.store',
    bank: 'PayPal / Bankdaten nach Absprache',
    taxId: 'Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.',
    taxNumber: '',
    invoiceEmail: '',
    website: 'hoodplaka67.store',
    ...loadJson(SETTINGS_KEY, {}),
  };
  if (!linked.customers.length && linked.orders.length) {
    linked.customers = dedupeCustomers(linked.orders.map((o) => ({
      name: o.customer,
      contact: o.contact,
      address: o.address,
    })));
  }
}

function normalizeProducts(raw) {
  const fromProducts = Array.isArray(raw) ? raw.map((p) => ({
    id: p.sku || p.id || p.name,
    name: p.name,
    price: Number(p.vk ?? p.price ?? 0),
    variant: [p.size, p.material, p.color].filter(Boolean).join(' / '),
    source: 'Produktliste',
  })).filter((p) => p.name && p.price) : [];
  const fromTemplates = linked.orderTemplates?.map((t) => ({
    id: t.id || t.name,
    name: t.name,
    price: Number(t.price || 0),
    variant: t.variant || t.material || '',
    source: 'Auftragstemplate',
  })).filter((p) => p.name && p.price) || [];
  return dedupeProducts([...textileProducts, ...fromProducts, ...fromTemplates]);
}

function newInvoice() {
  current = emptyInvoice();
  fillForm();
  renderAll();
  show('editor');
}

function emptyInvoice() {
  const settings = linked.settings || loadJson(SETTINGS_KEY, {});
  const today = new Date();
  const due = new Date();
  due.setDate(today.getDate() + 7);
  return {
    id: makeId(),
    type: 'Rechnung',
    template: 'classic',
    no: nextInvoiceNo(settings),
    date: iso(today),
    serviceDate: iso(today),
    due: iso(due),
    payment: 'PayPal',
    status: 'Offen',
    customerType: 'Privatkunde',
    discount: 0,
    customer: { name: '', contact: '', address: '' },
    note: 'Bitte bei Zahlung die Rechnungsnummer angeben. Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.',
    lines: [{ id: makeId(), name: 'T-Shirt einseitig bedruckt', description: 'B&C, 1 Motiv', qty: 1, price: 17 }],
    createdAt: new Date().toISOString(),
    history: [],
  };
}

function nextInvoiceNo(settings = linked.settings || {}) {
  const prefix = settings.prefix || 'HP67';
  const next = Number(settings.nextNum || 1);
  return `${prefix}-${new Date().getFullYear()}-${String(next).padStart(4, '0')}`;
}

function fillForm() {
  $('templateSelect').value = current.template;
  activeTemplate = current.template;
  $('docType').value = current.type;
  $('invoiceNo').value = current.no;
  $('invoiceDate').value = current.date;
  $('serviceDate').value = current.serviceDate || current.date;
  $('dueDate').value = current.due;
  $('paymentMethod').value = current.payment;
  $('paymentStatus').value = current.status;
  $('customerType').value = current.customerType || 'Privatkunde';
  $('discount').value = current.discount;
  $('customerName').value = current.customer.name;
  $('customerContact').value = current.customer.contact;
  $('customerAddress').value = current.customer.address;
  $('invoiceNote').value = current.note;
  fillSettings();
  fillCustomers();
  fillProducts();
  fillCustomerOrders();
}

function fillSettings() {
  const s = linked.settings;
  $('companyName').value = s.company || 'HooDPlaka67';
  $('companyWebsite').value = s.website || 'hoodplaka67.store';
  $('companyAddress').value = s.address || '';
  $('companyBank').value = s.bank || '';
  $('taxId').value = s.taxId || '';
  $('taxNumber').value = s.taxNumber || '';
  $('invoiceEmail').value = s.invoiceEmail || '';
  $('nextNo').value = Number(s.nextNum || 1);
}

function fillCustomers() {
  const options = ['<option value="">Kunde auswählen</option>'].concat(
    linked.customers.map((c, i) => `<option value="${i}">${esc(c.name || 'Ohne Name')}</option>`),
  );
  $('customerSelect').innerHTML = options.join('');
}

function ordersForCurrentCustomer() {
  const name = String(current.customer?.name || '').trim().toLowerCase();
  if (!name) return [];
  return linked.orders
    .filter((order) => String(order.customer || '').trim().toLowerCase() === name)
    .sort((a, b) => String(b.created || b.date || '').localeCompare(String(a.created || a.date || '')));
}

function fillCustomerOrders() {
  const orders = ordersForCurrentCustomer();
  $('customerOrderSelect').innerHTML = ['<option value="">Bestellung des Kunden als Vorlage auswählen</option>']
    .concat(orders.map((o, index) => {
      const date = o.date ? `${deDate(o.date)} - ` : '';
      const status = [o.pay, o.prod, o.ship].filter(Boolean).join(' / ');
      const title = [o.orderNum || `Auftrag ${index + 1}`, o.product, o.variant].filter(Boolean).join(' - ');
      return `<option value="${index}">${esc(date + title)} - ${money(orderTotal(o))}${status ? ` - ${esc(status)}` : ''}</option>`;
    })).join('');
}

function fillProducts() {
  $('productSelect').innerHTML = linked.products
    .map((p, index) => `<option value="${index}">${esc(p.name)} - ${money(p.price)} (${esc(p.source)})</option>`)
    .join('');
}

function readFormAndRender() {
  current.template = $('templateSelect').value;
  activeTemplate = current.template;
  current.type = $('docType').value;
  current.no = $('invoiceNo').value.trim();
  current.date = $('invoiceDate').value;
  current.serviceDate = $('serviceDate').value;
  current.due = $('dueDate').value;
  current.payment = $('paymentMethod').value;
  current.status = $('paymentStatus').value;
  current.customerType = $('customerType').value;
  current.discount = Number($('discount').value || 0);
  current.customer = {
    name: $('customerName').value.trim(),
    contact: $('customerContact').value.trim(),
    address: $('customerAddress').value.trim(),
  };
  current.note = $('invoiceNote').value;
  renderAll();
}

function applySelectedCustomer() {
  const customer = linked.customers[Number($('customerSelect').value)];
  if (!customer) return;
  current.customer = {
    name: customer.name || '',
    contact: customer.contact || customer.phone || customer.email || '',
    address: customer.address || formatCustomerAddress(customer),
  };
  current.customerType = customer.customerType || (/gewerb|firma|marke|business/i.test(`${customer.tag || ''} ${customer.status || ''}`)
    ? 'Gewerbekunde'
    : current.customerType || 'Privatkunde');
  current.payment = customer.preferredPayment || current.payment;
  current.discount = discountFromPercent(current, customer.defaultDiscount) || current.discount;
  fillForm();
  fillCustomerOrders();
  renderAll();
}

function applyCustomerHandoff() {
  const handoff = loadJson('hp67_customer_handoff_v1', null);
  if (!handoff?.customer || handoff.module !== 'invoices') return;
  const customer = handoff.customer;
  current.customer = {
    name: customer.name || '',
    contact: customer.phone || customer.contact || customer.email || '',
    address: customer.address || formatCustomerAddress(customer),
  };
  current.customerType = customer.customerType || 'Privatkunde';
  current.payment = customer.preferredPayment || current.payment;
  current.discount = discountFromPercent(current, customer.defaultDiscount);
  localStorage.removeItem('hp67_customer_handoff_v1');
  fillForm();
}

function formatCustomerAddress(customer = {}) {
  return [
    customer.street,
    [customer.postalCode, customer.city].filter(Boolean).join(' '),
    customer.addressExtra,
    customer.country,
  ].filter(Boolean).join('\n');
}

function applySelectedCustomerOrder() {
  const selectedIndex = $('customerOrderSelect').value;
  const order = ordersForCurrentCustomer()[Number(selectedIndex)];
  if (!order) return;
  const total = orderTotal(order);
  const unitPrice = Number(order.qty || 1) > 1 && !Number(order.price || 0)
    ? total / Number(order.qty || 1)
    : Number(order.price || total || 0);
  current.lines = [{
    id: makeId(),
    name: order.product || 'Auftrag',
    description: [order.orderNum, order.variant, order.material, order.file, order.notes].filter(Boolean).join(' / '),
    qty: Number(order.qty || 1),
    price: unitPrice,
  }];
  current.payment = order.method || current.payment;
  current.status = order.pay === 'Bezahlt' ? 'Bezahlt' : current.status;
  current.discount = Number(order.discount || 0);
  current.type = order.pay === 'Bezahlt' ? 'Quittung' : current.type;
  current.note = buildMessageTemplate($('messageTemplate')?.value || 'invoice', current, order);
  fillForm();
  $('customerOrderSelect').value = selectedIndex;
  renderAll();
}

function selectedCustomerOrder() {
  const index = Number($('customerOrderSelect')?.value);
  if (!Number.isFinite(index)) return null;
  return ordersForCurrentCustomer()[index] || null;
}

function applyMessageTemplate() {
  current.note = buildMessageTemplate($('messageTemplate').value, current, selectedCustomerOrder());
  $('invoiceNote').value = current.note;
  renderAll();
}

function addSelectedProduct() {
  const product = linked.products[Number($('productSelect').value)];
  if (!product) return;
  current.lines.push({
    id: makeId(),
    name: product.name,
    description: product.variant || product.source || '',
    qty: 1,
    price: product.price,
  });
  renderAll();
}

function orderTotal(order) {
  const qty = Number(order.qty || 1);
  const price = Number(order.price || 0);
  const discount = Number(order.discount || 0);
  const vat = Number(order.vat || 0);
  const base = Math.max(0, qty * price - discount);
  return Math.round((base + base * vat / 100) * 100) / 100;
}

function renderLines() {
  $('lineItems').innerHTML = current.lines.map((line) => `
    <div class="line-row" data-id="${line.id}">
      <label>Position<input data-line="name" value="${escAttr(line.name)}"></label>
      <label>Menge<input data-line="qty" type="number" min="1" step="1" value="${escAttr(line.qty)}"></label>
      <label>Preis<input data-line="price" type="number" min="0" step="0.01" value="${escAttr(line.price)}"></label>
      <label>Summe<input readonly value="${money(Number(line.qty) * Number(line.price))}"></label>
      <button data-remove="${line.id}" type="button">x</button>
      <label class="wide">Beschreibung<input data-line="description" value="${escAttr(line.description || '')}"></label>
    </div>
  `).join('');
  $('lineItems').querySelectorAll('[data-line]').forEach((input) => {
    input.addEventListener('input', (event) => {
      const row = event.target.closest('[data-id]');
      const line = current.lines.find((item) => item.id === row.dataset.id);
      const key = event.target.dataset.line;
      line[key] = key === 'qty' || key === 'price' ? Number(event.target.value || 0) : event.target.value;
      renderAll();
    });
  });
  $('lineItems').querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      current.lines = current.lines.filter((line) => line.id !== button.dataset.remove);
      if (!current.lines.length) addSelectedProduct();
      renderAll();
    });
  });
}

function totals(invoice = current) {
  const subtotal = invoice.lines.reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.price || 0), 0);
  const discount = Number(invoice.discount || 0);
  return { subtotal, discount, total: Math.max(0, subtotal - discount) };
}

function discountFromPercent(invoice, percent) {
  const rate = Math.max(0, Math.min(100, Number(percent || 0)));
  const subtotal = (invoice.lines || []).reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.price || 0), 0);
  return Math.round(subtotal * rate) / 100;
}

function renderTotals() {
  const t = totals();
  $('subtotalText').textContent = money(t.subtotal);
  $('discountText').textContent = money(t.discount);
  $('totalText').textContent = money(t.total);
}

function renderPreview() {
  document.querySelectorAll('.template-chip').forEach((button) => button.classList.toggle('active', button.dataset.template === activeTemplate));
  const s = linked.settings;
  const t = totals();
  const className = activeTemplate === 'compact' ? 'compact' : activeTemplate === 'merch' ? 'merch' : 'classic';
  $('invoicePreview').className = `paper ${className}`;
  $('invoicePreview').innerHTML = `
    <div class="paper-head">
      <div>
        <h2>${esc(current.type)}</h2>
        <div class="muted">${esc(current.no)} · ${deDate(current.date)}</div>
      </div>
      <div class="right">
        <strong>${esc(s.company || 'HooDPlaka67')}</strong><br>
        <span class="muted">${esc(s.website || 'hoodplaka67.store')}</span>
      </div>
    </div>
    <div class="invoice-meta">
      <div>
        <strong>An:</strong><br>
        ${esc(current.customer.name || 'Kunde')}<br>
        <span class="muted">${esc(current.customer.contact || '')}</span><br>
        <span style="white-space:pre-wrap">${esc(current.customer.address || '')}</span>
      </div>
      <div>
        <div class="summary-line"><span>Fällig</span><strong>${deDate(current.due)}</strong></div>
        <div class="summary-line"><span>Leistungsdatum</span><strong>${deDate(current.serviceDate || current.date)}</strong></div>
        <div class="summary-line"><span>Kundentyp</span><strong>${esc(current.customerType || 'Privatkunde')}</strong></div>
        <div class="summary-line"><span>Zahlung</span><strong>${esc(current.payment)}</strong></div>
        <div class="summary-line"><span>Status</span><strong>${esc(current.status)}</strong></div>
      </div>
    </div>
    <table class="invoice-table">
      <thead><tr><th>Pos.</th><th>Leistung</th><th class="right">Menge</th><th class="right">Preis</th><th class="right">Gesamt</th></tr></thead>
      <tbody>${current.lines.map((line, index) => `<tr><td>${index + 1}</td><td><strong>${esc(line.name)}</strong><br><span class="muted">${esc(line.description || '')}</span></td><td class="right">${esc(line.qty)}</td><td class="right">${money(line.price)}</td><td class="right">${money(Number(line.qty) * Number(line.price))}</td></tr>`).join('')}</tbody>
    </table>
    <div class="totals">
      <div><span>Zwischensumme</span><strong>${money(t.subtotal)}</strong></div>
      <div><span>Rabatt</span><strong>${money(t.discount)}</strong></div>
      <div><span>Gesamtbetrag</span><strong>${money(t.total)}</strong></div>
    </div>
    <p style="white-space:pre-wrap">${esc(current.note || '')}</p>
    <hr>
    <p class="muted" style="white-space:pre-wrap">${esc(s.address || '')}\n${esc(s.taxNumber ? `Steuernummer / USt-ID: ${s.taxNumber}` : '')}\n${esc(s.bank || '')}\n${esc(s.invoiceEmail ? `E-Rechnung Empfang: ${s.invoiceEmail}` : '')}\n${esc(s.taxId || 'Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.')}</p>
  `;
}

function renderCustomers() {
  $('customerCards').innerHTML = linked.customers.length
    ? linked.customers.map((c, index) => `
      <div class="customer-card">
        <div><strong>${esc(c.name || 'Ohne Name')}</strong><p>${esc(c.contact || '')}<br>${esc(c.address || '')}</p></div>
        <div class="button-row"><button data-wa="${index}" type="button">WhatsApp</button><button data-customer="${index}" type="button">Bearbeiten</button></div>
      </div>`).join('')
    : '<div class="customer-card"><div>Noch keine Kunden gespeichert.</div></div>';
  $('customerCards').querySelectorAll('[data-customer]').forEach((button) => button.addEventListener('click', () => openCustomerEditor(Number(button.dataset.customer))));
  $('customerCards').querySelectorAll('[data-wa]').forEach((button) => button.addEventListener('click', () => {
    const customer = linked.customers[Number(button.dataset.wa)];
    openWhatsApp(customer, `Hallo ${customer?.name || ''},\n\nich melde mich kurz wegen deiner Rechnung / deinem Auftrag bei HooDPlaka67.\n\nLG HP67`);
  }));
}

function renderOverview() {
  const sums = invoices.reduce((acc, invoice) => {
    const total = totals(invoice).total;
    acc.count += 1;
    if (invoice.status === 'Bezahlt') acc.paid += total;
    else if (invoice.status !== 'Storniert') acc.open += total;
    return acc;
  }, { count: 0, paid: 0, open: 0 });
  $('statCount').textContent = sums.count;
  $('statOpen').textContent = money(sums.open);
  $('statPaid').textContent = money(sums.paid);
  $('statAvg').textContent = money(sums.count ? (sums.open + sums.paid) / sums.count : 0);
  $('invoiceList').innerHTML = invoices.length
    ? invoices.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map((invoice) => {
      const overdue = isInvoiceOverdue(invoice);
      const issues = invoiceIssues(invoice);
      return `<div class="invoice-card ${overdue ? 'overdue' : ''} ${issues.length ? 'incomplete' : ''}">
        <div><strong>${esc(invoice.no)} · ${esc(invoice.customer.name || 'Kunde')}</strong><p>${esc(invoice.type)} · ${esc(invoice.status)} · ${money(totals(invoice).total)}${overdue ? ' · UEBERFAELLIG' : ''}${issues.length ? ` · ${issues.length} Hinweis(e)` : ''}</p></div>
        <div class="button-row"><button data-load="${invoice.id}" type="button">Bearbeiten</button><button data-remind="${invoice.id}" type="button">Erinnern</button><button data-paid="${invoice.id}" type="button">Bezahlt</button><button data-book="${invoice.id}" type="button">Buchen</button></div>
      </div>`;
    }).join('')
    : '<div class="invoice-card"><div>Noch keine Rechnungen gespeichert.</div></div>';
  $('invoiceList').querySelectorAll('[data-load]').forEach((button) => button.addEventListener('click', () => loadInvoice(button.dataset.load)));
  $('invoiceList').querySelectorAll('[data-book]').forEach((button) => button.addEventListener('click', () => exportToAccounting(button.dataset.book)));
  $('invoiceList').querySelectorAll('[data-paid]').forEach((button) => button.addEventListener('click', () => markInvoicePaid(button.dataset.paid)));
  $('invoiceList').querySelectorAll('[data-remind]').forEach((button) => button.addEventListener('click', () => remindInvoice(button.dataset.remind)));
}

function renderLinks() {
  $('linkOrders').textContent = linked.orders.length;
  $('linkCustomers').textContent = linked.customers.length;
  $('linkProducts').textContent = linked.products.length;
  $('linkTemplates').textContent = linked.orderTemplates.length;
}

function renderAll() {
  renderLines();
  renderTotals();
  renderPreview();
  renderCustomers();
  renderOverview();
  renderLinks();
  renderInvoiceChecks();
  renderAuditLog();
}

function normalizeInvoice(invoice) {
  const value = invoice && typeof invoice === 'object' ? invoice : {};
  return {
    ...value,
    customer: { name: '', contact: '', address: '', ...(value.customer || {}) },
    customerType: value.customerType || 'Privatkunde',
    date: value.date || iso(new Date()),
    serviceDate: value.serviceDate || value.date || iso(new Date()),
    due: value.due || value.date || iso(new Date()),
    lines: Array.isArray(value.lines) ? value.lines : [],
    history: Array.isArray(value.history) ? value.history : [],
  };
}

function invoiceIssues(invoice) {
  const issues = [];
  if (!invoice.no) issues.push('Rechnungsnummer');
  if (!invoice.date) issues.push('Ausstellungsdatum');
  if (!invoice.serviceDate) issues.push('Leistungsdatum');
  if (!invoice.customer?.name) issues.push('Kundenname');
  if (!invoice.customer?.address) issues.push('Kundenanschrift');
  if (!Array.isArray(invoice.lines) || !invoice.lines.length || invoice.lines.some((line) => !line.name || Number(line.qty || 0) <= 0)) issues.push('Positionen');
  if (!/19\s*UStG|Kleinunternehmer/i.test(`${invoice.note || ''} ${linked.settings?.taxId || ''}`)) issues.push('Kleinunternehmer-Hinweis');
  return issues;
}

function isInvoiceOverdue(invoice) {
  return !['Bezahlt', 'Storniert'].includes(invoice.status) && invoice.due && invoice.due < iso(new Date());
}

function duplicateInvoiceNumbers() {
  const values = invoices.map((invoice) => invoice.no).filter(Boolean);
  return values.length - new Set(values).size;
}

function renderInvoiceChecks() {
  const target = $('invoiceCheckList');
  if (!target) return;
  const incomplete = invoices.filter((invoice) => invoiceIssues(invoice).length);
  const settings = linked.settings || {};
  const rows = [
    [Boolean(settings.company && settings.address), 'Firma und Anschrift', settings.company && settings.address ? 'vollständig' : 'ergänzen'],
    [Boolean(settings.taxNumber), 'Steuernummer / USt-ID', settings.taxNumber ? 'vorhanden' : 'fehlt'],
    [Boolean(settings.taxId), 'Kleinunternehmer-Hinweis', settings.taxId ? 'vorhanden' : 'fehlt'],
    [Boolean(settings.invoiceEmail), 'E-Rechnungs-Empfang', settings.invoiceEmail || 'E-Mail fehlt'],
    [incomplete.length === 0, 'Unvollständige Rechnungen', String(incomplete.length)],
    [duplicateInvoiceNumbers() === 0, 'Doppelte Rechnungsnummern', String(duplicateInvoiceNumbers())],
    [true, 'Aufbewahrung', 'extern 8 Jahre sichern'],
  ];
  target.innerHTML = rows.map(([ok, label, value]) => `<div class="check-row ${ok ? 'ok' : 'warn'}"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('');
}

function recordAudit(action, invoice, detail = '') {
  const entry = {
    id: makeId(),
    time: new Date().toISOString(),
    module: 'Rechnungen',
    action,
    recordId: invoice?.id || '',
    recordNo: invoice?.no || '',
    detail,
    total: invoice ? totals(invoice).total : 0,
  };
  auditLog = [entry, ...auditLog].slice(0, 500);
  localStorage.setItem(AUDIT_KEY, JSON.stringify(auditLog));
}

function renderAuditLog() {
  const target = $('invoiceAuditList');
  if (!target) return;
  target.innerHTML = auditLog.length ? auditLog.slice(0, 20).map((entry) => `
    <div class="audit-row"><span>${esc(entry.action)} · ${esc(entry.recordNo || '-')}</span><strong>${new Date(entry.time).toLocaleString('de-DE')}</strong>${entry.detail ? `<p>${esc(entry.detail)}</p>` : ''}</div>
  `).join('') : '<div class="audit-row"><span>Noch keine protokollierten Änderungen.</span></div>';
}

function persistInvoices() {
  localStorage.setItem(INVOICE_KEY, JSON.stringify(invoices));
}

function markInvoicePaid(id) {
  const invoice = invoices.find((item) => item.id === id);
  if (!invoice) return;
  invoice.status = 'Bezahlt';
  invoice.paidAt = new Date().toISOString();
  invoice.updatedAt = new Date().toISOString();
  invoice.history = [...(invoice.history || []), { time: invoice.updatedAt, action: 'Als bezahlt markiert' }].slice(-100);
  persistInvoices();
  recordAudit('Bezahlt markiert', invoice, `Zahlungsart: ${invoice.payment || '-'}`);
  exportToAccounting(id);
  renderAll();
}

function remindInvoice(id) {
  const invoice = invoices.find((item) => item.id === id);
  if (!invoice) return;
  recordAudit('Zahlungserinnerung vorbereitet', invoice, `Fällig: ${deDate(invoice.due)}`);
  renderAuditLog();
  openWhatsApp(invoice.customer, buildMessageTemplate('reminder', invoice));
}

function saveInvoice() {
  readFormAndRender();
  const existing = invoices.findIndex((invoice) => invoice.id === current.id);
  const duplicateNo = invoices.some((invoice) => invoice.id !== current.id && invoice.no === current.no);
  if (duplicateNo) {
    alert(`Die Rechnungsnummer ${current.no} ist bereits vergeben. Bitte eine eindeutige Nummer verwenden.`);
    return;
  }
  const issues = invoiceIssues(current);
  if (issues.length && !window.confirm(`Es fehlen noch: ${issues.join(', ')}. Trotzdem als Entwurf speichern?`)) return;
  const now = new Date().toISOString();
  const action = existing >= 0 ? 'Rechnung bearbeitet' : 'Rechnung erstellt';
  const saved = {
    ...structuredClone(current),
    updatedAt: now,
    history: [...(current.history || []), { time: now, action, status: current.status, total: totals(current).total }].slice(-100),
  };
  if (existing >= 0) invoices[existing] = saved;
  else invoices.unshift(saved);
  current = structuredClone(saved);
  persistInvoices();
  recordAudit(action, saved, issues.length ? `Als Entwurf mit Hinweisen: ${issues.join(', ')}` : 'Vollständigkeitscheck ohne Hinweis');
  bumpNextNumber(saved.no);
  renderAll();
  toast('Rechnung gespeichert.');
}

function duplicateCurrent() {
  current = { ...structuredClone(current), id: makeId(), no: nextInvoiceNo(), status: 'Offen', paidAt: '', createdAt: new Date().toISOString(), history: [] };
  fillForm();
  renderAll();
}

function loadInvoice(id) {
  const invoice = invoices.find((item) => item.id === id);
  if (!invoice) return;
  current = structuredClone(normalizeInvoice(invoice));
  fillForm();
  renderAll();
  show('editor');
}

function exportToAccounting(id) {
  const invoice = invoices.find((item) => item.id === id);
  if (!invoice) return;
  const bookings = loadJson(ACCOUNTING_KEY, []);
  const existingIndex = bookings.findIndex((entry) => entry.sourceInvoiceId === invoice.id || entry.receipt === invoice.no);
  const previous = existingIndex >= 0 ? bookings[existingIndex] : null;
  const booking = {
    id: previous?.id || `invoice_${invoice.id}`,
    sourceInvoiceId: invoice.id,
    type: 'einnahme',
    date: invoice.serviceDate || invoice.date,
    amount: totals(invoice).total,
    category: invoice.lines.some((line) => /shirt|hoodie|schal|textil|windbreaker|angler/i.test(line.name)) ? 'Textil Verkauf' : 'Sonderauftrag',
    status: invoice.status === 'Bezahlt' ? 'bezahlt' : 'offen',
    description: `${invoice.type} ${invoice.no}`,
    contact: invoice.customer.name,
    receipt: invoice.no,
    payment: invoice.payment,
    taxNote: 'Kleinunternehmer § 19 UStG',
    note: invoice.note,
    createdAt: previous?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (existingIndex >= 0) bookings[existingIndex] = booking;
  else bookings.push(booking);
  localStorage.setItem(ACCOUNTING_KEY, JSON.stringify(bookings));
  recordAudit(existingIndex >= 0 ? 'Buchhaltung aktualisiert' : 'In Buchhaltung übernommen', invoice, booking.status);
  renderAuditLog();
  toast(existingIndex >= 0 ? 'Buchhaltung aktualisiert.' : 'In Buchhaltung übernommen.');
}

function legacyInvoiceMessage(invoice) {
  const t = totals(invoice);
  const lines = invoice.lines.map((line) => {
    return `- ${line.qty}x ${line.name}${line.description ? ` (${line.description})` : ''}: ${money(Number(line.qty || 0) * Number(line.price || 0))}`;
  }).join('\n');
  return `Hallo ${invoice.customer.name || ''},

hier ist deine ${invoice.type} ${invoice.no} von HooDPlaka67.

Bestellung:
${lines || '- Keine Positionen eingetragen'}

Zwischensumme: ${money(t.subtotal)}
Rabatt: ${money(t.discount)}
Gesamtbetrag: ${money(t.total)}
Zahlungsart: ${invoice.payment}
Status: ${invoice.status}
Fällig bis: ${deDate(invoice.due)}

Hinweis:
${invoice.note || 'Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.'}

Wenn alles passt, kannst du mir hier kurz bestätigen. Bei Fragen oder Änderungswünschen schreib einfach direkt.

LG
HooDPlaka67`;
}

function legacyOrderWhatsAppTemplate(order, invoice) {
  return `Hallo ${invoice.customer.name || order.customer || ''},

ich habe deine Bestellung als Vorlage in die Rechnung übernommen.

Auftrag: ${order.orderNum || '-'}
Produkt: ${order.product || '-'}
Variante: ${order.variant || '-'}
Menge: ${order.qty || 1}
Preis: ${money(orderTotal(order))}
Zahlung: ${order.pay || '-'}
Produktion: ${order.prod || '-'}
Versand/Übergabe: ${order.ship || '-'}

Die Rechnung enthält genau diese Position. Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.`;
}

function invoiceMessage(invoice) {
  return buildMessageTemplate($('messageTemplate')?.value || 'invoice', invoice, selectedCustomerOrder());
}

function buildMessageTemplate(kind, invoice, order = null) {
  const t = totals(invoice);
  const lines = invoice.lines.map((line) => {
    return `- ${line.qty}x ${line.name}${line.description ? ` (${line.description})` : ''}: ${money(Number(line.qty || 0) * Number(line.price || 0))}`;
  }).join('\n');
  const name = invoice.customer.name || order?.customer || '';
  const orderBlock = order ? `

Auftragsdaten:
Auftrag: ${order.orderNum || '-'}
Produkt: ${order.product || '-'}
Variante: ${order.variant || '-'}
Menge: ${order.qty || 1}
Zahlung: ${order.pay || '-'}
Produktion: ${order.prod || '-'}
Versand/Übergabe: ${order.ship || '-'}${order.tracking ? `
Tracking: ${order.tracking}` : ''}` : '';
  const invoiceBlock = `

${invoice.type}: ${invoice.no}
Datum: ${deDate(invoice.date)}
Leistungsdatum: ${deDate(invoice.serviceDate || invoice.date)}
Fällig bis: ${deDate(invoice.due)}

Positionen:
${lines || '- Keine Positionen eingetragen'}

Zwischensumme: ${money(t.subtotal)}
Rabatt: ${money(t.discount)}
Gesamtbetrag: ${money(t.total)}
Zahlungsart: ${invoice.payment}
Status: ${invoice.status}`;
  const taxLine = 'Hinweis: Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.';

  if (kind === 'offer') {
    return `Hallo ${name},

ich habe dir dein Angebot vorbereitet. Bitte prüfe kurz, ob Produkt, Menge, Motiv/Variante und Preis so passen.${orderBlock}${invoiceBlock}

Wenn alles stimmt, antworte bitte mit "OK" oder schick mir deine Änderungswünsche. Nach deiner Freigabe plane ich den Auftrag weiter ein.

${taxLine}

LG
HooDPlaka67`;
  }
  if (kind === 'reminder') {
    return `Hallo ${name},

kurze freundliche Erinnerung zu deiner offenen ${invoice.type} ${invoice.no}.${orderBlock}${invoiceBlock}

Sobald die Zahlung da ist, markiere ich den Auftrag als bezahlt und mache mit Produktion/Versand weiter. Falls du schon gezahlt hast, schick mir gerne kurz einen Hinweis.

${taxLine}

LG
HooDPlaka67`;
  }
  if (kind === 'done') {
    return `Hallo ${name},

dein Auftrag ist fertig beziehungsweise abgeschlossen. Hier noch einmal die komplette Zusammenfassung für dich:${orderBlock}${invoiceBlock}

Danke für deine Bestellung. Wenn alles angekommen ist und passt, freue ich mich über kurzes Feedback.

${taxLine}

LG
HooDPlaka67`;
  }
  if (kind === 'approval') {
    return `Hallo ${name},

ich brauche bitte kurz deine Freigabe, bevor ich den Auftrag final weiterbearbeite.${orderBlock}${invoiceBlock}

Bitte prüfe:
- Produkt und Menge
- Motiv/Variante/Position
- Schreibweise, Farben und Größe
- Adresse oder Übergabe

Wenn alles passt, antworte bitte mit "Freigabe OK". Änderungen kannst du mir direkt hier schreiben.

${taxLine}

LG
HooDPlaka67`;
  }
  return `Hallo ${name},

hier ist deine ${invoice.type} ${invoice.no} von HooDPlaka67.${orderBlock}${invoiceBlock}

Wenn alles passt, kannst du mir hier kurz bestätigen. Bei Fragen oder Änderungswünschen schreib einfach direkt.

${taxLine}

LG
HooDPlaka67`;
}

function orderWhatsAppTemplate(order, invoice) {
  return buildMessageTemplate('invoice', invoice, order);
}

function openWhatsApp(customer, message) {
  openSafeWhatsApp(customer?.phone || customer?.whatsapp || customer?.contact || '', message);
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
  } catch {
    // Older browsers use the textarea fallback below.
  }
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
  } catch {
    return false;
  }
}

async function openSafeWhatsApp(contact, message) {
  await copyText(message);
  if (navigator.onLine === false) {
    alert('WhatsApp Text wurde kopiert. Der Browser ist offline, die App bleibt offen.');
    return;
  }
  const phone = normalizePhone(contact);
  const base = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
  const popup = window.open(`${base}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  if (!popup) alert('WhatsApp Text wurde kopiert. Falls WhatsApp nicht aufgeht, füge ihn dort ein.');
}

function saveSettings() {
  linked.settings = {
    ...linked.settings,
    company: $('companyName').value.trim(),
    website: $('companyWebsite').value.trim(),
    address: $('companyAddress').value.trim(),
    bank: $('companyBank').value.trim(),
    taxNumber: $('taxNumber').value.trim(),
    taxId: $('taxId').value.trim(),
    invoiceEmail: $('invoiceEmail').value.trim(),
    nextNum: Number($('nextNo').value || 1),
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(linked.settings));
  renderAll();
  toast('Firmendaten gespeichert.');
}

function bumpNextNumber(no) {
  const match = String(no).match(/-(\d+)$/);
  if (!match) return;
  const used = Number(match[1]);
  if (Number(linked.settings.nextNum || 1) <= used) {
    linked.settings.nextNum = used + 1;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(linked.settings));
    $('nextNo').value = linked.settings.nextNum;
  }
}

function openCustomerEditor(index = null) {
  editingCustomerId = index;
  const customer = index === null ? {} : linked.customers[index] || {};
  $('editCustomerName').value = customer.name || '';
  $('editCustomerContact').value = customer.contact || '';
  $('editCustomerAddress').value = customer.address || '';
  $('customerDialog').showModal();
}

function saveCustomer() {
  const customer = {
    name: $('editCustomerName').value.trim(),
    contact: $('editCustomerContact').value.trim(),
    address: $('editCustomerAddress').value.trim(),
  };
  if (!customer.name) return;
  if (editingCustomerId === null) linked.customers.push(customer);
  else linked.customers[editingCustomerId] = customer;
  localStorage.setItem(CUSTOMER_KEY, JSON.stringify(linked.customers));
  $('customerDialog').close();
  fillCustomers();
  renderCustomers();
}

function exportHtml() {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(current.no)}</title><link rel="stylesheet" href="styles.css"></head><body>${$('invoicePreview').outerHTML}</body></html>`;
  download(html, `${current.no || 'rechnung'}.html`, 'text/html;charset=utf-8');
}

function exportJson() {
  download(JSON.stringify({ invoices, settings: linked.settings, auditLog, exportedAt: new Date().toISOString() }, null, 2), 'hp67-rechnungen-backup.json', 'application/json');
}

async function importJson(event) {
  const file = event.target.files[0];
  if (!file) return;
  const data = JSON.parse(await file.text());
  invoices = Array.isArray(data.invoices) ? data.invoices.map(normalizeInvoice) : [];
  if (Array.isArray(data.auditLog)) {
    auditLog = data.auditLog;
    localStorage.setItem(AUDIT_KEY, JSON.stringify(auditLog));
  }
  if (data.settings) {
    linked.settings = { ...linked.settings, ...data.settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(linked.settings));
  }
  localStorage.setItem(INVOICE_KEY, JSON.stringify(invoices));
  fillForm();
  renderAll();
}

function show(view) {
  document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.view === view));
  document.querySelectorAll('.view').forEach((section) => section.classList.remove('active'));
  $(`${view}View`).classList.add('active');
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function dedupeCustomers(customers) {
  const map = new Map();
  customers.filter((c) => c && c.name).forEach((c) => map.set(c.name.toLowerCase(), c));
  return [...map.values()];
}

function dedupeProducts(products) {
  const map = new Map();
  products.filter((p) => p && p.name && p.price).forEach((p) => map.set(`${p.name}|${p.variant}|${p.price}`, p));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

function download(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 800);
}

function toast(message) {
  console.log(`[HP67 Rechnungen] ${message}`);
}

function money(value) {
  return Number(value || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

function deDate(value) {
  if (!value) return '';
  return new Date(`${value}T12:00:00`).toLocaleDateString('de-DE');
}

function iso(date) {
  return date.toISOString().slice(0, 10);
}

function makeId() {
  return crypto.randomUUID ? crypto.randomUUID() : `hp67-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
}

function escAttr(value) {
  return esc(value).replace(/`/g, '&#096;');
}
