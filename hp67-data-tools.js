(function () {
  'use strict';

  const VERSION = 2;
  const META_KEY = 'hp67_data_tools_meta_v2';
  const SNAPSHOT_KEY = 'hp67_data_tools_last_import_v2';
  const CALCULATOR_HISTORY_KEY = 'hp67_calculator_history_v1';

  const configs = {
    cockpit: {
      title: 'Cockpit',
      match: 'hp67-cockpit',
      keys: [
        'hp67_cockpit_tasks_v1', 'hp67_order_app_v2', 'hp67_invoices_v1',
        'hp67_buchhaltung_v3_mobile_fix', 'hp67-finanzamt-hybrid-v1',
        'hp67_product_price_manager_v3', 'hp67_customers_v2',
        'hp67_settings_v2', 'hp67_audit_log_v1',
      ],
      primaryKey: 'hp67_cockpit_tasks_v1',
      required: ['text'],
    },
    orders: {
      title: 'Aufträge',
      match: 'hp67-auftraege',
      keys: [
        'hp67_order_app_v2', 'hp67_checks_v2', 'hp67_settings_v2',
        'hp67_customers_v2', 'hp67_templates_v2', 'hp67_custom_checks',
        'hp67_daily_helper_v1', 'hp67_invoices_v1',
        'hp67_buchhaltung_v3_mobile_fix', 'hp67-finanzamt-hybrid-v1',
      ],
      primaryKey: 'hp67_order_app_v2',
      recordPath: ['orders'],
      required: ['customer', 'product'],
    },
    accounting: {
      title: 'Buchhaltung',
      match: 'hp67-buchhaltung',
      keys: ['hp67_buchhaltung_v3_mobile_fix'],
      primaryKey: 'hp67_buchhaltung_v3_mobile_fix',
      required: ['date', 'amount', 'description'],
    },
    calculator: {
      title: 'Aufkleber Rechner',
      match: 'hp67-rechner',
      keys: [CALCULATOR_HISTORY_KEY],
      primaryKey: CALCULATOR_HISTORY_KEY,
      required: ['format', 'quantity', 'total'],
    },
    products: {
      title: 'Produkte',
      match: 'hp67-produkte',
      keys: ['hp67_product_price_manager_v3', 'hp67_templates_v2'],
      primaryKey: 'hp67_product_price_manager_v3',
      required: ['name'],
    },
    taxoffice: {
      title: 'Finanzamt',
      match: 'hp67-finanzamt',
      keys: ['hp67-finanzamt-hybrid-v1', 'hp67_buchhaltung_v3_mobile_fix', 'hp67_order_app_v2'],
      primaryKey: 'hp67-finanzamt-hybrid-v1',
      recordPath: ['records'],
      required: ['date', 'amount', 'description'],
    },
    invoices: {
      title: 'Rechnungen',
      match: 'hp67-rechnungen',
      keys: ['hp67_invoices_v1', 'hp67_settings_v2', 'hp67_customers_v2', 'hp67_product_price_manager_v3', 'hp67_audit_log_v1'],
      primaryKey: 'hp67_invoices_v1',
      required: ['no', 'date'],
    },
    customers: {
      title: 'Kunden',
      match: 'hp67-kunden',
      keys: ['hp67_customers_v2', 'hp67_order_app_v2', 'hp67_invoices_v1'],
      primaryKey: 'hp67_customers_v2',
      required: ['name'],
    },
    flyers: {
      title: 'Flyer',
      match: 'hp67-flyer',
      keys: ['hp67_flyer_module_v1', 'hp67_customers_v2'],
      primaryKey: 'hp67_flyer_module_v1',
      required: ['title'],
      omitCsv: ['dataUrl'],
    },
  };

  const moduleId = Object.keys(configs).find((id) => location.pathname.includes(configs[id].match));
  if (!moduleId) return;
  const config = configs[moduleId];

  const parse = (value, fallback = null) => {
    try { return value == null ? fallback : JSON.parse(value); } catch { return fallback; }
  };

  function storedValue(key) {
    const raw = localStorage.getItem(key);
    if (raw == null) return undefined;
    try { return JSON.parse(raw); } catch { return raw; }
  }

  function getAtPath(value, path = []) {
    return path.reduce((current, key) => current && current[key], value);
  }

  function setAtPath(value, path, records) {
    if (!path || !path.length) return records;
    const root = value && typeof value === 'object' && !Array.isArray(value) ? structuredClone(value) : {};
    let current = root;
    path.forEach((part, index) => {
      if (index === path.length - 1) current[part] = records;
      else {
        current[part] = current[part] && typeof current[part] === 'object' ? current[part] : {};
        current = current[part];
      }
    });
    return root;
  }

  function moduleRecords() {
    const value = storedValue(config.primaryKey);
    const records = getAtPath(value, config.recordPath || []);
    return Array.isArray(records) ? records : [];
  }

  function hp67Keys() {
    const keys = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && /^hp67(?:_|-)/i.test(key) && ![META_KEY, SNAPSHOT_KEY].includes(key)) keys.push(key);
    }
    return [...new Set(keys)].sort();
  }

  function collectData(keys) {
    const data = {};
    keys.forEach((key) => {
      const value = storedValue(key);
      if (value !== undefined) data[key] = value;
    });
    return data;
  }

  function bytesUsed(keys = hp67Keys()) {
    return keys.reduce((sum, key) => {
      const value = localStorage.getItem(key) || '';
      return sum + (key.length + value.length) * 2;
    }, 0);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  function dateStamp() {
    return new Date().toISOString().slice(0, 10);
  }

  function fileSlug(value) {
    return String(value || 'hp67').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function downloadFile(name, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function readMeta() {
    return parse(localStorage.getItem(META_KEY), {}) || {};
  }

  function writeMeta(type) {
    const meta = readMeta();
    meta[moduleId] = { ...(meta[moduleId] || {}), [type]: new Date().toISOString() };
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  }

  function createBackup(kind) {
    if (moduleId === 'calculator') captureCalculator();
    const keys = kind === 'suite' ? hp67Keys() : config.keys;
    const payload = {
      format: 'hp67-data-backup',
      version: VERSION,
      kind,
      module: moduleId,
      moduleTitle: config.title,
      exportedAt: new Date().toISOString(),
      data: collectData(keys),
    };
    const name = kind === 'suite'
      ? `HooDPlaka67-Suite-Backup-${dateStamp()}.json`
      : `HP67-${fileSlug(config.title)}-Backup-${dateStamp()}.json`;
    downloadFile(name, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    writeMeta(kind === 'suite' ? 'lastSuiteBackup' : 'lastModuleBackup');
    showMessage(`${kind === 'suite' ? 'Suite' : config.title}-Backup wurde erstellt.`);
    renderDialog();
  }

  function flattenRows(records) {
    return records.map((record) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return { value: record };
      const row = {};
      Object.entries(record).forEach(([key, value]) => {
        if ((config.omitCsv || []).includes(key)) return;
        row[key] = value && typeof value === 'object' ? JSON.stringify(value) : value;
      });
      return row;
    });
  }

  function csvCell(value) {
    return `"${String(value ?? '').replaceAll('"', '""')}"`;
  }

  function exportCsv() {
    if (moduleId === 'calculator') captureCalculator();
    const rows = flattenRows(moduleRecords());
    if (!rows.length) {
      showMessage('Noch keine Datensätze für den CSV Export vorhanden.');
      return;
    }
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    const csv = [columns, ...rows.map((row) => columns.map((column) => row[column] ?? ''))]
      .map((row) => row.map(csvCell).join(';')).join('\n');
    downloadFile(`HP67-${fileSlug(config.title)}-${dateStamp()}.csv`, `\ufeff${csv}`, 'text/csv;charset=utf-8');
    writeMeta('lastCsvExport');
    showMessage(`${rows.length} Datensätze als CSV exportiert.`);
    renderDialog();
  }

  function parseCsv(text) {
    const firstLine = text.split(/\r?\n/, 1)[0] || '';
    const delimiter = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (quoted) {
        if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
        else if (char === '"') quoted = false;
        else field += char;
      } else if (char === '"') quoted = true;
      else if (char === delimiter) { row.push(field); field = ''; }
      else if (char === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
      else field += char;
    }
    if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
    const headers = (rows.shift() || []).map((value) => value.replace(/^\ufeff/, '').trim());
    return rows.filter((items) => items.some((value) => value !== '')).map((items) => {
      const result = {};
      headers.forEach((header, index) => { result[header] = parseCsvValue(items[index] ?? ''); });
      return result;
    });
  }

  function parseCsvValue(value) {
    const trimmed = String(value).trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try { return JSON.parse(trimmed); } catch { return value; }
    }
    if (/^-?\d+(?:[.,]\d+)?$/.test(trimmed)) return Number(trimmed.replace(',', '.'));
    if (trimmed === 'true' || trimmed === 'false') return trimmed === 'true';
    return value;
  }

  function identity(item) {
    if (!item || typeof item !== 'object') return JSON.stringify(item);
    const direct = item.id || item.uuid || item.orderNum || item.no || item.sku;
    if (direct) return String(direct);
    return [item.name, item.date, item.amount, item.title, item.customer].map((value) => {
      return typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
    }).join('|');
  }

  function mergeArrays(current, incoming) {
    const map = new Map();
    current.forEach((item) => map.set(identity(item), item));
    incoming.forEach((item) => map.set(identity(item), item));
    return [...map.values()];
  }

  function mergeValues(current, incoming) {
    if (Array.isArray(current) && Array.isArray(incoming)) return mergeArrays(current, incoming);
    if (current && incoming && typeof current === 'object' && typeof incoming === 'object'
      && !Array.isArray(current) && !Array.isArray(incoming)) {
      const merged = { ...current };
      Object.entries(incoming).forEach(([key, value]) => {
        merged[key] = key in merged ? mergeValues(merged[key], value) : value;
      });
      return merged;
    }
    return incoming;
  }

  function legacyPayload(data) {
    if (data && data.format === 'hp67-data-backup' && data.data && typeof data.data === 'object') return data.data;
    if (Array.isArray(data)) return { [config.primaryKey]: data };
    if (!data || typeof data !== 'object') throw new Error('Keine lesbaren HP67 Daten gefunden.');
    if (moduleId === 'orders') {
      const mapped = {};
      if (data.state) mapped.hp67_order_app_v2 = data.state;
      if (data.customers) mapped.hp67_customers_v2 = data.customers;
      if (data.templates) mapped.hp67_templates_v2 = data.templates;
      if (data.settings) mapped.hp67_settings_v2 = data.settings;
      if (Object.keys(mapped).length) return mapped;
    }
    if (moduleId === 'accounting' && Array.isArray(data.bookings)) return { [config.primaryKey]: data.bookings };
    if (moduleId === 'products' && Array.isArray(data.products || data.items)) return { [config.primaryKey]: data.products || data.items };
    if (moduleId === 'invoices' && Array.isArray(data.invoices)) {
      const mapped = { [config.primaryKey]: data.invoices };
      if (data.settings) mapped.hp67_settings_v2 = data.settings;
      return mapped;
    }
    if (moduleId === 'customers' && Array.isArray(data.customers)) return { [config.primaryKey]: data.customers };
    if (moduleId === 'flyers' && Array.isArray(data.flyers)) return { [config.primaryKey]: data.flyers };
    if (moduleId === 'calculator' && Array.isArray(data.history)) return { [config.primaryKey]: data.history };
    if (moduleId === 'taxoffice' && Array.isArray(data.records)) return { [config.primaryKey]: data };
    if (Object.keys(data).some((key) => /^hp67(?:_|-)/i.test(key))) return data;
    throw new Error('Die Datei passt nicht zu diesem Modul.');
  }

  function saveSafetySnapshot(keys) {
    const snapshot = { createdAt: new Date().toISOString(), module: moduleId, raw: {} };
    keys.forEach((key) => { snapshot.raw[key] = localStorage.getItem(key); });
    try {
      sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
      return true;
    } catch {
      downloadFile(`HP67-Sicherheitskopie-vor-Import-${dateStamp()}.json`, JSON.stringify({
        format: 'hp67-data-backup', version: VERSION, kind: 'safety', module: moduleId,
        exportedAt: snapshot.createdAt,
        data: Object.fromEntries(keys.map((key) => [key, storedValue(key)]).filter(([, value]) => value !== undefined)),
      }, null, 2), 'application/json;charset=utf-8');
      return false;
    }
  }

  async function importFile(file) {
    if (!file) return;
    const mode = document.getElementById('hpdt-import-mode').value;
    try {
      let incoming;
      if (/\.csv$/i.test(file.name)) {
        const records = parseCsv(await file.text());
        const current = storedValue(config.primaryKey);
        incoming = { [config.primaryKey]: setAtPath(current, config.recordPath || [], records) };
      } else {
        incoming = legacyPayload(JSON.parse(await file.text()));
      }
      const entries = Object.entries(incoming).filter(([key]) => /^hp67(?:_|-)/i.test(key));
      if (!entries.length) throw new Error('Keine passenden HP67 Datensätze in der Datei.');
      if (mode === 'replace' && !window.confirm('Vorhandene Daten der betroffenen Bereiche wirklich ersetzen? Eine Sicherheitskopie wird vorher erstellt.')) return;
      saveSafetySnapshot(entries.map(([key]) => key));
      entries.forEach(([key, value]) => {
        const current = storedValue(key);
        const next = mode === 'merge' && current !== undefined ? mergeValues(current, value) : value;
        localStorage.setItem(key, typeof next === 'string' ? next : JSON.stringify(next));
      });
      writeMeta('lastImport');
      showMessage(`${entries.length} Datenbereiche importiert. Das Modul wird neu geladen.`);
      setTimeout(() => location.reload(), 900);
    } catch (error) {
      showMessage(`Import nicht ausgeführt: ${error.message || 'Datei konnte nicht gelesen werden.'}`, true);
    } finally {
      const input = document.getElementById('hpdt-import-file');
      if (input) input.value = '';
    }
  }

  function undoImport() {
    const snapshot = parse(sessionStorage.getItem(SNAPSHOT_KEY), null);
    if (!snapshot || !snapshot.raw) {
      showMessage('In dieser Sitzung ist keine Import-Sicherheitskopie vorhanden.');
      return;
    }
    if (!window.confirm('Letzten Import rückgängig machen und vorherige Daten wiederherstellen?')) return;
    Object.entries(snapshot.raw).forEach(([key, raw]) => {
      if (raw == null) localStorage.removeItem(key);
      else localStorage.setItem(key, raw);
    });
    sessionStorage.removeItem(SNAPSHOT_KEY);
    showMessage('Vorheriger Datenstand wurde wiederhergestellt. Das Modul wird neu geladen.');
    setTimeout(() => location.reload(), 800);
  }

  function dataHealth() {
    const records = moduleRecords();
    const ids = records.map(identity).filter(Boolean);
    const duplicates = ids.length - new Set(ids).size;
    const missing = records.filter((record) => config.required.some((key) => {
      const value = record && record[key];
      return value == null || value === '';
    })).length;
    const invalidKeys = config.keys.filter((key) => {
      const raw = localStorage.getItem(key);
      if (raw == null) return false;
      try { JSON.parse(raw); return false; } catch { return true; }
    });
    return { duplicates, invalidKeys, missing, records };
  }

  function checkRowsHtml() {
    const health = dataHealth();
    const keyCount = config.keys.filter((key) => localStorage.getItem(key) != null).length;
    return [
      ['Datenbereiche vorhanden', `${keyCount} / ${config.keys.length}`, keyCount ? 'ok' : 'warn'],
      ['Ungültige JSON Speicherwerte', String(health.invalidKeys.length), health.invalidKeys.length ? 'warn' : 'ok'],
      ['Doppelte IDs / Nummern', String(health.duplicates), health.duplicates ? 'warn' : 'ok'],
      ['Einträge mit Pflichtfeld-Lücken', String(health.missing), health.missing ? 'warn' : 'ok'],
    ].map(([label, value, status]) => `<div class="hpdt-check"><span>${escapeHtml(label)}</span><strong class="${status}">${escapeHtml(value)}</strong></div>`).join('');
  }

  function calculatorHistoryHtml() {
    if (moduleId !== 'calculator') return '';
    const list = moduleRecords().slice(0, 5);
    return `<section class="hpdt-section"><h3>Letzte Angebote</h3><p>Die letzten Berechnungen werden automatisch lokal gespeichert.</p><div class="hpdt-history">${list.length ? list.map((item) => `
      <div class="hpdt-history-item"><span><strong>${escapeHtml(item.format)} · ${escapeHtml(item.material)}</strong><br>${escapeHtml(item.quantity)} Stück · ${escapeHtml(new Date(item.createdAt).toLocaleString('de-DE'))}</span><strong>${escapeHtml(item.total)}</strong></div>
    `).join('') : '<div class="hpdt-history-item"><span>Noch keine Berechnung gespeichert.</span></div>'}</div></section>`;
  }

  function renderDialog() {
    const dialog = document.getElementById('hp67-data-tools-dialog');
    if (!dialog) return;
    const records = moduleRecords();
    const meta = readMeta()[moduleId] || {};
    const lastBackup = meta.lastModuleBackup || meta.lastSuiteBackup;
    document.getElementById('hpdt-record-count').textContent = records.length.toLocaleString('de-DE');
    document.getElementById('hpdt-key-count').textContent = String(config.keys.filter((key) => localStorage.getItem(key) != null).length);
    document.getElementById('hpdt-storage').textContent = formatBytes(bytesUsed());
    document.getElementById('hpdt-last-backup').textContent = lastBackup ? new Date(lastBackup).toLocaleDateString('de-DE') : 'Noch nie';
    document.getElementById('hpdt-check-list').innerHTML = checkRowsHtml();
    document.getElementById('hpdt-undo').disabled = !sessionStorage.getItem(SNAPSHOT_KEY);
    const oldHistory = document.getElementById('hpdt-calculator-history');
    if (oldHistory) oldHistory.remove();
    if (moduleId === 'calculator') {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = calculatorHistoryHtml();
      const historySection = wrapper.firstElementChild;
      historySection.id = 'hpdt-calculator-history';
      document.getElementById('hpdt-check-section').before(historySection);
    }
  }

  function showMessage(message, isError = false) {
    const box = document.getElementById('hpdt-message');
    if (!box) return;
    box.textContent = message;
    box.style.borderColor = isError ? 'rgba(229, 9, 20, .55)' : '';
    box.style.background = isError ? 'rgba(229, 9, 20, .12)' : '';
    box.classList.add('show');
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
    }[char]));
  }

  function captureCalculator() {
    if (moduleId !== 'calculator') return;
    const total = document.querySelector('.price-main')?.textContent?.trim();
    const quantity = Number(document.getElementById('qty')?.value || 0);
    if (!total || quantity < 1) return;
    const item = {
      id: `calc-${Date.now()}`,
      format: document.getElementById('format')?.selectedOptions?.[0]?.textContent?.trim() || '',
      formatKey: document.getElementById('format')?.value || '',
      material: document.querySelector('.toggle-btn.mat.active')?.dataset?.mat || '',
      quantity,
      laminat: document.getElementById('laminat-toggle')?.classList.contains('on') || false,
      schnitt: document.getElementById('schnitt-toggle')?.classList.contains('on') || false,
      total,
      unitPrice: document.querySelector('.price-unit')?.textContent?.trim() || '',
      createdAt: new Date().toISOString(),
    };
    const history = storedValue(CALCULATOR_HISTORY_KEY);
    const list = Array.isArray(history) ? history : [];
    const signature = [item.formatKey, item.material, item.quantity, item.laminat, item.schnitt, item.total].join('|');
    const previous = list[0];
    const previousSignature = previous && [previous.formatKey, previous.material, previous.quantity, previous.laminat, previous.schnitt, previous.total].join('|');
    if (signature === previousSignature && Date.now() - new Date(previous.createdAt).getTime() < 60000) return;
    localStorage.setItem(CALCULATOR_HISTORY_KEY, JSON.stringify([item, ...list].slice(0, 100)));
  }

  function initCalculatorHistory() {
    if (moduleId !== 'calculator') return;
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(captureCalculator, 450);
    };
    document.addEventListener('input', schedule);
    document.addEventListener('change', schedule);
    document.addEventListener('click', schedule);
    setTimeout(captureCalculator, 700);
  }

  function createUi() {
    const launcher = document.createElement('button');
    launcher.id = 'hp67-data-tools-launcher';
    launcher.type = 'button';
    launcher.textContent = 'Daten';
    launcher.title = 'Backup, Import, Export und Datencheck';

    const dialog = document.createElement('dialog');
    dialog.id = 'hp67-data-tools-dialog';
    dialog.innerHTML = `
      <div class="hpdt-shell">
        <header class="hpdt-head">
          <div><strong>${escapeHtml(config.title)} Datenzentrale</strong><span>Backup, Import, CSV und Datenprüfung</span></div>
          <button class="hpdt-close" id="hpdt-close" type="button" aria-label="Schliessen">×</button>
        </header>
        <div class="hpdt-content">
          <div class="hpdt-stats">
            <div class="hpdt-stat"><span>Datensätze</span><strong id="hpdt-record-count">0</strong></div>
            <div class="hpdt-stat"><span>Datenbereiche</span><strong id="hpdt-key-count">0</strong></div>
            <div class="hpdt-stat"><span>Speicher</span><strong id="hpdt-storage">0 KB</strong></div>
            <div class="hpdt-stat"><span>Letztes Backup</span><strong id="hpdt-last-backup">Noch nie</strong></div>
          </div>
          <div class="hpdt-message" id="hpdt-message"></div>
          <section class="hpdt-section">
            <h3>Export und Sicherung</h3>
            <p>Modul einzeln sichern, alle verbundenen Suite-Daten sichern oder die Hauptliste als Excel-kompatible CSV exportieren.</p>
            <div class="hpdt-actions">
              <button class="hpdt-button hpdt-primary" id="hpdt-export-module" type="button">Modul Backup JSON</button>
              <button class="hpdt-button" id="hpdt-export-suite" type="button">Komplette Suite JSON</button>
              <button class="hpdt-button" id="hpdt-export-csv" type="button">Hauptliste CSV</button>
              <button class="hpdt-button" id="hpdt-copy-summary" type="button">Datenstatus kopieren</button>
            </div>
          </section>
          <section class="hpdt-section">
            <h3>Import und Wiederherstellung</h3>
            <p>Neue Daten können zusammengeführt oder bewusst ersetzt werden. Vorher entsteht automatisch eine Sicherheitskopie.</p>
            <div class="hpdt-import-row">
              <select class="hpdt-select" id="hpdt-import-mode" aria-label="Importmodus">
                <option value="merge">Zusammenführen</option>
                <option value="replace">Betroffene Daten ersetzen</option>
              </select>
              <label class="hpdt-file-label">JSON oder CSV importieren<input id="hpdt-import-file" type="file" accept=".json,.csv,application/json,text/csv"></label>
            </div>
            <div class="hpdt-actions" style="margin-top:8px">
              <button class="hpdt-button hpdt-safe" id="hpdt-undo" type="button">Letzten Import rückgängig</button>
              <button class="hpdt-button" id="hpdt-refresh" type="button">Daten neu einlesen</button>
            </div>
          </section>
          <section class="hpdt-section" id="hpdt-check-section">
            <h3>Datencheck</h3>
            <p>Prüft lokale Speicherwerte, doppelte Kennungen und wichtige Pflichtfelder.</p>
            <div class="hpdt-check-list" id="hpdt-check-list"></div>
          </section>
        </div>
      </div>`;

    document.body.append(launcher, dialog);
    launcher.addEventListener('click', openDialog);
    document.getElementById('hpdt-close').addEventListener('click', () => dialog.close());
    document.getElementById('hpdt-export-module').addEventListener('click', () => createBackup('module'));
    document.getElementById('hpdt-export-suite').addEventListener('click', () => createBackup('suite'));
    document.getElementById('hpdt-export-csv').addEventListener('click', exportCsv);
    document.getElementById('hpdt-import-file').addEventListener('change', (event) => importFile(event.target.files[0]));
    document.getElementById('hpdt-undo').addEventListener('click', undoImport);
    document.getElementById('hpdt-refresh').addEventListener('click', () => location.reload());
    document.getElementById('hpdt-copy-summary').addEventListener('click', copySummary);
    dialog.addEventListener('click', (event) => {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }

  async function copySummary() {
    const health = dataHealth();
    const text = [
      `HP67 Datenstatus: ${config.title}`,
      `Datensätze: ${health.records.length}`,
      `Speicher: ${formatBytes(bytesUsed())}`,
      `Doppelte IDs/Nummern: ${health.duplicates}`,
      `Pflichtfeld-Lücken: ${health.missing}`,
      `Ungültige Speicherwerte: ${health.invalidKeys.length}`,
      `Stand: ${new Date().toLocaleString('de-DE')}`,
    ].join('\n');
    try { await navigator.clipboard.writeText(text); showMessage('Datenstatus wurde kopiert.'); }
    catch { showMessage(text); }
  }

  function openDialog() {
    const dialog = document.getElementById('hp67-data-tools-dialog');
    renderDialog();
    const message = document.getElementById('hpdt-message');
    message.classList.remove('show');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function init() {
    createUi();
    initCalculatorHistory();
    window.HP67DataTools = {
      open: openDialog,
      exportModule: () => createBackup('module'),
      exportSuite: () => createBackup('suite'),
      exportCsv,
      health: dataHealth,
    };
    window.parent?.postMessage({ type: 'hp67-data-tools-ready', module: moduleId }, '*');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
