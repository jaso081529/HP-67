(function () {
  'use strict';

  const KEYS = {
    orders: 'hp67_order_app_v2',
    invoices: 'hp67_invoices_v1',
    accounting: 'hp67_buchhaltung_v3_mobile_fix',
    tax: 'hp67-finanzamt-hybrid-v1',
    products: 'hp67_product_price_manager_v3',
    customers: 'hp67_customers_v2',
    settings: 'hp67_settings_v2',
    tasks: 'hp67_cockpit_tasks_v1',
    backup: 'hp67_data_tools_meta_v2',
    audit: 'hp67_audit_log_v1',
  };

  const MODULE_PATHS = {
    orders: 'hp67-auftraege', invoices: 'hp67-rechnungen', accounting: 'hp67-buchhaltung',
    taxoffice: 'hp67-finanzamt', products: 'hp67-produkte', customers: 'hp67-kunden',
    flyers: 'hp67-flyer', calculator: 'hp67-rechner', cockpit: 'hp67-cockpit',
  };

  let data = {};
  let tasks = [];
  const $ = (id) => document.getElementById(id);

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    bind();
    refresh();
    $('taskDue').value = today();
  }

  function bind() {
    $('refreshButton').addEventListener('click', refresh);
    $('globalSearch').addEventListener('input', renderSearch);
    $('newTaskButton').addEventListener('click', () => $('taskForm').classList.toggle('hidden'));
    $('saveTaskButton').addEventListener('click', saveTask);
    $('taskList').addEventListener('click', handleTaskAction);
    $('alertList').addEventListener('click', handleModuleButton);
    $('searchResults').addEventListener('click', handleModuleButton);
    $('reportButton').addEventListener('click', exportDailyReport);
    $('processDocButton').addEventListener('click', exportProcessDocumentation);
    $('persistentStorageButton').addEventListener('click', requestPersistentStorage);
    $('openInvoicesButton').addEventListener('click', () => openModule('invoices'));
    $('openTaxButton').addEventListener('click', () => openModule('taxoffice'));
    $('openDataButton').addEventListener('click', () => window.HP67DataTools?.open());
    $('messageClose').addEventListener('click', () => $('messageDialog').close());
  }

  function refresh() {
    const orderState = load(KEYS.orders, {});
    data = {
      orders: Array.isArray(orderState.orders) ? orderState.orders : [],
      invoices: loadArray(KEYS.invoices),
      accounting: loadArray(KEYS.accounting),
      tax: load(KEYS.tax, { records: [] }),
      products: loadArray(KEYS.products),
      customers: loadArray(KEYS.customers),
      settings: load(KEYS.settings, {}),
      backup: load(KEYS.backup, {}),
      audit: loadArray(KEYS.audit),
    };
    tasks = loadArray(KEYS.tasks);
    renderAll();
    checkStorageStatus();
  }

  function renderAll() {
    renderStats();
    renderAlerts();
    renderTasks();
    renderSearch();
    renderReadiness();
  }

  function orderClosed(order) {
    return order.pay === 'Bezahlt' && order.prod === 'Fertig' && /verschickt|bergeben/i.test(String(order.ship || ''));
  }

  function orderTotal(order) {
    const base = Math.max(0, Number(order.qty || 1) * Number(order.price || 0) - Number(order.discount || 0));
    return round(base + base * Number(order.vat || 0) / 100);
  }

  function invoiceTotal(invoice) {
    const subtotal = (invoice.lines || []).reduce((sum, line) => sum + Number(line.qty || 0) * Number(line.price || 0), 0);
    return Math.max(0, round(subtotal - Number(invoice.discount || 0)));
  }

  function isInvoiceOpen(invoice) {
    return !['Bezahlt', 'Storniert'].includes(invoice.status);
  }

  function renderStats() {
    const openOrders = data.orders.filter((order) => !orderClosed(order) && !order.archived);
    const openInvoices = data.invoices.filter(isInvoiceOpen);
    const urgentOrders = openOrders.filter((order) => order.due && order.due <= today());
    const overdueInvoices = openInvoices.filter((invoice) => invoice.due && invoice.due < today());
    const month = today().slice(0, 7);
    const monthBookings = data.accounting.filter((entry) => String(entry.date || '').startsWith(month) && entry.status === 'bezahlt');
    const income = sum(monthBookings.filter((entry) => entry.type === 'einnahme'), 'amount');
    const expense = sum(monthBookings.filter((entry) => entry.type === 'ausgabe'), 'amount');
    const stockWarnings = data.products.filter((product) => Number(product.stock || 0) <= 3 || Number(product.ek || 0) <= 0);
    $('statUrgent').textContent = urgentOrders.length + overdueInvoices.length;
    $('statOrders').textContent = openOrders.length;
    $('statOrdersValue').textContent = money(sum(openOrders.map((order) => ({ amount: orderTotal(order) })), 'amount'));
    $('statInvoices').textContent = openInvoices.length;
    $('statInvoicesValue').textContent = money(sum(openInvoices.map((invoice) => ({ amount: invoiceTotal(invoice) })), 'amount'));
    $('statProfit').textContent = money(income - expense);
    $('statCustomers').textContent = data.customers.length;
    $('statStock').textContent = stockWarnings.length;
  }

  function buildAlerts() {
    const alerts = [];
    data.orders.filter((order) => !orderClosed(order) && !order.archived && order.due && order.due <= addDays(today(), 3))
      .sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 8).forEach((order) => {
        const overdue = order.due < today();
        alerts.push({
          level: overdue ? 'high' : 'medium', module: 'orders',
          title: `${overdue ? 'Auftrag überfällig' : 'Auftrag bald fällig'}: ${order.orderNum || 'ohne Nummer'}`,
          text: `${order.customer || 'Kunde'} · ${order.product || 'Produkt'} · ${deDate(order.due)} · ${money(orderTotal(order))}`,
        });
      });
    data.invoices.filter((invoice) => isInvoiceOpen(invoice) && invoice.due && invoice.due < today())
      .sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 8).forEach((invoice) => {
        alerts.push({ level: 'high', module: 'invoices', title: `Rechnung überfällig: ${invoice.no || 'ohne Nummer'}`, text: `${invoice.customer?.name || 'Kunde'} · fällig ${deDate(invoice.due)} · ${money(invoiceTotal(invoice))}` });
      });
    data.products.filter((product) => Number(product.stock || 0) <= 3).slice(0, 6).forEach((product) => {
      alerts.push({ level: Number(product.stock || 0) === 0 ? 'high' : 'medium', module: 'products', title: `Lager niedrig: ${product.name || product.sku || 'Produkt'}`, text: `Bestand ${Number(product.stock || 0)} · ${product.supplier || 'Lieferant fehlt'}` });
    });
    data.products.filter((product) => Number(product.ek || 0) <= 0).slice(0, 4).forEach((product) => {
      alerts.push({ level: 'medium', module: 'products', title: `Einkaufspreis fehlt: ${product.name || product.sku || 'Produkt'}`, text: 'Gewinn und Marge können noch nicht verlässlich berechnet werden.' });
    });
    const taxRecords = Array.isArray(data.tax.records) ? data.tax.records : [];
    const missingReceipts = taxRecords.filter((record) => !record.hasReceipt);
    if (missingReceipts.length) alerts.push({ level: 'high', module: 'taxoffice', title: `${missingReceipts.length} Belege fehlen`, text: `${money(sum(missingReceipts, 'amount'))} müssen geprüft oder per Eigenbeleg dokumentiert werden.` });
    const invoiceIssues = data.invoices.filter((invoice) => invoiceCheck(invoice).length);
    if (invoiceIssues.length) alerts.push({ level: 'medium', module: 'invoices', title: `${invoiceIssues.length} Rechnungen unvollständig`, text: 'Leistungsdatum, Anschrift, Positionen, Nummer oder Kleinunternehmer-Hinweis prüfen.' });
    const lastBackup = latestBackupDate();
    if (!lastBackup || daysSince(lastBackup) >= 7) alerts.push({ level: 'high', module: 'cockpit', action: 'data', title: 'Suite Backup fällig', text: lastBackup ? `Letztes Backup vor ${daysSince(lastBackup)} Tagen.` : 'Es wurde noch kein Suite-Backup registriert.' });
    if (!data.settings.invoiceEmail) alerts.push({ level: 'medium', module: 'invoices', title: 'E-Rechnungs-Empfang fehlt', text: 'Eine E-Mail-Adresse zum Empfang strukturierter E-Rechnungen in den Firmendaten hinterlegen.' });
    return alerts;
  }

  function renderAlerts() {
    const alerts = buildAlerts();
    $('alertCount').textContent = alerts.length;
    $('alertList').innerHTML = alerts.length ? alerts.map((alert) => `
      <div class="alert ${alert.level}">
        <div><strong>${esc(alert.title)}</strong><p>${esc(alert.text)}</p></div>
        <button type="button" data-module="${escAttr(alert.module)}" data-action="${escAttr(alert.action || '')}">Öffnen</button>
      </div>`).join('') : '<div class="empty">Aktuell keine dringenden Warnungen.</div>';
  }

  function saveTask() {
    const text = $('taskText').value.trim();
    if (!text) return;
    tasks.unshift({ id: makeId(), text, due: $('taskDue').value, priority: $('taskPriority').value, module: $('taskModule').value, done: false, createdAt: new Date().toISOString() });
    localStorage.setItem(KEYS.tasks, JSON.stringify(tasks));
    $('taskText').value = '';
    $('taskForm').classList.add('hidden');
    renderTasks();
  }

  function renderTasks() {
    const sorted = tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || priority(a.priority) - priority(b.priority) || String(a.due || '9999').localeCompare(String(b.due || '9999')));
    $('taskList').innerHTML = sorted.length ? sorted.map((task) => `
      <div class="task ${task.done ? 'done' : ''}" data-id="${escAttr(task.id)}">
        <div><strong>${esc(task.text)}</strong><p>${esc(task.priority || 'Normal')} · ${task.due ? deDate(task.due) : 'ohne Termin'} · ${esc(moduleLabel(task.module))}</p></div>
        <div class="task-actions"><button data-task-action="toggle" type="button">${task.done ? 'Zurück' : 'Erledigt'}</button><button data-task-action="open" type="button">Modul</button><button data-task-action="delete" type="button">Löschen</button></div>
      </div>`).join('') : '<div class="empty">Noch keine eigenen Aufgaben.</div>';
  }

  function handleTaskAction(event) {
    const button = event.target.closest('[data-task-action]');
    if (!button) return;
    const card = button.closest('[data-id]');
    const task = tasks.find((item) => item.id === card.dataset.id);
    if (!task) return;
    if (button.dataset.taskAction === 'toggle') task.done = !task.done;
    if (button.dataset.taskAction === 'delete') tasks = tasks.filter((item) => item.id !== task.id);
    if (button.dataset.taskAction === 'open') openModule(task.module);
    localStorage.setItem(KEYS.tasks, JSON.stringify(tasks));
    renderTasks();
  }

  function renderSearch() {
    if (!data.orders) return;
    const query = $('globalSearch').value.trim().toLowerCase();
    if (query.length < 2) { $('searchResults').innerHTML = '<div class="empty">Mindestens zwei Zeichen eingeben.</div>'; return; }
    const results = [];
    data.customers.forEach((item) => addSearchResult(results, query, 'Kunde', 'customers', item.name, [item.phone, item.email, item.social, item.address, item.notes, item.tag]));
    data.orders.forEach((item) => addSearchResult(results, query, 'Auftrag', 'orders', item.orderNum || item.customer, [item.customer, item.product, item.variant, item.contact, item.tracking, item.notes]));
    data.invoices.forEach((item) => addSearchResult(results, query, 'Rechnung', 'invoices', item.no || item.customer?.name, [item.customer?.name, item.customer?.address, item.status, item.payment, ...(item.lines || []).map((line) => line.name)]));
    data.products.forEach((item) => addSearchResult(results, query, 'Produkt', 'products', item.name || item.sku, [item.sku, item.category, item.supplier, item.material, item.audience, item.notes]));
    $('searchResults').innerHTML = results.length ? results.slice(0, 30).map((result) => `
      <div class="search-item"><div><strong>${esc(result.type)}: ${esc(result.title || 'Ohne Titel')}</strong><p>${esc(result.detail)}</p></div><button data-module="${escAttr(result.module)}" type="button">Öffnen</button></div>
    `).join('') : '<div class="empty">Keine Treffer gefunden.</div>';
  }

  function addSearchResult(results, query, type, module, title, values) {
    const text = [title, ...values].filter(Boolean).join(' ').toLowerCase();
    if (text.includes(query)) results.push({ type, module, title, detail: values.filter(Boolean).slice(0, 3).join(' · ') });
  }

  function invoiceCheck(invoice) {
    const issues = [];
    if (!invoice.no) issues.push('Nummer');
    if (!invoice.date) issues.push('Datum');
    if (!invoice.serviceDate) issues.push('Leistungsdatum');
    if (!invoice.customer?.name) issues.push('Kundenname');
    if (!invoice.customer?.address) issues.push('Kundenanschrift');
    if (!Array.isArray(invoice.lines) || !invoice.lines.length || invoice.lines.some((line) => !line.name || Number(line.qty || 0) <= 0)) issues.push('Positionen');
    if (!/19\s*UStG|Kleinunternehmer/i.test(`${invoice.note || ''} ${data.settings.taxId || ''}`)) issues.push('Kleinunternehmer-Hinweis');
    return issues;
  }

  function renderReadiness() {
    const duplicateInvoices = duplicateCount(data.invoices.map((invoice) => invoice.no).filter(Boolean));
    const duplicateOrders = duplicateCount(data.orders.map((order) => order.orderNum).filter(Boolean));
    const invoiceIssues = data.invoices.reduce((sumIssues, invoice) => sumIssues + (invoiceCheck(invoice).length ? 1 : 0), 0);
    const rows = [
      checkRow(Boolean(data.settings.company && data.settings.address), 'Firma und vollständige Anschrift', data.settings.company && data.settings.address ? 'vorhanden' : 'ergänzen'),
      checkRow(Boolean(data.settings.taxNumber), 'Steuernummer / Identifikation', data.settings.taxNumber ? 'vorhanden' : 'fehlt'),
      checkRow(Boolean(data.settings.invoiceEmail), 'E-Rechnungs-Empfang per E-Mail', data.settings.invoiceEmail || 'fehlt'),
      checkRow(invoiceIssues === 0, 'Rechnungen mit Pflichtfeld-Lücken', String(invoiceIssues), invoiceIssues ? 'bad' : 'ok'),
      checkRow(duplicateInvoices === 0, 'Doppelte Rechnungsnummern', String(duplicateInvoices), duplicateInvoices ? 'bad' : 'ok'),
      checkRow(duplicateOrders === 0, 'Doppelte Auftragsnummern', String(duplicateOrders), duplicateOrders ? 'warn' : 'ok'),
      checkRow(Boolean(latestBackupDate()) && daysSince(latestBackupDate()) < 7, 'Aktuelles externes Backup', latestBackupDate() ? `vor ${daysSince(latestBackupDate())} Tagen` : 'noch nie'),
      checkRow(data.audit.length > 0, 'Änderungsprotokoll', data.audit.length ? `${data.audit.length} Einträge` : 'noch leer', data.audit.length ? 'ok' : 'warn'),
    ];
    $('readinessList').innerHTML = rows.join('');
  }

  function checkRow(ok, label, value, forced) {
    const status = forced || (ok ? 'ok' : 'warn');
    return `<div class="check-item"><span class="check-dot ${status === 'ok' ? '' : status}"></span><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
  }

  function handleModuleButton(event) {
    const button = event.target.closest('[data-module]');
    if (!button) return;
    if (button.dataset.action === 'data') window.HP67DataTools?.open();
    else openModule(button.dataset.module);
  }

  function openModule(module) {
    if (!module || module === 'cockpit') return;
    if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'hp67-open-module', module }, '*');
    else location.href = `../${MODULE_PATHS[module] || MODULE_PATHS.cockpit}/index.html`;
  }

  function exportDailyReport() {
    const alerts = buildAlerts();
    const rows = [['Bereich', 'Priorität', 'Titel', 'Details', 'Stand']];
    alerts.forEach((alert) => rows.push([moduleLabel(alert.module), alert.level, alert.title, alert.text, new Date().toLocaleString('de-DE')]));
    tasks.filter((task) => !task.done).forEach((task) => rows.push([moduleLabel(task.module), task.priority, task.text, task.due ? deDate(task.due) : 'ohne Termin', new Date().toLocaleString('de-DE')]));
    download(`HP67-Tagesbericht-${today()}.csv`, `\ufeff${rows.map((row) => row.map(csvCell).join(';')).join('\n')}`, 'text/csv;charset=utf-8');
  }

  function exportProcessDocumentation() {
    const text = `HooDPlaka67 - Arbeits- und Verfahrensdokumentation\nStand: ${new Date().toLocaleString('de-DE')}\n\n1. EINSATZBEREICH\nDie HP67 Suite verwaltet Aufträge, Kunden, Produkte, Rechnungen, Buchhaltungsbuchungen, Steuerdaten und Flyer lokal im Browser.\n\n2. DATENERFASSUNG\nAufträge werden im Auftragsmodul angelegt. Rechnungen können mit Kunden, Aufträgen und Produkten verknüpft werden. Abgeschlossene Aufträge werden nach den in der App hinterlegten Regeln an Buchhaltung und Finanzamt übergeben.\n\n3. AENDERUNGEN\nRechnungen erhalten beim Speichern einen Zeitstempel und ein lokales Änderungsprotokoll. Änderungen müssen fachlich geprüft werden. Lokale Browserdaten sind kein unveränderbares Archiv.\n\n4. BELEGE\nBelege werden im Finanzamt-Modul gekennzeichnet. Fehlende Belege sind nachzureichen oder per Eigenbeleg nachvollziehbar zu dokumentieren.\n\n5. SICHERUNG\nDie Datenzentrale exportiert Modul- und Suite-Backups als JSON sowie Hauptlisten als CSV. Backups sind regelmäßig auf einem externen Datenträger oder geeigneten Archiv abzulegen. Letztes registriertes Backup: ${latestBackupDate() ? new Date(latestBackupDate()).toLocaleString('de-DE') : 'noch nie'}.\n\n6. AUFBEWAHRUNG\nAusgestellte und empfangene Rechnungen müssen nach den geltenden gesetzlichen Fristen extern aufbewahrt werden. Die App allein ersetzt kein GoBD-konformes, revisionssicheres Archiv.\n\n7. VERANTWORTUNG\nVerantwortlich für Vollständigkeit, sachliche Richtigkeit, externe Aufbewahrung und Steuerabgabe ist der Betreiber. Vor Abgabe sind Exporte und Belege zu prüfen.\n`;
    download(`HP67-Verfahrensdokumentation-${today()}.txt`, text, 'text/plain;charset=utf-8');
  }

  async function requestPersistentStorage() {
    if (!navigator.storage?.persist) { showMessage('Nicht unterstützt', 'Dieser Browser bietet keine Funktion für dauerhaften lokalen Speicher. Regelmäßige externe Backups bleiben notwendig.'); return; }
    const granted = await navigator.storage.persist();
    showMessage('Lokaler Speicher', granted ? 'Der Browser hat dauerhaften lokalen Speicher gewährt. Externe Backups bleiben trotzdem notwendig.' : 'Dauerhafter Speicher wurde nicht gewährt. Bitte regelmäßig Suite-Backups exportieren.');
    checkStorageStatus();
  }

  async function checkStorageStatus() {
    try {
      const estimate = await navigator.storage?.estimate?.();
      const persisted = await navigator.storage?.persisted?.();
      $('storageStatus').textContent = `Lokaler Speicher: ${formatBytes(estimate?.usage || 0)} belegt${persisted ? ' · dauerhaft geschützt' : ' · kann vom Browser bereinigt werden'}.`;
    } catch { $('storageStatus').textContent = 'Speicherstatus konnte nicht gelesen werden.'; }
  }

  function showMessage(title, text) {
    $('messageTitle').textContent = title;
    $('messageText').textContent = text;
    $('messageDialog').showModal();
  }

  function latestBackupDate() {
    const dates = Object.values(data.backup || {}).flatMap((item) => [item?.lastSuiteBackup, item?.lastModuleBackup]).filter(Boolean).sort();
    return dates.at(-1) || null;
  }

  function daysSince(value) { return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000)); }
  function duplicateCount(values) { return values.length - new Set(values).size; }
  function priority(value) { return value === 'Hoch' ? 0 : value === 'Normal' ? 1 : 2; }
  function moduleLabel(value) { return ({ orders: 'Aufträge', invoices: 'Rechnungen', accounting: 'Buchhaltung', taxoffice: 'Finanzamt', products: 'Produkte', customers: 'Kunden', flyers: 'Flyer', calculator: 'Rechner', cockpit: 'Cockpit' })[value] || value; }
  function load(key, fallback) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
  function loadArray(key) { const value = load(key, []); return Array.isArray(value) ? value : []; }
  function sum(items, key) { return round(items.reduce((total, item) => total + Number(item?.[key] || 0), 0)); }
  function round(value) { return Math.round(Number(value || 0) * 100) / 100; }
  function today() { return new Date().toISOString().slice(0, 10); }
  function addDays(value, count) { const date = new Date(`${value}T12:00:00`); date.setDate(date.getDate() + count); return date.toISOString().slice(0, 10); }
  function deDate(value) { return value ? new Date(`${value}T12:00:00`).toLocaleDateString('de-DE') : ''; }
  function money(value) { return Number(value || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }
  function makeId() { return crypto.randomUUID ? crypto.randomUUID() : `task-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
  function csvCell(value) { return `"${String(value ?? '').replaceAll('"', '""')}"`; }
  function formatBytes(bytes) { return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`; }
  function download(name, content, type) { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement('a'); link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char])); }
  function escAttr(value) { return esc(value).replace(/`/g, '&#096;'); }
})();
