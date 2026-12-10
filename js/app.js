(function (HV) {
  'use strict';

  const U = HV.utils;
  const S = HV.storage;
  const Inv = HV.inventory;
  const Donors = HV.donors;
  const Reqs = HV.requests;

  let currentView = 'dashboard';

  const VIEW_META = {
    dashboard: {
      title: 'Operational Dashboard',
      subtitle: 'Blood inventory, preliminary donor screening, and hospital requests'
    },
    inventory: {
      title: 'Blood Bag Inventory',
      subtitle: 'Track individual units, components, shelf life, and cold-chain storage'
    },
    donors: {
      title: 'Donor Registry',
      subtitle: 'Preliminary donor screening, vitals, and medically approved donation logs'
    },
    requests: {
      title: 'Hospital Blood Requests',
      subtitle: 'Triage urgent transfusions and issue crossmatch-verified units'
    },
    compatibility: {
      title: 'Compatibility & Audit Logs',
      subtitle: 'Component-specific ABO/Rh reference and chronological system log'
    },
    settings: {
      title: 'Data & Settings',
      subtitle: 'Facility thresholds, browser LocalStorage backup/import, and sample reset'
    }
  };

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').hidden = true;
    document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', 'false');
  }

  function closeSiteNav() {
    const links = document.getElementById('siteNavLinks');
    const toggle = document.getElementById('siteNavToggle');
    if (links) links.classList.remove('open');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  function scrollToSection(targetId) {
    const target = document.getElementById(targetId);
    if (!target) return;
    closeSiteNav();
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function initScrollReveal() {
    const revealEls = document.querySelectorAll('[data-reveal]');
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      revealEls.forEach(el => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    revealEls.forEach(el => observer.observe(el));
  }

  function initSectionSpy() {
    const sections = ['hero', 'about', 'dashboardWorkspace']
      .map(id => document.getElementById(id))
      .filter(Boolean);
    const navLinks = Array.from(document.querySelectorAll('.site-nav-link[data-scroll-target]'));
    if (sections.length === 0 || navLinks.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const spy = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const activeId = entry.target.id;
        navLinks.forEach(link => {
          link.classList.toggle('active', link.dataset.scrollTarget === activeId);
        });
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });

    sections.forEach(sec => spy.observe(sec));
  }

  function renderCorruptionBanner() {
    const banner = document.getElementById('storageCorruptionBanner');
    const errorEl = document.getElementById('corruptionErrorText');
    const info = S.getCorruptionInfo();

    if (!info.active) {
      banner.hidden = true;
      return;
    }

    banner.hidden = false;
    errorEl.textContent = `Saved LocalStorage data could not be loaded (${info.error}). Your original raw data is preserved untouched. Download a backup before resetting.`;
  }

  function updateNavBadges() {
    const state = S.getState();
    const availCount = state.inventory.filter(u => u.status === 'Available').length;
    const pendingReqs = state.requests.filter(Reqs.isRequestOpen).length;

    document.getElementById('navInventoryBadge').textContent = availCount;
    document.getElementById('navDonorsBadge').textContent = state.donors.length;
    document.getElementById('navRequestsBadge').textContent = pendingReqs;
  }

  function renderAlertBanner() {
    const banner = document.getElementById('alertBanner');
    if (S.isCorrupted()) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }

    const state = S.getState();
    const threshold = Number(state.settings.lowStockThreshold) || 2;
    const today = U.todayISO();

    const available = state.inventory.filter(u => Inv.isUnitIssuable(u, today));
    const emptyOrLowGroups = U.BLOOD_GROUPS.filter(bg =>
      available.filter(u => u.bloodGroup === bg).length < threshold
    );
    const emergencyReqs = state.requests.filter(r => Reqs.isRequestOpen(r) && r.urgency === 'Emergency');
    const expiringSoon = available.filter(u => {
      const diff = U.daysBetween(today, u.expiryDate);
      return diff >= 0 && diff <= 7;
    });

    const alerts = [];
    if (emergencyReqs.length > 0) {
      alerts.push(`<strong>${emergencyReqs.length} Emergency request(s)</strong> awaiting crossmatch`);
    }
    if (emptyOrLowGroups.length > 0) {
      alerts.push(`Low/Critical stock in: <strong>${emptyOrLowGroups.join(', ')}</strong> (&lt;${threshold} units)`);
    }
    if (expiringSoon.length > 0) {
      alerts.push(`<strong>${expiringSoon.length} unit(s)</strong> expiring within 7 days`);
    }

    if (alerts.length === 0) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }

    banner.hidden = false;
    const targetView = emergencyReqs.length > 0 ? 'requests' : 'inventory';
    banner.innerHTML = `
      <div>${alerts.join(' &nbsp;&bull;&nbsp; ')}</div>
      <button class="btn btn-sm btn-outline" data-banner-view="${targetView}">Review Queue</button>
    `;
  }

  function renderDashboard() {
    const state = S.getState();
    const today = U.todayISO();
    const availableUnits = state.inventory.filter(u => Inv.isUnitIssuable(u, today));
    const prelimCleared = state.donors.filter(d => Donors.evaluatePreliminaryScreening(d).code === 'Preliminary');
    const pendingReqs = state.requests.filter(Reqs.isRequestOpen);
    const emergencyCount = pendingReqs.filter(r => r.urgency === 'Emergency').length;
    const expiringUnits = availableUnits
      .map(u => ({ ...u, daysLeft: U.daysBetween(today, u.expiryDate) }))
      .filter(u => u.daysLeft >= 0 && u.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);
    const totalVolumeLiters = (availableUnits.reduce((sum, u) => sum + Number(u.volume || 0), 0) / 1000).toFixed(1);

    document.getElementById('dashboardKpis').innerHTML = `
      <div class="kpi-card accent-crimson">
        <span class="kpi-label">Available Blood Units</span>
        <strong class="kpi-value">${availableUnits.length}</strong>
        <span class="kpi-meta">${totalVolumeLiters} L total ready stock</span>
      </div>
      <div class="kpi-card accent-emerald">
        <span class="kpi-label">Prelim. Screen Passed</span>
        <strong class="kpi-value">${prelimCleared.length} <span class="kpi-unit">/ ${state.donors.length}</span></strong>
        <span class="kpi-meta">Basic thresholds only (medical assessment req.)</span>
      </div>
      <div class="kpi-card accent-amber">
        <span class="kpi-label">Open Blood Requests</span>
        <strong class="kpi-value">${pendingReqs.length}</strong>
        <span class="kpi-meta">${emergencyCount} marked Emergency STAT</span>
      </div>
      <div class="kpi-card accent-blue">
        <span class="kpi-label">Expiring (&le; 7 Days)</span>
        <strong class="kpi-value">${expiringUnits.length}</strong>
        <span class="kpi-meta">Priority FEFO allocation</span>
      </div>
    `;

    // Blood Group Stock Grid
    const threshold = Number(state.settings.lowStockThreshold) || 2;
    const maxScale = Math.max(8, threshold * 3);
    document.getElementById('bloodGroupStockGrid').innerHTML = U.BLOOD_GROUPS.map(bg => {
      const units = availableUnits.filter(u => u.bloodGroup === bg);
      const count = units.length;
      const pct = Math.min(100, Math.round((count / maxScale) * 100));
      const statusClass = count === 0 ? 'stock-empty' : count < threshold ? 'stock-low' : 'stock-ok';
      const statusText = count === 0 ? 'Out of Stock' : count < threshold ? 'Low Stock' : 'Healthy';
      const vol = units.reduce((acc, u) => acc + Number(u.volume || 0), 0);

      return `
        <button class="blood-card ${statusClass}" data-filter-bg="${bg}" type="button">
          <div class="blood-card-top">
            <span class="blood-type-pill">${bg}</span>
            <span class="cell-sub">${statusText}</span>
          </div>
          <div class="blood-card-count">${count} <span class="kpi-unit">units</span></div>
          <div class="blood-card-sub">${vol} mL available</div>
          <div class="stock-bar-track"><div class="stock-bar-fill" style="width:${pct}%"></div></div>
        </button>
      `;
    }).join('');

    // Component Breakdown Chart
    const totalAvail = Math.max(1, availableUnits.length);
    document.getElementById('componentChartContainer').innerHTML = U.COMPONENTS.map(comp => {
      const count = availableUnits.filter(u => u.component === comp).length;
      const pct = availableUnits.length ? Math.round((count / totalAvail) * 100) : 0;
      return `
        <div class="chart-row">
          <div class="chart-row-head">
            <span>${U.escapeHtml(comp)}</span>
            <span>${count} units (${pct}%)</span>
          </div>
          <div class="chart-track"><div class="chart-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');

    // Expiring Soon List
    const expContainer = document.getElementById('expiringList');
    expContainer.innerHTML = expiringUnits.length === 0
      ? '<p class="cell-sub">No available units expiring within the next 7 days.</p>'
      : expiringUnits.slice(0, 5).map(u => `
          <div class="mini-item">
            <div class="mini-item-main">
              <div class="mini-item-title">${U.escapeHtml(u.id)} &bull; ${U.escapeHtml(u.bloodGroup)} ${U.escapeHtml(u.component)}</div>
              <div class="mini-item-sub">Expires ${U.formatDateShort(u.expiryDate)} (${u.daysLeft === 0 ? 'Today' : `${u.daysLeft}d left`}) &bull; ${U.escapeHtml(u.storage)}</div>
            </div>
            <span class="badge badge-reserved">${u.daysLeft}d</span>
          </div>
        `).join('');

    // Pending Requests Queue
    const urgencyRank = { Emergency: 0, Urgent: 1, Routine: 2 };
    const sortedPending = [...pendingReqs].sort((a, b) => (urgencyRank[a.urgency] ?? 9) - (urgencyRank[b.urgency] ?? 9));
    const reqContainer = document.getElementById('dashboardPendingRequests');
    reqContainer.innerHTML = sortedPending.length === 0
      ? '<p class="cell-sub">All hospital blood requests have been fulfilled.</p>'
      : sortedPending.slice(0, 4).map(r => {
          const remaining = Math.max(0, r.unitsNeeded - r.fulfilledUnits);
          const badgeCls = r.urgency === 'Emergency' ? 'badge-emergency' : r.urgency === 'Urgent' ? 'badge-urgent' : 'badge-routine';
          return `
            <div class="mini-item">
              <div class="mini-item-main">
                <div class="mini-item-title">${U.escapeHtml(r.patientName)} (${U.escapeHtml(r.bloodGroup)})</div>
                <div class="mini-item-sub">${U.escapeHtml(r.hospital)} &bull; Need ${remaining} ${U.escapeHtml(r.component)}</div>
              </div>
              <div class="inline-actions">
                <span class="badge ${badgeCls}">${U.escapeHtml(r.urgency)}</span>
                <button class="btn btn-xs btn-primary" data-dash-fulfill="${U.escapeHtml(r.id)}">Issue</button>
              </div>
            </div>
          `;
        }).join('');

    // Recent Activity Feed
    const actContainer = document.getElementById('dashboardActivityFeed');
    actContainer.innerHTML = state.logs.length === 0
      ? '<p class="cell-sub">No activity logged yet.</p>'
      : state.logs.slice(0, 5).map(log => `
          <div class="activity-item">
            <span class="activity-dot"></span>
            <div>
              <div class="activity-text">${U.escapeHtml(log.message)}</div>
              <div class="activity-time">${U.escapeHtml(log.type)} &bull; ${U.escapeHtml(log.timestamp)}</div>
            </div>
          </div>
        `).join('');
  }

  function renderSettingsView() {
    const state = S.getState();
    document.getElementById('settingFacilityName').value = state.settings.facilityName;
    document.getElementById('settingLowStock').value = state.settings.lowStockThreshold;
    document.getElementById('settingCooldownDays').value = state.settings.cooldownDays;

    const stats = S.getStorageStats();
    document.getElementById('storageStatsBox').innerHTML = `
      <div class="data-stat-box"><span>Blood Units Stored</span><strong>${stats.inventoryCount}</strong></div>
      <div class="data-stat-box"><span>Registered Donors</span><strong>${stats.donorsCount}</strong></div>
      <div class="data-stat-box"><span>Blood Requests</span><strong>${stats.requestsCount}</strong></div>
      <div class="data-stat-box"><span>LocalStorage Size</span><strong>${stats.sizeKB} KB</strong></div>
    `;
  }

  function renderAll() {
    Inv.syncExpiredUnits();
    renderCorruptionBanner();
    updateNavBadges();
    renderAlertBanner();

    const meta = VIEW_META[currentView] || VIEW_META.dashboard;
    const state = S.getState();
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSubtitle').textContent = `${state.settings.facilityName} — ${meta.subtitle}`;

    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'inventory') Inv.renderInventory();
    if (currentView === 'donors') Donors.renderDonors();
    if (currentView === 'requests') Reqs.renderRequests();
    if (currentView === 'compatibility') Inv.renderCompatibilityView();
    if (currentView === 'settings') renderSettingsView();
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view').forEach(el => {
      const isTarget = el.id === `view-${viewName}`;
      el.hidden = !isTarget;
      el.classList.toggle('active', isTarget);
    });
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    closeMobileSidebar();
    renderAll();
  }

  function handleSettingsSubmit(e) {
    e.preventDefault();
    const facilityName = document.getElementById('settingFacilityName').value.trim();
    const lowStockThreshold = Number(document.getElementById('settingLowStock').value);
    const cooldownDays = Number(document.getElementById('settingCooldownDays').value);

    if (!facilityName) {
      U.showToast('Facility name is required.', 'error');
      return;
    }
    if (!Number.isInteger(lowStockThreshold) || !U.isValidNumberInRange(lowStockThreshold, 1, 100)) {
      U.showToast('Low stock threshold must be a whole number between 1 and 100.', 'error');
      return;
    }
    if (!Number.isInteger(cooldownDays) || !U.isValidNumberInRange(cooldownDays, 28, 180)) {
      U.showToast('Cooldown period must be a whole number between 28 and 180 days.', 'error');
      return;
    }

    const saved = S.commitState(draft => {
      draft.settings = { facilityName, lowStockThreshold, cooldownDays };
    }, 'Updated facility settings and alert thresholds.', 'Settings');

    if (!saved) return;
    U.showToast('Settings saved.');
    renderAll();
  }

  function bindFilterGroup(ids, renderFn) {
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.tagName === 'SELECT') {
        el.addEventListener('change', renderFn);
      } else {
        // Avoid 'change' on search inputs so blurring into a row button does not re-render mid-click
        el.addEventListener('input', renderFn);
      }
    });
  }

  function bindEvents() {
    // Homepage navigation, smooth scroll & feature jumps
    const siteNavToggle = document.getElementById('siteNavToggle');
    if (siteNavToggle) {
      siteNavToggle.addEventListener('click', () => {
        const links = document.getElementById('siteNavLinks');
        const isOpen = links.classList.toggle('open');
        siteNavToggle.setAttribute('aria-expanded', String(isOpen));
      });
    }

    document.querySelectorAll('[data-scroll-target]').forEach(el => {
      el.addEventListener('click', e => {
        e.preventDefault();
        scrollToSection(el.dataset.scrollTarget);
      });
    });

    // Dashboard Navigation & Sidebar
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-jump-view]').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.jumpView));
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarBackdrop').hidden = false;
      document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', 'true');
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

    // Corruption recovery actions
    document.getElementById('downloadCorruptedBtn').addEventListener('click', S.downloadCorruptedBackup);
    document.getElementById('recoverSampleBtn').addEventListener('click', () => {
      if (S.recoverWithSampleData()) renderAll();
    });
    document.getElementById('recoverEmptyBtn').addEventListener('click', () => {
      if (S.recoverWithEmptyData()) renderAll();
    });

    // Quick Action Buttons
    document.getElementById('quickDonorBtn').addEventListener('click', () => Donors.openDonorModal());
    document.getElementById('addDonorBtn').addEventListener('click', () => Donors.openDonorModal());
    document.getElementById('quickDonationBtn').addEventListener('click', () => Donors.openRecordDonationModal());
    document.getElementById('mobileQuickAddBtn').addEventListener('click', () => Donors.openRecordDonationModal());
    document.getElementById('quickRequestBtn').addEventListener('click', () => Reqs.openRequestModal());
    document.getElementById('addRequestBtn').addEventListener('click', () => Reqs.openRequestModal());
    document.getElementById('addUnitBtn').addEventListener('click', () => Inv.openUnitModal());

    // Modals
    document.querySelectorAll('[data-close-modal]').forEach(el => {
      el.addEventListener('click', () => U.closeModal(el.dataset.closeModal));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not([hidden])').forEach(m => { m.hidden = true; });
      }
    });

    // Forms
    document.getElementById('donorForm').addEventListener('submit', Donors.handleDonorSubmit);
    document.getElementById('recordDonationForm').addEventListener('submit', Donors.handleRecordDonationSubmit);
    document.getElementById('donationDonorSelect').addEventListener('change', Donors.updateDonationScreeningHint);
    document.getElementById('unitForm').addEventListener('submit', Inv.handleUnitSubmit);
    document.getElementById('requestForm').addEventListener('submit', Reqs.handleRequestSubmit);
    document.getElementById('confirmFulfillBtn').addEventListener('click', Reqs.confirmFulfillRequest);
    document.getElementById('settingsForm').addEventListener('submit', handleSettingsSubmit);

    // Auto-calculate expiry date when adding a new unit
    const syncUnitExpiry = () => {
      if (document.getElementById('unitFormId').value) return;
      const comp = document.getElementById('unitComponent').value;
      const collected = document.getElementById('unitCollectedDate').value || U.todayISO();
      document.getElementById('unitExpiryDate').value = U.addDaysISO(collected, U.SHELF_LIFE_DAYS[comp] || 35);
    };
    document.getElementById('unitComponent').addEventListener('change', syncUnitExpiry);
    document.getElementById('unitCollectedDate').addEventListener('change', syncUnitExpiry);

    // Filters
    bindFilterGroup(['inventorySearch', 'invFilterBloodGroup', 'invFilterComponent', 'invFilterStatus'], Inv.renderInventory);
    bindFilterGroup(['donorSearch', 'donorFilterBloodGroup', 'donorFilterEligibility'], Donors.renderDonors);
    bindFilterGroup(['requestSearch', 'reqFilterUrgency', 'reqFilterStatus'], Reqs.renderRequests);
    bindFilterGroup(['compatRecipientGroup', 'compatComponent'], Inv.renderCompatibilityView);

    // Delegated Actions for Tables & Dashboard Cards
    document.getElementById('alertBanner').addEventListener('click', e => {
      const btn = e.target.closest('[data-banner-view]');
      if (btn) switchView(btn.dataset.bannerView);
    });

    document.getElementById('bloodGroupStockGrid').addEventListener('click', e => {
      const card = e.target.closest('[data-filter-bg]');
      if (!card) return;
      document.getElementById('inventorySearch').value = '';
      document.getElementById('invFilterComponent').value = 'ALL';
      document.getElementById('invFilterBloodGroup').value = card.dataset.filterBg;
      document.getElementById('invFilterStatus').value = 'Available';
      switchView('inventory');
    });

    document.getElementById('dashboardPendingRequests').addEventListener('click', e => {
      const btn = e.target.closest('[data-dash-fulfill]');
      if (btn) Reqs.openFulfillModal(btn.dataset.dashFulfill);
    });

    document.getElementById('inventoryTableBody').addEventListener('click', e => {
      const statusBtn = e.target.closest('[data-unit-status]');
      if (statusBtn) return Inv.changeUnitStatus(statusBtn.dataset.unitStatus, statusBtn.dataset.nextStatus);
      const editBtn = e.target.closest('[data-unit-edit]');
      if (editBtn) return Inv.openUnitModal(editBtn.dataset.unitEdit);
      const delBtn = e.target.closest('[data-unit-del]');
      if (delBtn) return Inv.deleteUnit(delBtn.dataset.unitDel);
    });

    document.getElementById('donorsTableBody').addEventListener('click', e => {
      const donateBtn = e.target.closest('[data-donor-donate]');
      if (donateBtn) return Donors.openRecordDonationModal(donateBtn.dataset.donorDonate);
      const viewBtn = e.target.closest('[data-donor-view]');
      if (viewBtn) return Donors.openDonorProfileModal(viewBtn.dataset.donorView);
      const editBtn = e.target.closest('[data-donor-edit]');
      if (editBtn) return Donors.openDonorModal(editBtn.dataset.donorEdit);
      const delBtn = e.target.closest('[data-donor-del]');
      if (delBtn) return Donors.deleteDonor(delBtn.dataset.donorDel);
    });

    document.getElementById('requestsTableBody').addEventListener('click', e => {
      const fulfillBtn = e.target.closest('[data-req-fulfill]');
      if (fulfillBtn) return Reqs.openFulfillModal(fulfillBtn.dataset.reqFulfill);
      const editBtn = e.target.closest('[data-req-edit]');
      if (editBtn) return Reqs.openRequestModal(editBtn.dataset.reqEdit);
      const rejectBtn = e.target.closest('[data-req-reject]');
      if (rejectBtn) return Reqs.rejectRequest(rejectBtn.dataset.reqReject);
      const delBtn = e.target.closest('[data-req-del]');
      if (delBtn) return Reqs.deleteRequest(delBtn.dataset.reqDel);
    });

    // Audit Log & Backup Buttons
    document.getElementById('clearLogsBtn').addEventListener('click', () => {
      if (S.commitState(draft => { draft.logs = []; })) {
        Inv.renderCompatibilityView();
        U.showToast('Audit log cleared.', 'warn');
      }
    });

    document.getElementById('exportJsonBtn').addEventListener('click', S.exportJsonBackup);
    document.getElementById('importJsonInput').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (S.importJsonBackup(reader.result)) renderAll();
        e.target.value = '';
      };
      reader.onerror = () => {
        U.showToast('Failed to read the selected file.', 'error');
        e.target.value = '';
      };
      reader.readAsText(file);
    });
    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      if (S.restoreSampleData()) renderAll();
    });
    document.getElementById('wipeDataBtn').addEventListener('click', () => {
      if (S.clearAllData()) renderAll();
    });
  }

  HV.refreshUI = renderAll;

  document.addEventListener('DOMContentLoaded', () => {
    U.populateSelectOptions();
    S.initStorage();
    bindEvents();
    switchView('dashboard');
    initScrollReveal();
    initSectionSpy();
  });
})(window.HemoVault = window.HemoVault || {});
