(function (HV) {
  'use strict';

  const U = HV.utils;
  const S = HV.storage;

  // Preliminary screening only; does not establish final medical eligibility
  function evaluatePreliminaryScreening(donor) {
    const cooldown = Number(S.getState().settings.cooldownDays) || 56;

    if (donor.deferred) {
      return {
        code: 'Deferred',
        canDonateAfterReview: false,
        label: 'Deferred',
        badgeClass: 'badge-deferred',
        reason: 'Donor is marked medically deferred.'
      };
    }

    if (donor.age < 18 || donor.age > 65) {
      return {
        code: 'Deferred',
        canDonateAfterReview: false,
        label: 'Deferred (Age)',
        badgeClass: 'badge-deferred',
        reason: `Preliminary screen failed: age must be 18–65 (recorded: ${donor.age}).`
      };
    }

    if (donor.weight < 50) {
      return {
        code: 'Deferred',
        canDonateAfterReview: false,
        label: 'Deferred (Weight)',
        badgeClass: 'badge-deferred',
        reason: `Preliminary screen failed: weight must be at least 50 kg (recorded: ${donor.weight} kg).`
      };
    }

    if (donor.hemoglobin < 12.5) {
      return {
        code: 'Deferred',
        canDonateAfterReview: false,
        label: 'Deferred (Low Hb)',
        badgeClass: 'badge-deferred',
        reason: `Preliminary screen failed: hemoglobin must be ≥ 12.5 g/dL (recorded: ${donor.hemoglobin} g/dL).`
      };
    }

    if (donor.lastDonation) {
      const daysSince = U.daysBetween(donor.lastDonation, U.todayISO());
      if (daysSince < 0) {
        return {
          code: 'Review',
          canDonateAfterReview: true,
          label: 'Requires Review',
          badgeClass: 'badge-review',
          reason: 'Last donation date is in the future; medical officer verification required.'
        };
      }
      if (daysSince < cooldown) {
        const remaining = cooldown - daysSince;
        return {
          code: 'Deferred',
          canDonateAfterReview: false,
          label: `Deferred (${remaining}d cooldown)`,
          badgeClass: 'badge-cooldown',
          reason: `Within ${cooldown}-day cooldown (${daysSince}d elapsed, ${remaining}d remaining).`
        };
      }
    }

    if (donor.reviewRequired) {
      return {
        code: 'Review',
        canDonateAfterReview: true,
        label: 'Requires Review',
        badgeClass: 'badge-review',
        reason: 'Flagged for medical officer review prior to donation approval.'
      };
    }

    const reviewReasons = [];
    if (!donor.lastDonation) reviewReasons.push('no prior donation date recorded');
    if (donor.hemoglobin < 13.0) reviewReasons.push(`borderline Hb (${donor.hemoglobin} g/dL)`);
    if (donor.weight < 52) reviewReasons.push(`borderline weight (${donor.weight} kg)`);
    if (donor.age >= 60) reviewReasons.push(`senior age (${donor.age} yrs)`);

    if (reviewReasons.length > 0) {
      return {
        code: 'Review',
        canDonateAfterReview: true,
        label: 'Requires Review',
        badgeClass: 'badge-review',
        reason: `Preliminary review needed (${reviewReasons.join(', ')}). Qualified medical assessment required before collection.`
      };
    }

    return {
      code: 'Preliminary',
      canDonateAfterReview: true,
      label: 'Preliminary Pass',
      badgeClass: 'badge-eligible',
      reason: 'Passes basic preliminary thresholds only. Final donation approval requires qualified medical assessment.'
    };
  }

  function renderDonors() {
    const state = S.getState();
    const search = document.getElementById('donorSearch').value.trim().toLowerCase();
    const bgFilter = document.getElementById('donorFilterBloodGroup').value;
    const screenFilter = document.getElementById('donorFilterEligibility').value;

    const evaluated = state.donors.map(donor => ({
      donor,
      screen: evaluatePreliminaryScreening(donor)
    }));

    const filtered = evaluated.filter(({ donor, screen }) => {
      if (bgFilter !== 'ALL' && donor.bloodGroup !== bgFilter) return false;
      if (screenFilter !== 'ALL' && screen.code !== screenFilter) return false;
      if (search) {
        const hay = `${donor.id} ${donor.name} ${donor.phone} ${donor.city} ${donor.bloodGroup}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const prelimPass = evaluated.filter(x => x.screen.code === 'Preliminary').length;
    const reviewCount = evaluated.filter(x => x.screen.code === 'Review').length;
    const deferredCount = evaluated.filter(x => x.screen.code === 'Deferred').length;

    document.getElementById('donorSummaryStrip').innerHTML = `
      <span>Showing: <strong>${filtered.length}</strong> of ${state.donors.length} donors</span>
      <span>Preliminary Pass: <strong>${prelimPass}</strong></span>
      <span>Requires Review: <strong>${reviewCount}</strong></span>
      <span>Deferred: <strong>${deferredCount}</strong></span>
    `;

    const tbody = document.getElementById('donorsTableBody');
    const emptyEl = document.getElementById('donorsEmptyState');
    if (filtered.length === 0) {
      U.setTableEmptyState(tbody, emptyEl, true, 'No donors match your search criteria.');
      return;
    }

    U.setTableEmptyState(tbody, emptyEl, false);
    tbody.innerHTML = filtered.map(({ donor, screen }) => `
      <tr>
        <td class="mono cell-primary">${U.escapeHtml(donor.id)}</td>
        <td>
          <div class="cell-primary">${U.escapeHtml(donor.name)}</div>
          <div class="cell-sub">${U.escapeHtml(donor.city)}</div>
        </td>
        <td><span class="blood-type-pill">${U.escapeHtml(donor.bloodGroup)}</span></td>
        <td>${U.escapeHtml(donor.age)} yrs / ${U.escapeHtml(donor.gender)}</td>
        <td>
          <div>${U.escapeHtml(donor.phone)}</div>
          <div class="cell-sub">${U.escapeHtml(donor.email || '—')}</div>
        </td>
        <td>${U.escapeHtml(donor.weight)} kg &bull; ${U.escapeHtml(donor.hemoglobin)} g/dL</td>
        <td>${U.formatDateShort(donor.lastDonation)}</td>
        <td class="mono">${U.escapeHtml(donor.totalDonations)}</td>
        <td><span class="badge ${screen.badgeClass}" title="${U.escapeHtml(screen.reason)}">${U.escapeHtml(screen.label)}</span></td>
        <td class="text-right">
          <div class="row-actions">
            <button class="btn btn-xs btn-primary" data-donor-donate="${U.escapeHtml(donor.id)}" ${screen.canDonateAfterReview ? '' : 'disabled'}>Donate</button>
            <button class="btn btn-xs btn-outline" data-donor-view="${U.escapeHtml(donor.id)}">Profile</button>
            <button class="btn btn-xs btn-outline" data-donor-edit="${U.escapeHtml(donor.id)}">Edit</button>
            <button class="btn btn-xs btn-outline" data-donor-del="${U.escapeHtml(donor.id)}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  function openDonorModal(donorId = null) {
    const form = document.getElementById('donorForm');
    form.reset();
    document.getElementById('donorFormId').value = '';
    document.getElementById('donorModalTitle').textContent = 'Register New Donor';

    if (donorId) {
      const donor = S.getState().donors.find(d => d.id === donorId);
      if (!donor) return;
      document.getElementById('donorModalTitle').textContent = `Edit Donor (${donor.id})`;
      document.getElementById('donorFormId').value = donor.id;
      document.getElementById('donorName').value = donor.name;
      document.getElementById('donorBloodGroup').value = donor.bloodGroup;
      document.getElementById('donorAge').value = donor.age;
      document.getElementById('donorGender').value = donor.gender;
      document.getElementById('donorWeight').value = donor.weight;
      document.getElementById('donorHb').value = donor.hemoglobin;
      document.getElementById('donorPhone').value = donor.phone;
      document.getElementById('donorEmail').value = donor.email || '';
      document.getElementById('donorCity').value = donor.city;
      document.getElementById('donorLastDonation').value = donor.lastDonation || '';
      document.getElementById('donorReviewRequired').checked = Boolean(donor.reviewRequired);
      document.getElementById('donorDeferred').checked = Boolean(donor.deferred);
    }

    U.openModal('donorModal');
  }

  function handleDonorSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('donorFormId').value;
    const payload = {
      name: document.getElementById('donorName').value.trim(),
      bloodGroup: document.getElementById('donorBloodGroup').value,
      age: Number(document.getElementById('donorAge').value),
      gender: document.getElementById('donorGender').value,
      weight: Number(document.getElementById('donorWeight').value),
      hemoglobin: Number(document.getElementById('donorHb').value),
      phone: document.getElementById('donorPhone').value.trim(),
      email: document.getElementById('donorEmail').value.trim(),
      city: document.getElementById('donorCity').value.trim(),
      lastDonation: document.getElementById('donorLastDonation').value,
      reviewRequired: document.getElementById('donorReviewRequired').checked,
      deferred: document.getElementById('donorDeferred').checked
    };

    if (!payload.name || !payload.phone || !payload.city) {
      U.showToast('Name, phone, and city are required.', 'error');
      return;
    }
    if (!U.isValidBloodGroup(payload.bloodGroup)) {
      U.showToast('Select a valid blood group.', 'error');
      return;
    }
    if (!U.isValidNumberInRange(payload.age, 18, 65) || !U.isValidNumberInRange(payload.weight, 40, 200) || !U.isValidNumberInRange(payload.hemoglobin, 8, 20)) {
      U.showToast('Check age (18–65), weight (40–200 kg), and hemoglobin (8–20 g/dL).', 'error');
      return;
    }
    if (payload.lastDonation && !U.isValidISODate(payload.lastDonation)) {
      U.showToast('Enter a valid last donation date.', 'error');
      return;
    }

    if (id) {
      const saved = S.commitState(draft => {
        const idx = draft.donors.findIndex(d => d.id === id);
        if (idx === -1) return false;
        draft.donors[idx] = { ...draft.donors[idx], ...payload };
      }, `Updated donor profile ${id} (${payload.name}).`, 'Donor');
      if (!saved) return;
      U.showToast(`Donor ${payload.name} updated.`);
    } else {
      let newId = '';
      const saved = S.commitState(draft => {
        newId = U.generateId('DNR', draft.donors);
        draft.donors.unshift({
          id: newId,
          ...payload,
          totalDonations: payload.lastDonation ? 1 : 0
        });
      }, `Registered new donor (${payload.name}, ${payload.bloodGroup}).`, 'Donor');
      if (!saved) return;
      U.showToast(`Donor ${payload.name} (${newId}) registered.`);
    }

    U.closeModal('donorModal');
    if (HV.refreshUI) HV.refreshUI();
  }

  function deleteDonor(donorId) {
    const donor = S.getState().donors.find(d => d.id === donorId);
    if (!donor) return;
    if (!window.confirm(`Delete donor ${donor.name} (${donor.id})? Existing blood bags will retain their donor name.`)) return;

    const saved = S.commitState(draft => {
      draft.donors = draft.donors.filter(d => d.id !== donorId);
    }, `Removed donor ${donor.id} (${donor.name}) from registry.`, 'Donor');

    if (!saved) return;
    U.showToast(`Donor ${donor.name} removed.`, 'warn');
    if (HV.refreshUI) HV.refreshUI();
  }

  function openDonorProfileModal(donorId) {
    const state = S.getState();
    const donor = state.donors.find(d => d.id === donorId);
    if (!donor) return;
    const screen = evaluatePreliminaryScreening(donor);
    const bags = state.inventory.filter(u => u.donorId === donor.id);

    document.getElementById('donorDetailTitle').textContent = `${donor.name} (${donor.id})`;
    document.getElementById('donorDetailBody').innerHTML = `
      <div class="profile-grid">
        <div class="profile-item"><span>Blood Group</span><strong>${U.escapeHtml(donor.bloodGroup)}</strong></div>
        <div class="profile-item"><span>Preliminary Screen</span><strong><span class="badge ${screen.badgeClass}">${U.escapeHtml(screen.label)}</span></strong></div>
        <div class="profile-item"><span>Age / Gender</span><strong>${U.escapeHtml(donor.age)} yrs &bull; ${U.escapeHtml(donor.gender)}</strong></div>
        <div class="profile-item"><span>Vitals</span><strong>${U.escapeHtml(donor.weight)} kg &bull; Hb ${U.escapeHtml(donor.hemoglobin)} g/dL</strong></div>
        <div class="profile-item"><span>Contact</span><strong>${U.escapeHtml(donor.phone)}</strong></div>
        <div class="profile-item"><span>Location</span><strong>${U.escapeHtml(donor.city)}</strong></div>
        <div class="profile-item"><span>Last Donation</span><strong>${U.formatDateShort(donor.lastDonation)}</strong></div>
        <div class="profile-item"><span>Total Donations</span><strong>${U.escapeHtml(donor.totalDonations)}</strong></div>
      </div>
      <p class="cell-sub mb-md">${U.escapeHtml(screen.reason)}</p>
      <h4 class="subsection-title">Linked Blood Units (${bags.length})</h4>
      ${bags.length === 0
        ? '<p class="cell-sub">No blood units currently linked to this donor.</p>'
        : `<div class="mini-list">${bags.map(b => `
            <div class="mini-item">
              <div>
                <div class="mini-item-title">${U.escapeHtml(b.id)} &bull; ${U.escapeHtml(b.component)} (${U.escapeHtml(b.volume)} mL)</div>
                <div class="mini-item-sub">Collected ${U.formatDateShort(b.collectedDate)} &bull; Expires ${U.formatDateShort(b.expiryDate)}</div>
              </div>
              <span class="badge badge-neutral">${U.escapeHtml(b.status)}</span>
            </div>
          `).join('')}</div>`
      }
    `;
    U.openModal('donorDetailModal');
  }

  function updateDonationScreeningHint() {
    const donorId = document.getElementById('donationDonorSelect').value;
    const donor = S.getState().donors.find(d => d.id === donorId);
    const hint = document.getElementById('donationEligibilityHint');
    const submitBtn = document.getElementById('submitDonationBtn');

    if (!donor) return;
    const screen = evaluatePreliminaryScreening(donor);
    hint.textContent = screen.reason;
    hint.className = `field-hint ${screen.code === 'Preliminary' ? 'hint-ok' : screen.code === 'Review' ? 'hint-warn' : 'hint-error'}`;
    submitBtn.disabled = !screen.canDonateAfterReview;
  }

  function openRecordDonationModal(preselectDonorId = null) {
    const donors = S.getState().donors;
    if (donors.length === 0) {
      U.showToast('Please register a donor first.', 'warn');
      openDonorModal();
      return;
    }

    document.getElementById('recordDonationForm').reset();

    const select = document.getElementById('donationDonorSelect');
    select.innerHTML = donors.map(d => {
      const screen = evaluatePreliminaryScreening(d);
      return `<option value="${U.escapeHtml(d.id)}">${U.escapeHtml(d.name)} (${U.escapeHtml(d.bloodGroup)}) — ${U.escapeHtml(screen.label)}</option>`;
    }).join('');

    if (preselectDonorId) {
      select.value = preselectDonorId;
    } else {
      const firstReady = donors.find(d => evaluatePreliminaryScreening(d).canDonateAfterReview);
      if (firstReady) select.value = firstReady.id;
    }

    document.getElementById('donationDate').value = U.todayISO();
    document.getElementById('donationVolume').value = 450;
    document.getElementById('donationStorage').value = 'Refrig-A1';
    document.getElementById('donationMedicalApproval').checked = false;
    updateDonationScreeningHint();
    U.openModal('recordDonationModal');
  }

  function handleRecordDonationSubmit(e) {
    e.preventDefault();
    const donorId = document.getElementById('donationDonorSelect').value;
    const donor = S.getState().donors.find(d => d.id === donorId);
    if (!donor) return;

    const screen = evaluatePreliminaryScreening(donor);
    if (!screen.canDonateAfterReview) {
      U.showToast(screen.reason, 'error');
      return;
    }

    if (!document.getElementById('donationMedicalApproval').checked) {
      U.showToast('Qualified medical assessment and final approval must be confirmed before recording.', 'error');
      return;
    }

    const component = document.getElementById('donationComponent').value;
    const volume = Number(document.getElementById('donationVolume').value);
    const collectedDate = document.getElementById('donationDate').value;
    const storage = document.getElementById('donationStorage').value.trim();
    const status = document.getElementById('donationScreening').value;

    if (!U.isValidComponent(component) || !U.isValidNumberInRange(volume, 200, 500) || !storage) {
      U.showToast('Provide valid component, volume (200–500 mL), and storage location.', 'error');
      return;
    }
    if (!U.isValidISODate(collectedDate) || collectedDate > U.todayISO()) {
      U.showToast('Collection date must be valid and not in the future.', 'error');
      return;
    }

    const shelfDays = U.SHELF_LIFE_DAYS[component] || 35;
    const expiryDate = U.addDaysISO(collectedDate, shelfDays);
    const finalStatus = expiryDate < U.todayISO() ? 'Expired' : status;

    let bagId = '';
    const saved = S.commitState(draft => {
      const targetDonor = draft.donors.find(d => d.id === donorId);
      if (!targetDonor) return false;

      bagId = U.generateId('BAG', draft.inventory);
      draft.inventory.unshift({
        id: bagId,
        bloodGroup: targetDonor.bloodGroup,
        component,
        volume,
        collectedDate,
        expiryDate,
        donorId: targetDonor.id,
        donorName: targetDonor.name,
        storage,
        status: finalStatus
      });

      targetDonor.lastDonation = collectedDate;
      targetDonor.totalDonations = (Number(targetDonor.totalDonations) || 0) + 1;
      targetDonor.reviewRequired = false;
    }, `Recorded donation with operator-confirmed medical assessment (${donor.bloodGroup} ${component}, ${volume} mL) from ${donor.name}.`, 'Donation');

    if (!saved) return;
    U.showToast(`Donation logged! Bag ${bagId} added as ${finalStatus}.`);
    U.closeModal('recordDonationModal');
    if (HV.refreshUI) HV.refreshUI();
  }

  HV.donors = {
    evaluatePreliminaryScreening,
    renderDonors,
    openDonorModal,
    handleDonorSubmit,
    deleteDonor,
    openDonorProfileModal,
    openRecordDonationModal,
    updateDonationScreeningHint,
    handleRecordDonationSubmit
  };
})(window.HemoVault = window.HemoVault || {});
