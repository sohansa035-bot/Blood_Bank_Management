(function (HV) {
  'use strict';

  const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
  const COMPONENTS = ['Whole Blood', 'Packed RBC', 'Platelets', 'Fresh Frozen Plasma'];
  const UNIT_STATUSES = ['Available', 'Reserved', 'Quarantined', 'Transfused', 'Expired'];
  const URGENCY_LEVELS = ['Emergency', 'Urgent', 'Routine'];

  const SHELF_LIFE_DAYS = {
    'Whole Blood': 35,
    'Packed RBC': 42,
    'Platelets': 5,
    'Fresh Frozen Plasma': 365
  };

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function formatDateISO(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayISO() {
    return formatDateISO(new Date());
  }

  function isValidISODate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function parseISODate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDaysISO(baseISO, days) {
    if (!isValidISODate(baseISO)) return '';
    const dt = parseISODate(baseISO);
    dt.setDate(dt.getDate() + Number(days || 0));
    return formatDateISO(dt);
  }

  function daysBetween(fromISO, toISO) {
    if (!isValidISODate(fromISO) || !isValidISODate(toISO)) return 0;
    const a = parseISODate(fromISO);
    const b = parseISODate(toISO);
    return Math.round((b - a) / (1000 * 60 * 60 * 24));
  }

  function formatDateShort(iso) {
    if (!iso) return 'Never';
    if (!isValidISODate(iso)) return escapeHtml(iso);
    return parseISODate(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function nowTimestamp() {
    return new Date().toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function isValidBloodGroup(group) {
    return BLOOD_GROUPS.includes(group);
  }

  function isValidComponent(component) {
    return COMPONENTS.includes(component);
  }

  function isValidNumberInRange(value, min, max) {
    const num = Number(value);
    return Number.isFinite(num) && num >= min && num <= max;
  }

  function generateId(prefix, existingList, field = 'id') {
    const used = new Set((existingList || []).map(item => item && item[field]));
    let num = (existingList ? existingList.length : 0) + 101;
    while (used.has(`${prefix}-${num}`)) {
      num += 1;
    }
    return `${prefix}-${num}`;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Populate repeated blood-group and component <select> options from constants
  function populateSelectOptions() {
    const groupsMap = {
      bloodGroups: BLOOD_GROUPS,
      components: COMPONENTS
    };
    document.querySelectorAll('select[data-options]').forEach(select => {
      const list = groupsMap[select.dataset.options];
      if (!list) return;
      const allLabel = select.dataset.allLabel;
      const optionsHtml = [];
      if (allLabel) {
        optionsHtml.push(`<option value="ALL">${escapeHtml(allLabel)}</option>`);
      }
      list.forEach(item => {
        optionsHtml.push(`<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`);
      });
      select.innerHTML = optionsHtml.join('');
    });
  }

  function showToast(message, variant = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${variant}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = false;
    const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea, button');
    if (firstInput) firstInput.focus();
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = true;
  }

  function downloadTextFile(filename, content, mimeType = 'application/json') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function setTableEmptyState(tbody, emptyEl, isEmpty, message) {
    if (!tbody || !emptyEl) return;
    if (isEmpty) {
      tbody.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.textContent = message;
    } else {
      emptyEl.hidden = true;
    }
  }

  HV.utils = {
    BLOOD_GROUPS,
    COMPONENTS,
    UNIT_STATUSES,
    URGENCY_LEVELS,
    SHELF_LIFE_DAYS,
    todayISO,
    isValidISODate,
    addDaysISO,
    daysBetween,
    formatDateShort,
    nowTimestamp,
    escapeHtml,
    isPlainObject,
    isValidBloodGroup,
    isValidComponent,
    isValidNumberInRange,
    generateId,
    deepClone,
    populateSelectOptions,
    showToast,
    openModal,
    closeModal,
    downloadTextFile,
    setTableEmptyState
  };
})(window.HemoVault = window.HemoVault || {});
