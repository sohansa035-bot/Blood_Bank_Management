(function (HV) {
  'use strict';

  const U = HV.utils;
  const S = HV.storage;

  // Component-specific compatibility rules (recipient -> allowed donor groups)
  const PACKED_RBC_COMPATIBILITY = {
    'O-': ['O-'],
    'O+': ['O+', 'O-'],
    'A-': ['A-', 'O-'],
    'A+': ['A+', 'A-', 'O+', 'O-'],
    'B-': ['B-', 'O-'],
    'B+': ['B+', 'B-', 'O+', 'O-'],
    'AB-': ['AB-', 'A-', 'B-', 'O-'],
    'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
  };

  // Whole Blood contains donor plasma + red cells: requires ABO-identical, Rh-compatible match
  const WHOLE_BLOOD_COMPATIBILITY = {
    'O-': ['O-'],
    'O+': ['O+', 'O-'],
    'A-': ['A-'],
    'A+': ['A+', 'A-'],
    'B-': ['B-'],
    'B+': ['B+', 'B-'],
    'AB-': ['AB-'],
    'AB+': ['AB+', 'AB-']
  };

  // Fresh Frozen Plasma compatibility is governed by donor plasma antibodies
  const FFP_COMPATIBILITY = {
    'AB+': ['AB+', 'AB-'],
    'AB-': ['AB-', 'AB+'],
    'A+': ['A+', 'A-', 'AB+', 'AB-'],
    'A-': ['A-', 'A+', 'AB-', 'AB+'],
    'B+': ['B+', 'B-', 'AB+', 'AB-'],
    'B-': ['B-', 'B+', 'AB-', 'AB+'],
    'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
    'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
  };

  // Allowed unit status transitions (Transfused and Expired are terminal states)
  const ALLOWED_STATUS_TRANSITIONS = {
    Available: ['Available', 'Reserved', 'Quarantined', 'Transfused', 'Expired'],
    Reserved: ['Reserved', 'Available', 'Quarantined', 'Transfused', 'Expired'],
    Quarantined: ['Quarantined', 'Available', 'Expired'],
    Transfused: ['Transfused'],
    Expired: ['Expired']
  };

  const STATUS_BADGE_MAP = {
    Available: 'badge-available',
    Reserved: 'badge-reserved',
    Transfused: 'badge-transfused',
    Quarantined: 'badge-quarantined',
    Expired: 'badge-expired'
  };

  function getCompatibilityInfo(recipientGroup, component) {
    if (!U.isValidBloodGroup(recipientGroup)) {
      return {
        supported: false,
        compatibleGroups: [],
        note: '',
        warning: 'Select a valid recipient blood group.'
      };
    }

    if (component === 'Packed RBC') {
      return {
        supported: true,
        compatibleGroups: PACKED_RBC_COMPATIBILITY[recipientGroup],
        note: 'Educational reference only (not clinically validated): textbook ABO/Rh red-cell group table.',
        warning: null
      };
    }

    if (component === 'Whole Blood') {
      return {
        supported: true,
        compatibleGroups: WHOLE_BLOOD_COMPATIBILITY[recipientGroup],
        note: 'Educational reference only (not clinically validated): Whole Blood contains donor plasma and red cells; textbook table restricts to ABO-identical, Rh-compatible groups.',
        warning: null
      };
    }

    if (component === 'Fresh Frozen Plasma') {
      return {
        supported: true,
        compatibleGroups: FFP_COMPATIBILITY[recipientGroup],
        note: 'Educational reference only (not clinically validated): textbook plasma antibody table (distinct from RBC rules).',
        warning: null
      };
    }

    // Platelets: validated cross-group compatibility rules are not available in this static tool
    return {
      supported: false,
      compatibleGroups: [],
      note: '',
      warning: 'Automated cross-group compatibility recommendations are disabled for Platelets. Platelet selection depends on plasma compatibility, RhD status, and institutional protocol—consult a qualified transfusion specialist.'
    };
  }

  function isUnitIssuable(unit, today = U.todayISO()) {
    return Boolean(
      unit &&
      unit.status === 'Available' &&
      U.isValidISODate(unit.expiryDate) &&
      unit.expiryDate >= today
    );
  }

  function canTransitionStatus(unit, nextStatus, expiryDate = unit.expiryDate) {
    const allowed = ALLOWED_STATUS_TRANSITIONS[unit.status] || [];
    if (!allowed.includes(nextStatus)) {
      return { ok: false, reason: `Cannot change status from ${unit.status} to ${nextStatus}.` };
    }
    const today = U.todayISO();
    if ((nextStatus === 'Available' || nextStatus === 'Reserved' || nextStatus === 'Quarantined') && expiryDate < today) {
      return { ok: false, reason: 'Expired blood units cannot be marked Available, Reserved, or Quarantined.' };
    }
    return { ok: true, reason: '' };
  }

  function syncExpiredUnits() {
    if (S.isCorrupted()) return;
    const today = U.todayISO();
    const state = S.getState();
    const hasExpired = state.inventory.some(unit =>
      (unit.status === 'Available' || unit.status === 'Reserved' || unit.status === 'Quarantined') &&
      U.isValidISODate(unit.expiryDate) &&
      unit.expiryDate < today
    );
    if (!hasExpired) return;

    let count = 0;
    S.commitState(draft => {
      draft.inventory.forEach(unit => {
        if (
          (unit.status === 'Available' || unit.status === 'Reserved' || unit.status === 'Quarantined') &&
          U.isValidISODate(unit.expiryDate) &&
          unit.expiryDate < today
        ) {
          unit.status = 'Expired';
          count += 1;
        }
      });
      return count > 0;
    }, 'Auto-flagged expired blood unit(s) past shelf life.', 'Inventory');
  }

  function renderInventory() {
    const state = S.getState();
    const search = document.getElementById('inventorySearch').value.trim().toLowerCase();
    const bgFilter = document.getElementById('invFilterBloodGroup').value;
    const compFilter = document.getElementById('invFilterComponent').value;
    const statusFilter = document.getElementById('invFilterStatus').value;
    const today = U.todayISO();

    const filtered = state.inventory.filter(u => {
      if (bgFilter !== 'ALL' && u.bloodGroup !== bgFilter) return false;
      if (compFilter !== 'ALL' && u.component !== compFilter) return false;
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (search) {
        const hay = `${u.id} ${u.bloodGroup} ${u.component} ${u.donorName} ${u.storage}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const avail = filtered.filter(u => u.status === 'Available').length;
    const reserved = filtered.filter(u => u.status === 'Reserved').length;
    const expSoon = filtered.filter(u => u.status === 'Available' && U.daysBetween(today, u.expiryDate) <= 7).length;

    document.getElementById('inventorySummaryStrip').innerHTML = `
      <span>Showing: <strong>${filtered.length}</strong> unit(s)</span>
      <span>Available: <strong>${avail}</strong></span>
      <span>Reserved: <strong>${reserved}</strong></span>
      <span>Expiring &le;7d: <strong>${expSoon}</strong></span>
    `;

    const tbody = document.getElementById('inventoryTableBody');
    const emptyEl = document.getElementById('inventoryEmptyState');
    if (filtered.length === 0) {
      U.setTableEmptyState(tbody, emptyEl, true, 'No blood units match the selected filters.');
      return;
    }

    U.setTableEmptyState(tbody, emptyEl, false);
    tbody.innerHTML = filtered.map(u => {
      const daysLeft = U.daysBetween(today, u.expiryDate);
      const expiryNote = u.status === 'Available' && daysLeft >= 0 && daysLeft <= 7
        ? `<div class="cell-sub text-warn">${daysLeft === 0 ? 'Expires today' : `${daysLeft}d left`}</div>`
        : '';

      const badgeCls = STATUS_BADGE_MAP[u.status] || 'badge-neutral';
      const quickActionBtn = u.status === 'Quarantined'
        ? `<button class="btn btn-xs btn-outline" data-unit-status="${U.escapeHtml(u.id)}" data-next-status="Available">Clear</button>`
        : u.status === 'Available'
          ? `<button class="btn btn-xs btn-outline" data-unit-status="${U.escapeHtml(u.id)}" data-next-status="Reserved">Reserve</button>`
          : u.status === 'Reserved'
            ? `<button class="btn btn-xs btn-outline" data-unit-status="${U.escapeHtml(u.id)}" data-next-status="Available">Release</button>`
            : '';

      return `
        <tr>
          <td class="mono cell-primary">${U.escapeHtml(u.id)}</td>
          <td><span class="blood-type-pill">${U.escapeHtml(u.bloodGroup)}</span></td>
          <td>${U.escapeHtml(u.component)}</td>
          <td class="mono">${U.escapeHtml(u.volume)} mL</td>
          <td>
            <div class="cell-primary">${U.escapeHtml(u.donorName || 'External Source')}</div>
            ${u.donorId ? `<div class="cell-sub mono">${U.escapeHtml(u.donorId)}</div>` : ''}
          </td>
          <td>${U.formatDateShort(u.collectedDate)}</td>
          <td>
            <div>${U.formatDateShort(u.expiryDate)}</div>
            ${expiryNote}
          </td>
          <td>${U.escapeHtml(u.storage)}</td>
          <td><span class="badge ${badgeCls}">${U.escapeHtml(u.status)}</span></td>
          <td class="text-right">
            <div class="row-actions">
              ${quickActionBtn}
              <button class="btn btn-xs btn-outline" data-unit-edit="${U.escapeHtml(u.id)}">Edit</button>
              <button class="btn btn-xs btn-outline" data-unit-del="${U.escapeHtml(u.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openUnitModal(unitId = null) {
    const form = document.getElementById('unitForm');
    form.reset();
    document.getElementById('unitFormId').value = '';
    document.getElementById('unitModalTitle').textContent = 'Add Blood Unit to Inventory';
    const today = U.todayISO();
    document.getElementById('unitCollectedDate').value = today;
    document.getElementById('unitExpiryDate').value = U.addDaysISO(today, 35);

    if (unitId) {
      const unit = S.getState().inventory.find(u => u.id === unitId);
      if (!unit) return;
      document.getElementById('unitModalTitle').textContent = `Edit Blood Unit (${unit.id})`;
      document.getElementById('unitFormId').value = unit.id;
      document.getElementById('unitBloodGroup').value = unit.bloodGroup;
      document.getElementById('unitComponent').value = unit.component;
      document.getElementById('unitVolume').value = unit.volume;
      document.getElementById('unitStorage').value = unit.storage;
      document.getElementById('unitCollectedDate').value = unit.collectedDate;
      document.getElementById('unitExpiryDate').value = unit.expiryDate;
      document.getElementById('unitDonorName').value = unit.donorName || '';
      document.getElementById('unitStatus').value = unit.status;
    }

    U.openModal('unitModal');
  }

  function handleUnitSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('unitFormId').value;
    const payload = {
      bloodGroup: document.getElementById('unitBloodGroup').value,
      component: document.getElementById('unitComponent').value,
      volume: Number(document.getElementById('unitVolume').value),
      storage: document.getElementById('unitStorage').value.trim(),
      collectedDate: document.getElementById('unitCollectedDate').value,
      expiryDate: document.getElementById('unitExpiryDate').value,
      donorName: document.getElementById('unitDonorName').value.trim() || 'External Transfer',
      status: document.getElementById('unitStatus').value
    };

    if (!U.isValidBloodGroup(payload.bloodGroup) || !U.isValidComponent(payload.component)) {
      U.showToast('Invalid blood group or component.', 'error');
      return;
    }
    if (!U.isValidNumberInRange(payload.volume, 50, 600)) {
      U.showToast('Volume must be between 50 and 600 mL.', 'error');
      return;
    }
    if (!payload.storage) {
      U.showToast('Storage location is required.', 'error');
      return;
    }
    if (!U.isValidISODate(payload.collectedDate) || !U.isValidISODate(payload.expiryDate)) {
      U.showToast('Enter valid collection and expiry dates.', 'error');
      return;
    }
    if (payload.expiryDate < payload.collectedDate) {
      U.showToast('Expiry date cannot be earlier than collection date.', 'error');
      return;
    }

    if (id) {
      const existing = S.getState().inventory.find(u => u.id === id);
      if (!existing) return;
      const check = canTransitionStatus(existing, payload.status, payload.expiryDate);
      if (!check.ok) {
        U.showToast(check.reason, 'error');
        return;
      }

      const saved = S.commitState(draft => {
        const idx = draft.inventory.findIndex(u => u.id === id);
        if (idx === -1) return false;
        draft.inventory[idx] = { ...draft.inventory[idx], ...payload };
      }, `Updated blood unit ${id} (${payload.bloodGroup} ${payload.component}, ${payload.status}).`, 'Inventory');

      if (!saved) return;
      U.showToast(`Blood unit ${id} updated.`);
    } else {
      const today = U.todayISO();
      if ((payload.status === 'Available' || payload.status === 'Reserved' || payload.status === 'Quarantined') && payload.expiryDate < today) {
        U.showToast('Cannot add an already-expired unit as Available, Reserved, or Quarantined.', 'error');
        return;
      }

      let createdId = '';
      const saved = S.commitState(draft => {
        createdId = U.generateId('BAG', draft.inventory);
        draft.inventory.unshift({ id: createdId, donorId: '', ...payload });
      }, `Added blood unit (${payload.bloodGroup} ${payload.component}) to ${payload.storage}.`, 'Inventory');

      if (!saved) return;
      U.showToast(`Blood unit ${createdId} added to inventory.`);
    }

    U.closeModal('unitModal');
    if (HV.refreshUI) HV.refreshUI();
  }

  function changeUnitStatus(unitId, nextStatus) {
    const unit = S.getState().inventory.find(u => u.id === unitId);
    if (!unit) return;

    const check = canTransitionStatus(unit, nextStatus);
    if (!check.ok) {
      U.showToast(check.reason, 'error');
      return;
    }

    const saved = S.commitState(draft => {
      const target = draft.inventory.find(u => u.id === unitId);
      if (!target) return false;
      target.status = nextStatus;
    }, `Changed bag ${unit.id} (${unit.bloodGroup}) status to ${nextStatus}.`, 'Inventory');

    if (!saved) return;
    U.showToast(`Bag ${unit.id} marked ${nextStatus}.`);
    if (HV.refreshUI) HV.refreshUI();
  }

  function deleteUnit(unitId) {
    const unit = S.getState().inventory.find(u => u.id === unitId);
    if (!unit) return;
    if (!window.confirm(`Delete blood unit ${unit.id} (${unit.bloodGroup} ${unit.component})?`)) return;

    const saved = S.commitState(draft => {
      draft.inventory = draft.inventory.filter(u => u.id !== unitId);
    }, `Deleted blood unit ${unit.id} from inventory.`, 'Inventory');

    if (!saved) return;
    U.showToast(`Blood unit ${unit.id} deleted.`, 'warn');
    if (HV.refreshUI) HV.refreshUI();
  }

  function renderCompatibilityView() {
    const state = S.getState();
    const recGroup = document.getElementById('compatRecipientGroup').value;
    const comp = document.getElementById('compatComponent').value;
    const today = U.todayISO();
    const info = getCompatibilityInfo(recGroup, comp);
    const resultBox = document.getElementById('compatResultBox');

    const availableSameComponent = state.inventory.filter(u => u.component === comp && isUnitIssuable(u, today));

    if (!info.supported) {
      resultBox.innerHTML = `
        <div class="notice-box notice-danger">
          <strong>Recommendations Disabled for ${U.escapeHtml(comp)}:</strong> ${U.escapeHtml(info.warning)}
        </div>
        <div class="mt-xs cell-sub">
          Available exact-group (${U.escapeHtml(recGroup)}) ${U.escapeHtml(comp)} units currently in stock:
          <strong>${availableSameComponent.filter(u => u.bloodGroup === recGroup).length}</strong>
        </div>
      `;
    } else {
      const totalMatching = availableSameComponent.filter(u => info.compatibleGroups.includes(u.bloodGroup)).length;
      const chipsHtml = info.compatibleGroups.map(bg => {
        const cnt = availableSameComponent.filter(u => u.bloodGroup === bg).length;
        return `
          <span class="compat-chip ${cnt > 0 ? 'has-stock' : 'no-stock'}">
            <span>${U.escapeHtml(bg)}</span>
            <span class="cell-sub">(${cnt} in stock)</span>
          </span>
        `;
      }).join('');

      resultBox.innerHTML = `
        <div><strong>Recipient ${U.escapeHtml(recGroup)}</strong> (${U.escapeHtml(comp)}) &mdash; <strong>${totalMatching}</strong> matching available unit(s):</div>
        <div class="cell-sub mt-xs">${U.escapeHtml(info.note)}</div>
        <div class="compat-chips">${chipsHtml}</div>
      `;
    }

    // Packed RBC 8x8 Matrix
    const matrixTable = document.getElementById('compatMatrixTable');
    const headerRow = `<tr><th>Rec \\ Don</th>${U.BLOOD_GROUPS.map(d => `<th>${d}</th>`).join('')}</tr>`;
    const bodyRows = U.BLOOD_GROUPS.map(rec => {
      const allowed = PACKED_RBC_COMPATIBILITY[rec];
      const cells = U.BLOOD_GROUPS.map(don =>
        allowed.includes(don) ? '<td class="matrix-yes">&#10003;</td>' : '<td class="matrix-no">&mdash;</td>'
      ).join('');
      return `<tr><th>${rec}</th>${cells}</tr>`;
    }).join('');
    matrixTable.innerHTML = `<thead>${headerRow}</thead><tbody>${bodyRows}</tbody>`;

    // Full Audit Log
    const logList = document.getElementById('fullAuditLogList');
    if (state.logs.length === 0) {
      logList.innerHTML = '<p class="cell-sub">Audit log is empty.</p>';
    } else {
      logList.innerHTML = state.logs.map(log => `
        <div class="audit-row">
          <div class="audit-row-top">
            <strong>${U.escapeHtml(log.type)}</strong>
            <span>${U.escapeHtml(log.timestamp)}</span>
          </div>
          <div>${U.escapeHtml(log.message)}</div>
        </div>
      `).join('');
    }
  }

  HV.inventory = {
    getCompatibilityInfo,
    isUnitIssuable,
    syncExpiredUnits,
    renderInventory,
    openUnitModal,
    handleUnitSubmit,
    changeUnitStatus,
    deleteUnit,
    renderCompatibilityView
  };
})(window.HemoVault = window.HemoVault || {});
