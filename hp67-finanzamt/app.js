const STORAGE_KEY = 'hp67-finanzamt-hybrid-v1';

const CHANNELS = [
  'Shopify',
  'TikTok Shop',
  'PayPal',
  'Bank',
  'Barverkauf',
  'Karte',
  'Sonstiges / Eigenbeleg',
];

const CATEGORIES = {
  income: [
    'Verkauf Waren / Dienstleistungen',
    'Shopify Verkauf',
    'TikTok Shop Verkauf',
    'PayPal Zahlung',
    'Barverkauf',
    'Sonstige Betriebseinnahme',
    'Privateinlage (nicht Umsatz)',
  ],
  expense: [
    'Wareneinkauf Textilien',
    'Aufklebermaterial / Folie',
    'Tinte / Druckerzubehör',
    'Porto / Versand',
    'Shopify / App Gebühren',
    'TikTok / Zahlungsgebühren',
    'PayPal Gebühren',
    'Werbung / Marketing',
    'Bürobedarf / Software',
    'Verpackung',
    'Eigenbeleg (ohne Beleg)',
    'Sonstige Betriebsausgabe',
    'Privatentnahme (nicht Ausgabe)',
  ],
};

const CHECKLIST = [
  'ELSTER Konto aktiv und Zertifikatsdatei vorhanden',
  'Steuernummer und Finanzamt eingetragen',
  'Nur echte Geschäftsbuchungen erfasst',
  'Private Verkäufe nicht mit HooDPlaka67 vermischt',
  'Einnahmen und Ausgaben brutto geführt',
  'Fehlende Belege geprüft oder Eigenbeleg erstellt',
  'CSV Jahresübersicht für EUER exportiert',
  'Anlage G und EUER vorbereitet',
  'Übermittlungsprotokoll gespeichert',
  'JSON Backup gesichert',
];

const DOCS = [
  {
    id: 'ku',
    label: 'Kleinunternehmer Hinweise',
    content: `KLEINUNTERNEHMER HINWEISE § 19 UStG

Wichtige Schwellenwerte laut deinen Vorlagen:
- Vorjahresumsatz bis 25.000 €
- Laufendes Jahr bis 100.000 €

Für HooDPlaka67 gilt:
- Keine Umsatzsteuer auf Rechnungen ausweisen
- Einnahmen und Ausgaben brutto führen
- Nur betriebliche Vorgänge erfassen
- Private Verkäufe und private Einkäufe sauber trennen`,
  },
  {
    id: 'elster',
    label: 'ELSTER Schritt für Schritt',
    content: `ELSTER SCHRITT FUER SCHRITT

1. Bei www.elster.de einloggen oder Zertifikat vorbereiten.
2. Einkommensteuererklärung und Anlage EUER für das Steuerjahr wählen.
3. Zahlen aus deiner Jahresübersicht übertragen.
4. Betriebseinnahmen und Betriebsausgaben brutto eintragen.
5. Gewinn prüfen, absenden und Übermittlungsprotokoll sichern.`,
  },
  {
    id: 'scan',
    label: 'Beleg Scan Anleitung',
    content: `BELEG SCAN ANLEITUNG

- Beleg flach und gut beleuchtet fotografieren oder scannen
- Datum, Betrag und Leistender müssen lesbar sein
- PDF oder Bilddatei sinnvoll benennen
- Thermobelege möglichst sofort digitalisieren
- Fehlende Belege per Eigenbeleg dokumentieren`,
  },
  {
    id: 'eigenbeleg',
    label: 'Eigenbeleg Vorlage',
    content: `EIGENBELEG VORLAGE

Datum:
Betrag brutto:
Zahlungsart:
Empfänger / Lieferant:
Grund der Ausgabe:
Warum fehlt der Originalbeleg:
Betrieblicher Zweck:
Unterschrift / Datum:`,
  },
  {
    id: 'warn',
    label: 'Nicht reinfallen Checkliste',
    content: `NICHT REINFALLEN CHECKLISTE

- Keine privaten Ausgaben als Betriebsausgabe buchen
- Keine privaten Verkäufe als Shop-Umsatz ausweisen
- Keine Umsatzsteuer ausweisen, wenn § 19 greift
- Fehlende Belege nicht vergessen
- Fristen und Backups im Blick behalten`,
  },
  {
    id: 'sources',
    label: 'Quellen und Pflichten',
    content: `QUELLEN UND PFLICHTEN

- Die App ersetzt keine ELSTER-Abgabe
- Belege aufbewahren und bei Bedarf nachreichen
- Regelmäßige JSON Backups machen
- Bei Unsicherheit direkt beim Finanzamt nachfragen`,
  },
];

function currentTaxYear() {
  return String(new Date().getFullYear());
}

const defaultState = {
  settings: {
    year: currentTaxYear(),
    business: 'HooDPlaka67',
    owner: 'Jason Schleret',
    taxOffice: 'Finanzamt Kaiserslautern / Neustadt prüfen',
    taxNo: '',
    taxId: '',
    note: 'Kleinunternehmer nach § 19 UStG, MwSt. wird nicht ausgewiesen.',
  },
  records: [],
  checks: {},
};

let state = loadState();
let editId = null;

const el = {};

document.addEventListener('DOMContentLoaded', () => {
  bindElements();
  initTabs();
  initQuickActions();
  initForm();
  initFilters();
  initExports();
  initDocs();
  initSettings();
  renderAll();
});

function bindElements() {
  [
    'bookingForm', 'entryDate', 'entryType', 'entryAmount', 'entryBusinessPct',
    'entryChannel', 'entryCategory', 'entryInvoiceNo', 'entryParty', 'entryReceiptFile',
    'entryReceiptLabel', 'entryDescription', 'entryNote', 'entryHasReceipt',
    'receiptSuggestion', 'formTitle', 'cancelEditButton', 'clearFormButton',
    'recordsTableBody', 'recordsInfo', 'filterSearch', 'filterMonth', 'filterType',
    'filterReceipt', 'monthlyTableBody', 'metricIncome', 'metricExpense', 'metricProfit',
    'metricIncomeCount', 'metricExpenseCount', 'metricMissing', 'metricMissingAmount',
    'kurStatusText', 'taxSummaryText', 'euerIncome', 'euerExpense', 'euerProfit',
    'checklistBox', 'docSelect', 'docContent', 'settingsForm', 'settingYear',
    'settingBusiness', 'settingOwner', 'settingTaxOffice', 'settingTaxNo',
    'settingTaxId', 'settingNote', 'importJsonInput', 'modal', 'modalTitle',
    'modalText', 'modalCloseButton',
  ].forEach((id) => {
    el[id] = document.getElementById(id);
  });
}

function initTabs() {
  document.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.tab));
  });
}

function initQuickActions() {
  document.querySelectorAll('[data-jump]').forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.jump));
  });

  el.modalCloseButton.addEventListener('click', () => el.modal.close());

  document.getElementById('loadDemoButton').addEventListener('click', addDemoData);
  document.getElementById('markMissingButton').addEventListener('click', () => {
    el.filterReceipt.value = el.filterReceipt.value === 'missing' ? 'all' : 'missing';
    renderRecords();
  });
}

function initForm() {
  fillChannels();
  fillCategories();
  resetBookingForm();

  el.entryType.addEventListener('change', () => {
    fillCategories();
    updateReceiptSuggestion();
  });

  [
    el.entryDate,
    el.entryType,
    el.entryAmount,
    el.entryCategory,
    el.entryDescription,
  ].forEach((input) => input.addEventListener('input', updateReceiptSuggestion));

  el.entryReceiptFile.addEventListener('change', async () => {
    if (!el.entryReceiptLabel.value.trim() && el.entryReceiptFile.files[0]) {
      el.entryReceiptLabel.value = el.entryReceiptFile.files[0].name;
    }
    if (el.entryReceiptFile.files[0]) {
      el.entryHasReceipt.checked = true;
    }
  });

  el.clearFormButton.addEventListener('click', resetBookingForm);
  el.cancelEditButton.addEventListener('click', cancelEdit);

  el.bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const record = await buildRecordFromForm();
    if (!record) {
      return;
    }

    if (editId) {
      state.records = state.records.map((item) => (item.id === editId ? record : item));
      showMessage('Buchung aktualisiert.');
    } else {
      state.records.unshift(record);
      showMessage('Buchung gespeichert.');
    }

    saveState();
    cancelEdit();
    renderAll();
    showView('records');
  });
}

function initFilters() {
  [el.filterSearch, el.filterMonth, el.filterType, el.filterReceipt].forEach((input) => {
    input.addEventListener('input', renderRecords);
    input.addEventListener('change', renderRecords);
  });
}

function initExports() {
  document.getElementById('exportBookingsCsvButton').addEventListener('click', exportBookingsCsv);
  document.getElementById('exportEuerCsvButton').addEventListener('click', exportEuerCsv);
  document.getElementById('exportMissingCsvButton').addEventListener('click', exportMissingCsv);
  document.getElementById('exportJsonButton').addEventListener('click', exportJsonBackup);
  el.importJsonInput.addEventListener('change', importJsonBackup);
}

function initDocs() {
  DOCS.forEach((doc) => {
    const option = document.createElement('option');
    option.value = doc.id;
    option.textContent = doc.label;
    el.docSelect.appendChild(option);
  });

  el.docSelect.addEventListener('change', renderDocContent);
  renderDocContent();
}

function initSettings() {
  fillSettingsForm();

  el.settingsForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.settings = {
      year: el.settingYear.value.trim() || defaultState.settings.year,
      business: el.settingBusiness.value.trim() || defaultState.settings.business,
      owner: el.settingOwner.value.trim(),
      taxOffice: el.settingTaxOffice.value.trim(),
      taxNo: el.settingTaxNo.value.trim(),
      taxId: el.settingTaxId.value.trim(),
      note: el.settingNote.value.trim(),
    };
    saveState();
    renderAll();
    showMessage('Einstellungen gespeichert.');
  });

  document.getElementById('resetModuleButton').addEventListener('click', () => {
    if (!window.confirm('Alle Daten dieses Finanzamt-Moduls wirklich löschen?')) {
      return;
    }

    state = structuredClone(defaultState);
    saveState();
    editId = null;
    fillSettingsForm();
    resetBookingForm();
    renderAll();
    showView('dashboard');
    showMessage('Moduldaten wurden zurückgesetzt.');
  });
}

function showView(view) {
  document.querySelectorAll('.view').forEach((section) => {
    section.classList.toggle('active', section.dataset.view === view);
  });
  document.querySelectorAll('.tab').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === view);
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return structuredClone(defaultState);
    }
    const parsed = JSON.parse(raw);
    const records = Array.isArray(parsed.records) ? parsed.records : [];
    const settings = { ...defaultState.settings, ...(parsed.settings || {}) };
    const currentYear = currentTaxYear();
    const hasCurrentYearRecords = records.some((item) => String(item.date || '').startsWith(currentYear));
    const hasSelectedYearRecords = records.some((item) => String(item.date || '').startsWith(settings.year));
    if (!settings.year || (settings.year === '2025' && currentYear !== '2025' && (!hasSelectedYearRecords || hasCurrentYearRecords))) {
      settings.year = currentYear;
    }
    return {
      settings,
      records,
      checks: parsed.checks || {},
    };
  } catch (error) {
    console.error('State load failed', error);
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function fillChannels() {
  el.entryChannel.innerHTML = CHANNELS.map((item) => `<option>${item}</option>`).join('');
}

function fillCategories() {
  const items = CATEGORIES[el.entryType.value];
  el.entryCategory.innerHTML = items.map((item) => `<option>${item}</option>`).join('');
}

function fillSettingsForm() {
  el.settingYear.value = state.settings.year;
  el.settingBusiness.value = state.settings.business;
  el.settingOwner.value = state.settings.owner;
  el.settingTaxOffice.value = state.settings.taxOffice;
  el.settingTaxNo.value = state.settings.taxNo;
  el.settingTaxId.value = state.settings.taxId;
  el.settingNote.value = state.settings.note;
}

function resetBookingForm() {
  editId = null;
  el.formTitle.textContent = 'Neue Steuerbuchung';
  el.cancelEditButton.classList.add('hidden');
  el.bookingForm.reset();
  el.entryDate.value = new Date().toISOString().slice(0, 10);
  el.entryType.value = 'income';
  fillCategories();
  el.entryBusinessPct.value = 100;
  el.entryChannel.value = CHANNELS[0];
  el.entryHasReceipt.checked = false;
  el.entryReceiptLabel.value = '';
  el.entryReceiptLabel.dataset.manual = '';
  updateReceiptSuggestion();
}

function cancelEdit() {
  resetBookingForm();
}

function updateReceiptSuggestion() {
  const date = el.entryDate.value || 'datum';
  const type = el.entryType.value === 'income' ? 'EIN' : 'AUS';
  const category = slugify(el.entryCategory.value || 'kategorie');
  const amount = (Number(el.entryAmount.value || 0)).toFixed(2).replace('.', '-');
  const desc = slugify(el.entryDescription.value || 'hp67');
  const suggestion = `${date}_${type}_${category}_${amount}EUR_${desc}.pdf`;
  el.receiptSuggestion.textContent = suggestion;
  if (!el.entryReceiptLabel.dataset.manual) {
    el.entryReceiptLabel.value = suggestion;
  }
}

document.addEventListener('input', (event) => {
  if (event.target === el.entryReceiptLabel) {
    el.entryReceiptLabel.dataset.manual = event.target.value.trim() ? 'true' : '';
  }
});

async function buildRecordFromForm() {
  const amount = Number(el.entryAmount.value || 0);
  const businessPct = clamp(Number(el.entryBusinessPct.value || 100), 0, 100);
  const existing = editId ? state.records.find((item) => item.id === editId) : null;

  if (!el.entryDate.value || !amount || !el.entryDescription.value.trim()) {
    showMessage('Bitte Datum, Betrag und Beschreibung ausfüllen.');
    return null;
  }

  let fileData = '';
  let fileName = '';
  const file = el.entryReceiptFile.files[0];

  if (file) {
    if (file.size > 2_500_000) {
      showMessage('Datei ist zu groß. Bitte unter 2,5 MB bleiben.');
      return null;
    }
    fileData = await fileToDataUrl(file);
    fileName = file.name;
  } else if (existing) {
    fileData = existing.fileData || '';
    fileName = existing.fileName || '';
  }

  return {
    id: editId || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    date: el.entryDate.value,
    type: el.entryType.value,
    amount,
    businessPct,
    channel: el.entryChannel.value,
    category: el.entryCategory.value,
    invoiceNo: el.entryInvoiceNo.value.trim(),
    party: el.entryParty.value.trim(),
    receiptLabel: el.entryReceiptLabel.value.trim() || el.receiptSuggestion.textContent,
    hasReceipt: el.entryHasReceipt.checked || Boolean(fileName) || Boolean(el.entryInvoiceNo.value.trim()),
    description: el.entryDescription.value.trim(),
    note: el.entryNote.value.trim(),
    fileName,
    fileData,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
}

function renderAll() {
  renderDashboard();
  renderRecords();
  renderExportsSummary();
  renderChecklist();
  renderDocContent();
}

function getYearRecords() {
  return state.records.filter((item) => String(item.date || '').startsWith(state.settings.year));
}

function getAdjustedAmount(record) {
  return roundMoney((Number(record.amount) || 0) * ((Number(record.businessPct) || 100) / 100));
}

function getEffectiveIncome(records) {
  return roundMoney(
    records
      .filter((item) => item.type === 'income' && !item.category.includes('Privateinlage'))
      .reduce((sum, item) => sum + getAdjustedAmount(item), 0),
  );
}

function getEffectiveExpense(records) {
  return roundMoney(
    records
      .filter((item) => item.type === 'expense' && !item.category.includes('Privatentnahme'))
      .reduce((sum, item) => sum + getAdjustedAmount(item), 0),
  );
}

function renderDashboard() {
  const records = getYearRecords();
  const incomeRecords = records.filter((item) => item.type === 'income');
  const expenseRecords = records.filter((item) => item.type === 'expense');
  const income = getEffectiveIncome(records);
  const expense = getEffectiveExpense(records);
  const profit = roundMoney(income - expense);
  const missingRecords = records.filter((item) => !item.hasReceipt);
  const missingAmount = roundMoney(missingRecords.reduce((sum, item) => sum + getAdjustedAmount(item), 0));

  el.metricIncome.textContent = money(income);
  el.metricExpense.textContent = money(expense);
  el.metricProfit.textContent = money(profit);
  el.metricIncomeCount.textContent = `${incomeRecords.length} Einträge`;
  el.metricExpenseCount.textContent = `${expenseRecords.length} Einträge`;
  el.metricMissing.textContent = String(missingRecords.length);
  el.metricMissingAmount.textContent = `${money(missingAmount)} offen`;

  const kurStatus = income > 100000
    ? 'Achtung: Einnahmen über 100.000 €. Die Kleinunternehmer-Regelung muss sofort neu geprüft werden.'
    : income > 25000
      ? 'Einnahmen über 25.000 €. Für das Folgejahr die Kleinunternehmer-Grenze genau prüfen.'
      : 'Nach den aktuellen Einträgen wirkt die Kleinunternehmer-Grenze noch unkritisch.';
  el.kurStatusText.textContent = kurStatus;
  el.taxSummaryText.textContent = `Für ${state.settings.year} liegen aktuell ${money(income)} Einnahmen, ${money(expense)} Ausgaben und ${money(profit)} Gewinn vor.`;

  renderMonthlyTable(records);
}

function renderMonthlyTable(records) {
  const grouped = {};
  records.forEach((item) => {
    const month = String(item.date || '').slice(0, 7) || 'unbekannt';
    grouped[month] ||= { income: 0, expense: 0 };
    if (item.type === 'income' && !item.category.includes('Privateinlage')) {
      grouped[month].income += getAdjustedAmount(item);
    }
    if (item.type === 'expense' && !item.category.includes('Privatentnahme')) {
      grouped[month].expense += getAdjustedAmount(item);
    }
  });

  const rows = Object.keys(grouped).sort();
  el.monthlyTableBody.innerHTML = rows.length
    ? rows.map((month) => {
        const values = grouped[month];
        return `<tr>
          <td>${month}</td>
          <td>${money(values.income)}</td>
          <td>${money(values.expense)}</td>
          <td>${money(roundMoney(values.income - values.expense))}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="4">Noch keine Monatswerte vorhanden.</td></tr>';
}

function getFilteredRecords() {
  let records = [...getYearRecords()];
  const search = el.filterSearch.value.trim().toLowerCase();
  const month = el.filterMonth.value;
  const type = el.filterType.value;
  const receipt = el.filterReceipt.value;

  if (search) {
    records = records.filter((item) =>
      [item.description, item.party, item.invoiceNo, item.note, item.receiptLabel]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(search)),
    );
  }

  if (month) {
    records = records.filter((item) => String(item.date || '').startsWith(month));
  }

  if (type !== 'all') {
    records = records.filter((item) => item.type === type);
  }

  if (receipt === 'has') {
    records = records.filter((item) => item.hasReceipt);
  }
  if (receipt === 'missing') {
    records = records.filter((item) => !item.hasReceipt);
  }

  return records.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function renderRecords() {
  const records = getFilteredRecords();
  el.recordsInfo.textContent = `${records.length} Einträge im aktuellen Filter für ${state.settings.year}.`;

  el.recordsTableBody.innerHTML = records.length
    ? records.map((record) => {
        const amount = getAdjustedAmount(record);
        const receiptText = record.hasReceipt ? (record.receiptLabel || record.invoiceNo || 'vorhanden') : 'fehlt';
        return `<tr>
          <td>${record.date}</td>
          <td><span class="record-type ${record.type}">${record.type === 'income' ? 'Einnahme' : 'Ausgabe'}</span></td>
          <td>${money(amount)}</td>
          <td>${Number(record.businessPct || 100)} %</td>
          <td>${escapeHtml(record.channel || '')}</td>
          <td>${escapeHtml(record.category || '')}</td>
          <td>${escapeHtml(record.party || '')}</td>
          <td>${escapeHtml(receiptText)}</td>
          <td>
            <div class="record-actions">
              <button type="button" data-edit="${record.id}">Bearbeiten</button>
              <button type="button" data-delete="${record.id}">Löschen</button>
            </div>
          </td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="9">Keine Buchungen im aktuellen Filter.</td></tr>';

  el.recordsTableBody.querySelectorAll('[data-edit]').forEach((button) => {
    button.addEventListener('click', () => startEdit(button.dataset.edit));
  });

  el.recordsTableBody.querySelectorAll('[data-delete]').forEach((button) => {
    button.addEventListener('click', () => deleteRecord(button.dataset.delete));
  });
}

function startEdit(id) {
  const record = state.records.find((item) => item.id === id);
  if (!record) {
    return;
  }

  editId = id;
  el.formTitle.textContent = 'Buchung bearbeiten';
  el.cancelEditButton.classList.remove('hidden');
  el.entryDate.value = record.date;
  el.entryType.value = record.type;
  fillCategories();
  el.entryAmount.value = record.amount;
  el.entryBusinessPct.value = record.businessPct;
  el.entryChannel.value = record.channel;
  el.entryCategory.value = record.category;
  el.entryInvoiceNo.value = record.invoiceNo || '';
  el.entryParty.value = record.party || '';
  el.entryReceiptLabel.value = record.receiptLabel || '';
  el.entryReceiptLabel.dataset.manual = record.receiptLabel ? 'true' : '';
  el.entryDescription.value = record.description || '';
  el.entryNote.value = record.note || '';
  el.entryHasReceipt.checked = Boolean(record.hasReceipt);
  updateReceiptSuggestion();
  showView('booking');
}

function deleteRecord(id) {
  if (!window.confirm('Diese Buchung wirklich löschen?')) {
    return;
  }

  state.records = state.records.filter((item) => item.id !== id);
  saveState();
  renderAll();
  showMessage('Buchung gelöscht.');
}

function renderExportsSummary() {
  const records = getYearRecords();
  const income = getEffectiveIncome(records);
  const expense = getEffectiveExpense(records);
  const profit = roundMoney(income - expense);
  el.euerIncome.textContent = money(income);
  el.euerExpense.textContent = money(expense);
  el.euerProfit.textContent = money(profit);
}

function renderChecklist() {
  el.checklistBox.innerHTML = CHECKLIST.map((item) => {
    const checked = state.checks[item] ? 'checked' : '';
    return `<label class="checkline">
      <input type="checkbox" data-check="${escapeHtml(item)}" ${checked}>
      <span>${escapeHtml(item)}</span>
    </label>`;
  }).join('');

  el.checklistBox.querySelectorAll('[data-check]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      state.checks[checkbox.dataset.check] = checkbox.checked;
      saveState();
    });
  });
}

function renderDocContent() {
  const selected = DOCS.find((doc) => doc.id === el.docSelect.value) || DOCS[0];
  el.docSelect.value = selected.id;
  el.docContent.value = selected.content;
}

function exportBookingsCsv() {
  const rows = [
    ['Datum', 'Art', 'Betrag_brutto', 'Betrieblicher_Anteil', 'Kanal', 'Kategorie', 'Rechnungsnummer', 'Partei', 'Beleg', 'Beschreibung', 'Notiz'],
    ...getYearRecords().map((item) => [
      item.date,
      item.type === 'income' ? 'Einnahme' : 'Ausgabe',
      formatCsvAmount(item.amount),
      `${Number(item.businessPct || 100)}`,
      item.channel,
      item.category,
      item.invoiceNo || '',
      item.party || '',
      item.receiptLabel || '',
      item.description,
      item.note || '',
    ]),
  ];
  downloadFile(`${slugify(state.settings.business)}_${state.settings.year}_buchungen.csv`, rowsToCsv(rows), 'text/csv;charset=utf-8');
}

function exportEuerCsv() {
  const records = getYearRecords();
  const income = getEffectiveIncome(records);
  const expense = getEffectiveExpense(records);
  const profit = roundMoney(income - expense);
  const byCategory = {};

  records.forEach((item) => {
    byCategory[item.category] ||= 0;
    byCategory[item.category] += getAdjustedAmount(item);
  });

  const rows = [
    ['Bereich', 'Wert', 'Betrag_EUR'],
    ['Betriebseinnahmen brutto', 'Summe', formatCsvAmount(income)],
    ['Betriebsausgaben brutto', 'Summe', formatCsvAmount(expense)],
    ['Gewinn / Verlust', 'Einnahmen minus Ausgaben', formatCsvAmount(profit)],
    [''],
    ['Kategorie', 'Summe', 'Hinweis'],
    ...Object.entries(byCategory).map(([category, amount]) => [
      category,
      formatCsvAmount(amount),
      'Bruttowert für EUER / interne Vorbereitung',
    ]),
  ];
  downloadFile(`${slugify(state.settings.business)}_${state.settings.year}_euer.csv`, rowsToCsv(rows), 'text/csv;charset=utf-8');
}

function exportMissingCsv() {
  const rows = [
    ['Datum', 'Art', 'Betrag_brutto', 'Kategorie', 'Partei', 'Beschreibung', 'Hinweis'],
    ...getYearRecords()
      .filter((item) => !item.hasReceipt)
      .map((item) => [
        item.date,
        item.type === 'income' ? 'Einnahme' : 'Ausgabe',
        formatCsvAmount(item.amount),
        item.category,
        item.party || '',
        item.description,
        'Eigenbeleg oder Beleg nachreichen',
      ]),
  ];
  downloadFile(`${slugify(state.settings.business)}_${state.settings.year}_fehlende_belege.csv`, rowsToCsv(rows), 'text/csv;charset=utf-8');
}

function exportJsonBackup() {
  downloadFile(
    `${slugify(state.settings.business)}_${state.settings.year}_finanzamt_backup.json`,
    JSON.stringify(state, null, 2),
    'application/json',
  );
}

async function importJsonBackup(event) {
  const file = event.target.files[0];
  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    const data = JSON.parse(text);
    state = {
      settings: { ...defaultState.settings, ...(data.settings || {}) },
      records: Array.isArray(data.records) ? data.records : [],
      checks: data.checks || {},
    };
    saveState();
    fillSettingsForm();
    resetBookingForm();
    renderAll();
    showMessage('Backup importiert.');
  } catch (error) {
    console.error(error);
    showMessage('Import fehlgeschlagen. Bitte eine gültige JSON Datei wählen.');
  } finally {
    event.target.value = '';
  }
}

function addDemoData() {
  if (state.records.length && !window.confirm('Vorhandene Daten bleiben erhalten. Demo-Daten trotzdem hinzufügen?')) {
    return;
  }

  const demo = [
    {
      id: `rec_demo_${Date.now()}_1`,
      date: `${state.settings.year}-03-15`,
      type: 'income',
      amount: 245.5,
      businessPct: 100,
      channel: 'Shopify',
      category: 'Shopify Verkauf',
      invoiceNo: 'HP67-2025-001',
      party: 'Shop Kunde',
      receiptLabel: '2025-03-15_EIN_shopify_245-50EUR_verkauf.pdf',
      hasReceipt: true,
      description: 'Shopify Verkauf Order 12345',
      note: 'Demo Eintrag',
      fileName: '',
      fileData: '',
      createdAt: new Date().toISOString(),
    },
    {
      id: `rec_demo_${Date.now()}_2`,
      date: `${state.settings.year}-04-08`,
      type: 'expense',
      amount: 38.2,
      businessPct: 100,
      channel: 'PayPal',
      category: 'Verpackung',
      invoiceNo: '',
      party: 'Verpackungslieferant',
      receiptLabel: '',
      hasReceipt: false,
      description: 'Umschläge und Kartons',
      note: 'Eigenbeleg nötig',
      fileName: '',
      fileData: '',
      createdAt: new Date().toISOString(),
    },
  ];

  state.records = [...demo, ...state.records];
  saveState();
  renderAll();
  showMessage('Demo-Daten hinzugefügt.');
}

function rowsToCsv(rows) {
  return rows
    .map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(';'))
    .join('\n');
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showMessage(text) {
  el.modalTitle.textContent = 'Hinweis';
  el.modalText.textContent = text;
  el.modal.showModal();
}

function money(value) {
  return `${roundMoney(value).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

function roundMoney(value) {
  return Math.round((Number(value || 0) + 1e-9) * 100) / 100;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || 'hp67';
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatCsvAmount(value) {
  return roundMoney(value).toFixed(2).replace('.', ',');
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
