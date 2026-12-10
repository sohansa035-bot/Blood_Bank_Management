(function (HV) {
  'use strict';

  const U = HV.utils;
  const S = HV.storage;
  const Inv = HV.inventory;

  let activeFulfillRequestId = null;

  const URGENCY_BADGES = {
    Emergency: 'badge-emergency',
    Urgent: 'badge-urgent',
    Routine: 'badge-routine'
  };

  const STATUS_BADGES = {
    Fulfilled: 'badge-fulfilled',
    'Partially Fulfilled': 'badge-partial',
    Rejected: 'badge-rejected',
    Pending: 'badge-pending'
  };

  function isRequestOpen(req) {
    return req.status === 'Pending' || req.status === 'Partially Fulfilled';
  }

  function renderRequests() {
    const state = S.getState();
    const search = document.getElementById('requestSearch').value.trim().toLowerCase();
    const urgencyFilter = document.getElementById('reqFilterUrgency').value;
    const statusFilter = document.getElementById('reqFilterStatus').value;

    const filtered = state.requests.filter(r => {
      if (urgencyFilter !== 'ALL' && r.urgency !== urgencyFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (search) {
        const hay = `${r.id} ${r.patientName} ${r.hospital} ${r.bloodGroup} ${r.component}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const openCount = state.requests.filter(isRequestOpen).length;
    const fulfilledCount = state.requests.filter(r => r.status === 'Fulfilled').length;

    document.getElementById('requestSummaryStrip').innerHTML = `
      <span>Showing: <strong>${filtered.length}</strong> request(s)</span>
      <span>Open / Pending: <strong>${openCount}</strong></span>
      <span>Fulfilled: <strong>${fulfilledCount}</strong></span>
    `;

    const tbody = document.getElementById('requestsTableBody');
    const emptyEl = document.getElementById('requestsEmptyState');
    if (filtered.length === 0) {
      U.setTableEmptyState(tbody, emptyEl, true, 'No blood requests match the selected filters.');
      return;
    }

    U.setTableEmptyState(tbody, emptyEl, false);
    tbody.innerHTML = filtered.map(r => {
      const urgCls = URGENCY_BADGES[r.urgency] || 'badge-routine';
      const stCls = STATUS_BADGES[r.status] || 'badge-pending';
      const canAct = isRequestOpen(r);

      return `
        <tr>
          <td class="mono cell-primary">${U.escapeHtml(r.id)}</td>
          <td>
            <div class="cell-primary">${U.escapeHtml(r.patientName)}</div>
            <div class="cell-sub">${U.escapeHtml(r.hospital)} &bull; ${U.escapeHtml(r.contact)}</div>
          </td>
          <td>
            <span class="blood-type-pill">${U.escapeHtml(r.bloodGroup)}</span>
            <span class="ml-sm">${U.escapeHtml(r.component)}</span>
          </td>
          <td class="mono">${U.escapeHtml(r.fulfilledUnits)} / ${U.escapeHtml(r.unitsNeeded)}</td>
          <td><span class="badge ${urgCls}">${U.escapeHtml(r.urgency)}</span></td>
          <td>${U.formatDateShort(r.neededBy)}</td>
          <td><span class="badge ${stCls}">${U.escapeHtml(r.status)}</span></td>
          <td class="text-right">
            <div class="row-actions">
              ${canAct ? `<button class="btn btn-xs btn-primary" data-req-fulfill="${U.escapeHtml(r.id)}">Fulfill / Issue</button>` : ''}
              ${canAct ? `<button class="btn btn-xs btn-outline" data-req-edit="${U.escapeHtml(r.id)}">Edit</button>` : ''}
              ${canAct ? `<button class="btn btn-xs btn-outline" data-req-reject="${U.escapeHtml(r.id)}">Reject</button>` : ''}
              <button class="btn btn-xs btn-outline" data-req-del="${U.escapeHtml(r.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function openRequestModal(requestId = null) {
    const form = document.getElementById('requestForm');
    form.reset();
    document.getElementById('reqFormId').value = '';
    document.getElementById('requestModalTitle').textContent = 'Create Blood Request';
    document.getElementById('reqBloodGroup').disabled = false;
    document.getElementById('reqComponent').disabled = false;
    document.getElementById('reqNeededBy').value = U.todayISO();
    document.getElementById('reqUnits').value = 1;

    if (requestId) {
      const req = S.getState().requests.find(r => r.id === requestId);
      if (!req) return;
      if (!isRequestOpen(req)) {
        U.showToast('Only Pending or Partially Fulfilled requests can be edited.', 'warn');
        return;
      }
      document.getElementById('requestModalTitle').textContent = `Edit Blood Request (${req.id})`;
      document.getElementById('reqFormId').value = req.id;
      document.getElementById('reqPatientName').value = req.patientName;
      document.getElementById('reqHospital').value = req.hospital;
      document.getElementById('reqBloodGroup').value = req.bloodGroup;
      document.getElementById('reqComponent').value = req.component;
      document.getElementById('reqBloodGroup').disabled = req.fulfilledUnits > 0;
      document.getElementById('reqComponent').disabled = req.fulfilledUnits > 0;
      document.getElementById('reqUnits').value = req.unitsNeeded;
      document.getElementById('reqUrgency').value = req.urgency;
      document.getElementById('reqNeededBy').value = req.neededBy;
      document.getElementById('reqContact').value = req.contact;
      document.getElementById('reqNotes').value = req.notes || '';
    }

    U.openModal('requestModal');
  }

  function handleRequestSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('reqFormId').value;
    const payload = {
      patientName: document.getElementById('reqPatientName').value.trim(),
      hospital: document.getElementById('reqHospital').value.trim(),
      bloodGroup: document.getElementById('reqBloodGroup').value,
      component: document.getElementById('reqComponent').value,
      unitsNeeded: Number(document.getElementById('reqUnits').value),
      urgency: document.getElementById('reqUrgency').value,
      neededBy: document.getElementById('reqNeededBy').value,
      contact: document.getElementById('reqContact').value.trim(),
      notes: document.getElementById('reqNotes').value.trim()
    };

    if (!payload.patientName || !payload.hospital || !payload.contact) {
      U.showToast('Patient name, hospital, and contact are required.', 'error');
      return;
    }
    if (!U.isValidBloodGroup(payload.bloodGroup) || !U.isValidComponent(payload.component)) {
      U.showToast('Invalid blood group or component.', 'error');
      return;
    }
    if (!U.isValidNumberInRange(payload.unitsNeeded, 1, 20) || !Number.isInteger(payload.unitsNeeded)) {
      U.showToast('Units needed must be a whole number from 1 to 20.', 'error');
      return;
    }
    if (!U.isValidISODate(payload.neededBy)) {
      U.showToast('Enter a valid Needed By date.', 'error');
      return;
    }

    if (id) {
      const existing = S.getState().requests.find(r => r.id === id);
      if (!existing || !isRequestOpen(existing)) {
        U.showToast('This request can no longer be edited.', 'error');
        return;
      }
      if (payload.unitsNeeded < existing.fulfilledUnits) {
        U.showToast(`Units needed cannot be less than already fulfilled units (${existing.fulfilledUnits}).`, 'error');
        return;
      }
      if (existing.fulfilledUnits > 0 && (payload.bloodGroup !== existing.bloodGroup || payload.component !== existing.component)) {
        U.showToast('Blood group and component cannot be changed after units have already been issued.', 'error');
        return;
      }

      const saved = S.commitState(draft => {
        const idx = draft.requests.findIndex(r => r.id === id);
        if (idx === -1) return false;
        const target = draft.requests[idx];
        const nextStatus = target.fulfilledUnits >= payload.unitsNeeded
          ? 'Fulfilled'
          : target.fulfilledUnits > 0 ? 'Partially Fulfilled' : 'Pending';
        draft.requests[idx] = { ...target, ...payload, status: nextStatus };
      }, `Updated request ${id} (${payload.patientName}, ${payload.unitsNeeded}x ${payload.bloodGroup} ${payload.component}).`, 'Request');

      if (!saved) return;
      U.showToast(`Request ${id} updated.`);
    } else {
      let reqId = '';
      const saved = S.commitState(draft => {
        reqId = U.generateId('REQ', draft.requests);
        draft.requests.unshift({
          id: reqId,
          ...payload,
          fulfilledUnits: 0,
          status: 'Pending',
          createdAt: U.todayISO()
        });
      }, `${payload.urgency} request created for ${payload.patientName} (${payload.unitsNeeded}x ${payload.bloodGroup} ${payload.component}).`, 'Request');

      if (!saved) return;
      U.showToast(`Blood request ${reqId} submitted.`);
    }

    U.closeModal('requestModal');
    if (HV.refreshUI) HV.refreshUI();
  }

  function getAllowedGroupsForRequest(req) {
    const compat = Inv.getCompatibilityInfo(req.bloodGroup, req.component);
    // When automated cross-group recommendations are disabled (e.g. Platelets), restrict to exact blood group only
    return {
      compat,
      allowedGroups: compat.supported ? compat.compatibleGroups : [req.bloodGroup]
    };
  }

  function openFulfillModal(requestId) {
    Inv.syncExpiredUnits();
    const state = S.getState();
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;
    if (!isRequestOpen(req)) {
      U.showToast(`Request ${req.id} is already ${req.status}.`, 'warn');
      return;
    }

    const remaining = Math.max(0, req.unitsNeeded - req.fulfilledUnits);
    if (remaining === 0) {
      U.showToast(`Request ${req.id} has no remaining units needed.`, 'warn');
      return;
    }

    activeFulfillRequestId = requestId;
    const today = U.todayISO();
    const { compat, allowedGroups } = getAllowedGroupsForRequest(req);

    // Strictly match the requested component and only issuable (Available, non-expired) bags, ordered exact match + FEFO
    const matchingUnits = state.inventory
      .filter(u => Inv.isUnitIssuable(u, today) && u.component === req.component && allowedGroups.includes(u.bloodGroup))
      .sort((a, b) => {
        const aExact = a.bloodGroup === req.bloodGroup ? 0 : 1;
        const bExact = b.bloodGroup === req.bloodGroup ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        return a.expiryDate.localeCompare(b.expiryDate);
      });

    document.getElementById('fulfillRequestSummary').innerHTML = `
      <strong>${U.escapeHtml(req.id)}</strong> &bull; Patient: <strong>${U.escapeHtml(req.patientName)}</strong> (${U.escapeHtml(req.hospital)})<br>
      Required: <strong>${U.escapeHtml(req.bloodGroup)} ${U.escapeHtml(req.component)}</strong> &bull; Remaining needed: <strong>${remaining}</strong> unit(s)
      ${req.notes ? `<div class="cell-sub mt-xs">Note: ${U.escapeHtml(req.notes)}</div>` : ''}
    `;

    const warnBox = document.getElementById('fulfillCompatWarning');
    if (!compat.supported) {
      warnBox.hidden = false;
      warnBox.className = 'notice-box notice-danger mb-sm';
      warnBox.innerHTML = `<strong>Compatibility Recommendations Disabled:</strong> ${U.escapeHtml(compat.warning)} Only exact-group (${U.escapeHtml(req.bloodGroup)}) units are shown below for manual selection.`;
    } else {
      warnBox.hidden = false;
      warnBox.className = 'notice-box mb-sm';
      warnBox.textContent = 'Educational reference only (not clinically validated): ABO/Rh listings do not replace laboratory crossmatching, antibody screening, or clinician approval.';
    }

    document.getElementById('fulfillInstructions').textContent = compat.supported
      ? 'Select units below after crossmatch verification (ordered by exact match, then First Expired, First Out; non-exact groups are unchecked by default).'
      : `Select exact-group (${req.bloodGroup}) available ${req.component} units below after clinical verification.`;

    const listEl = document.getElementById('fulfillUnitList');
    const confirmBtn = document.getElementById('confirmFulfillBtn');

    if (matchingUnits.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state empty-state-compact">
          No issuable <strong>${U.escapeHtml(req.component)}</strong> units found for <strong>${U.escapeHtml(req.bloodGroup)}</strong>
          (allowed groups: ${U.escapeHtml(allowedGroups.join(', '))}).
        </div>
      `;
      confirmBtn.disabled = true;
    } else {
      confirmBtn.disabled = false;
      listEl.innerHTML = matchingUnits.map((u, idx) => {
        const isExact = u.bloodGroup === req.bloodGroup;
        const autoChecked = compat.supported && isExact && idx < remaining ? 'checked' : '';
        return `
          <label class="fulfill-unit-option">
            <div class="fulfill-unit-left">
              <input type="checkbox" class="fulfill-unit-cb" value="${U.escapeHtml(u.id)}" ${autoChecked}>
              <div>
                <div class="cell-primary">
                  <span class="mono">${U.escapeHtml(u.id)}</span> &bull;
                  <span class="blood-type-pill">${U.escapeHtml(u.bloodGroup)}</span>
                  ${isExact ? '<span class="badge badge-available">Exact Match</span>' : '<span class="badge badge-pending">Compatible</span>'}
                </div>
                <div class="cell-sub">${U.escapeHtml(u.component)} (${U.escapeHtml(u.volume)} mL) &bull; Storage: ${U.escapeHtml(u.storage)} &bull; Expires ${U.formatDateShort(u.expiryDate)}</div>
              </div>
            </div>
          </label>
        `;
      }).join('');
    }

    U.openModal('fulfillModal');
  }

  function confirmFulfillRequest() {
    Inv.syncExpiredUnits();
    const state = S.getState();
    const req = state.requests.find(r => r.id === activeFulfillRequestId);
    if (!req || !isRequestOpen(req)) {
      U.showToast('This request is no longer open for fulfilment.', 'error');
      return;
    }

    const selectedIds = Array.from(new Set(
      Array.from(document.querySelectorAll('.fulfill-unit-cb:checked')).map(cb => cb.value)
    ));
    if (selectedIds.length === 0) {
      U.showToast('Select at least one valid blood unit to issue.', 'warn');
      return;
    }

    const remaining = Math.max(0, req.unitsNeeded - req.fulfilledUnits);
    if (selectedIds.length > remaining) {
      U.showToast(`This request only needs ${remaining} more unit(s). Deselect extra bags.`, 'warn');
      return;
    }

    // Verify every selected bag before updating any state
    const today = U.todayISO();
    const { allowedGroups } = getAllowedGroupsForRequest(req);
    for (const bagId of selectedIds) {
      const unit = state.inventory.find(u => u.id === bagId);
      if (!unit) {
        U.showToast(`Selected bag ${bagId} no longer exists in inventory.`, 'error');
        return;
      }
      if (!Inv.isUnitIssuable(unit, today)) {
        U.showToast(`Bag ${bagId} cannot be issued (status: ${unit.status}, expires: ${unit.expiryDate}).`, 'error');
        return;
      }
      if (unit.component !== req.component) {
        U.showToast(`Bag ${bagId} component (${unit.component}) does not match request (${req.component}).`, 'error');
        return;
      }
      if (!allowedGroups.includes(unit.bloodGroup)) {
        U.showToast(`Bag ${bagId} (${unit.bloodGroup}) is not permitted for ${req.bloodGroup} ${req.component}.`, 'error');
        return;
      }
    }

    let issuedCount = 0;
    const saved = S.commitState(draft => {
      const targetReq = draft.requests.find(r => r.id === activeFulfillRequestId);
      if (!targetReq || !isRequestOpen(targetReq)) return false;

      const bagsToIssue = selectedIds.map(id => draft.inventory.find(u => u.id === id));
      if (bagsToIssue.some(b => !Inv.isUnitIssuable(b, today))) return false;

      bagsToIssue.forEach(bag => {
        bag.status = 'Transfused';
        issuedCount += 1;
      });

      if (issuedCount === 0) return false;
      targetReq.fulfilledUnits += issuedCount;
      targetReq.status = targetReq.fulfilledUnits >= targetReq.unitsNeeded ? 'Fulfilled' : 'Partially Fulfilled';
    }, `Issued ${selectedIds.join(', ')} to ${req.id} (${req.patientName} at ${req.hospital}).`, 'Transfusion');

    if (!saved) return;
    U.showToast(`Issued ${issuedCount} unit(s) for ${req.id}.`);
    activeFulfillRequestId = null;
    U.closeModal('fulfillModal');
    if (HV.refreshUI) HV.refreshUI();
  }

  function rejectRequest(requestId) {
    const req = S.getState().requests.find(r => r.id === requestId);
    if (!req || !isRequestOpen(req)) return;
    if (!window.confirm(`Mark request ${req.id} for ${req.patientName} as Rejected?`)) return;

    const saved = S.commitState(draft => {
      const target = draft.requests.find(r => r.id === requestId);
      if (!target || !isRequestOpen(target)) return false;
      target.status = 'Rejected';
    }, `Marked blood request ${req.id} (${req.patientName}) as Rejected.`, 'Request');

    if (!saved) return;
    U.showToast(`Request ${req.id} rejected.`, 'warn');
    if (HV.refreshUI) HV.refreshUI();
  }

  function deleteRequest(requestId) {
    const req = S.getState().requests.find(r => r.id === requestId);
    if (!req) return;
    if (!window.confirm(`Delete blood request ${req.id}?`)) return;

    const saved = S.commitState(draft => {
      draft.requests = draft.requests.filter(r => r.id !== requestId);
    }, `Deleted blood request ${req.id}.`, 'Request');

    if (!saved) return;
    U.showToast(`Request ${req.id} deleted.`, 'warn');
    if (HV.refreshUI) HV.refreshUI();
  }

  HV.requests = {
    isRequestOpen,
    renderRequests,
    openRequestModal,
    handleRequestSubmit,
    openFulfillModal,
    confirmFulfillRequest,
    rejectRequest,
    deleteRequest
  };
})(window.HemoVault = window.HemoVault || {});
