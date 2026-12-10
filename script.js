(() => {
  'use strict';

  const STORAGE_KEY = 'hemovault_bbms_v1';
  const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
  const COMPONENTS = ['Whole Blood', 'Packed RBC', 'Platelets', 'Fresh Frozen Plasma'];

  const SHELF_LIFE_DAYS = {
    'Whole Blood': 35,
    'Packed RBC': 42,
    'Platelets': 5,
    'Fresh Frozen Plasma': 365
  };

  // Compatible donor blood groups for a given recipient (Packed RBC / Whole Blood)
  const RBC_COMPATIBILITY = {
    'O-': ['O-'],
    'O+': ['O+', 'O-'],
    'A-': ['A-', 'O-'],
    'A+': ['A+', 'A-', 'O+', 'O-'],
    'B-': ['B-', 'O-'],
    'B+': ['B+', 'B-', 'O+', 'O-'],
    'AB-': ['AB-', 'A-', 'B-', 'O-'],
    'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
  };

  // Compatible donor blood groups for Fresh Frozen Plasma (FFP)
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

  // Date helpers
  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysISO(baseISO, days) {
    const [y, m, d] = baseISO.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  function daysBetween(fromISO, toISO) {
    if (!fromISO || !toISO) return 0;
    const [y1, m1, d1] = fromISO.split('-').map(Number);
    const [y2, m2, d2] = toISO.split('-').map(Number);
    const a = new Date(y1, m1 - 1, d1);
    const b = new Date(y2, m2 - 1, d2);
    return Math.round((b - a) / (1000 * 60 * 60 * 24));
  }

  function formatDateShort(iso) {
    if (!iso) return 'Never';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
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

  function generateId(prefix, existingList, field = 'id') {
    let num = existingList.length + 101;
    const existingSet = new Set(existingList.map(item => item[field]));
    while (existingSet.has(`${prefix}-${num}`)) {
      num += 1;
    }
    return `${prefix}-${num}`;
  }

  // Seed initial realistic data relative to today
  function createSeedState() {
    const today = todayISO();

    const donors = [
      {
        id: 'DNR-101',
        name: 'Aarav Patel',
        bloodGroup: 'O+',
        age: 29,
        gender: 'Male',
        weight: 72,
        hemoglobin: 14.8,
        phone: '+1 555-0142',
        email: 'aarav.patel@example.com',
        city: 'Midtown Medical District',
        lastDonation: addDaysISO(today, -74),
        totalDonations: 6,
        deferred: false
      },
      {
        id: 'DNR-102',
        name: 'Maya Lin',
        bloodGroup: 'O-',
        age: 34,
        gender: 'Female',
        weight: 61,
        hemoglobin: 13.4,
        phone: '+1 555-0188',
        email: 'maya.lin@example.com',
        city: 'Westside Heights',
        lastDonation: addDaysISO(today, -92),
        totalDonations: 9,
        deferred: false
      },
      {
        id: 'DNR-103',
        name: 'Liam O\'Connor',
        bloodGroup: 'A+',
        age: 26,
        gender: 'Male',
        weight: 78,
        hemoglobin: 15.1,
        phone: '+1 555-0124',
        email: 'liam.oconnor@example.com',
        city: 'Downtown Central',
        lastDonation: addDaysISO(today, -22),
        totalDonations: 4,
        deferred: false
      },
      {
        id: 'DNR-104',
        name: 'Sophia Morales',
        bloodGroup: 'B+',
        age: 31,
        gender: 'Female',
        weight: 58,
        hemoglobin: 12.9,
        phone: '+1 555-0177',
        email: 'sophia.m@example.com',
        city: 'Northpark',
        lastDonation: addDaysISO(today, -65),
        totalDonations: 3,
        deferred: false
      },
      {
        id: 'DNR-105',
        name: 'Noah Takahashi',
        bloodGroup: 'AB+',
        age: 41,
        gender: 'Male',
        weight: 80,
        hemoglobin: 14.5,
        phone: '+1 555-0191',
        email: 'noah.t@example.com',
        city: 'Riverfront',
        lastDonation: addDaysISO(today, -110),
        totalDonations: 11,
        deferred: false
      },
      {
        id: 'DNR-106',
        name: 'Clara Vance',
        bloodGroup: 'A-',
        age: 24,
        gender: 'Female',
        weight: 56,
        hemoglobin: 11.8,
        phone: '+1 555-0163',
        email: 'clara.v@example.com',
        city: 'Eastbrook',
        lastDonation: addDaysISO(today, -120),
        totalDonations: 2,
        deferred: false
      },
      {
        id: 'DNR-107',
        name: 'David Kim',
        bloodGroup: 'B-',
        age: 37,
        gender: 'Male',
        weight: 74,
        hemoglobin: 14.2,
        phone: '+1 555-0135',
        email: 'david.kim@example.com',
        city: 'Oakridge',
        lastDonation: '',
        totalDonations: 0,
        deferred: false
      }
    ];

    const inventory = [
      {
        id: 'BAG-101',
        bloodGroup: 'O+',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -10),
        expiryDate: addDaysISO(today, 32),
        donorId: 'DNR-101',
        donorName: 'Aarav Patel',
        storage: 'Refrig-A1',
        status: 'Available'
      },
      {
        id: 'BAG-102',
        bloodGroup: 'O+',
        component: 'Whole Blood',
        volume: 450,
        collectedDate: addDaysISO(today, -31),
        expiryDate: addDaysISO(today, 4),
        donorId: 'DNR-101',
        donorName: 'Aarav Patel',
        storage: 'Refrig-A1',
        status: 'Available'
      },
      {
        id: 'BAG-103',
        bloodGroup: 'O-',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -14),
        expiryDate: addDaysISO(today, 28),
        donorId: 'DNR-102',
        donorName: 'Maya Lin',
        storage: 'Refrig-A2',
        status: 'Available'
      },
      {
        id: 'BAG-104',
        bloodGroup: 'O-',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -8),
        expiryDate: addDaysISO(today, 34),
        donorId: 'DNR-102',
        donorName: 'Maya Lin',
        storage: 'Refrig-A2',
        status: 'Available'
      },
      {
        id: 'BAG-105',
        bloodGroup: 'A+',
        component: 'Platelets',
        volume: 250,
        collectedDate: addDaysISO(today, -2),
        expiryDate: addDaysISO(today, 3),
        donorId: 'DNR-103',
        donorName: 'Liam O\'Connor',
        storage: 'Agitator-P1',
        status: 'Available'
      },
      {
        id: 'BAG-106',
        bloodGroup: 'A+',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -22),
        expiryDate: addDaysISO(today, 20),
        donorId: 'DNR-103',
        donorName: 'Liam O\'Connor',
        storage: 'Refrig-B1',
        status: 'Available'
      },
      {
        id: 'BAG-107',
        bloodGroup: 'B+',
        component: 'Whole Blood',
        volume: 450,
        collectedDate: addDaysISO(today, -12),
        expiryDate: addDaysISO(today, 23),
        donorId: 'DNR-104',
        donorName: 'Sophia Morales',
        storage: 'Refrig-B2',
        status: 'Available'
      },
      {
        id: 'BAG-108',
        bloodGroup: 'B+',
        component: 'Fresh Frozen Plasma',
        volume: 220,
        collectedDate: addDaysISO(today, -40),
        expiryDate: addDaysISO(today, 325),
        donorId: 'DNR-104',
        donorName: 'Sophia Morales',
        storage: 'Freezer-F1',
        status: 'Available'
      },
      {
        id: 'BAG-109',
        bloodGroup: 'AB+',
        component: 'Fresh Frozen Plasma',
        volume: 240,
        collectedDate: addDaysISO(today, -20),
        expiryDate: addDaysISO(today, 345),
        donorId: 'DNR-105',
        donorName: 'Noah Takahashi',
        storage: 'Freezer-F2',
        status: 'Available'
      },
      {
        id: 'BAG-110',
        bloodGroup: 'A-',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -5),
        expiryDate: addDaysISO(today, 37),
        donorId: 'DNR-106',
        donorName: 'Clara Vance',
        storage: 'Refrig-C1',
        status: 'Reserved'
      },
      {
        id: 'BAG-111',
        bloodGroup: 'B-',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -1),
        expiryDate: addDaysISO(today, 41),
        donorId: '',
        donorName: 'Regional Blood Hub Transfer',
        storage: 'Refrig-C2',
        status: 'Quarantined'
      },
      {
        id: 'BAG-112',
        bloodGroup: 'O+',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: addDaysISO(today, -45),
        expiryDate: addDaysISO(today, -3),
        donorId: 'DNR-101',
        donorName: 'Aarav Patel',
        storage: 'Disposal-Bin',
        status: 'Expired'
      }
    ];

    const requests = [
      {
        id: 'REQ-101',
        patientName: 'Elena Rostova',
        hospital: 'St. Jude Trauma ICU',
        bloodGroup: 'A+',
        component: 'Packed RBC',
        unitsNeeded: 2,
        fulfilledUnits: 0,
        urgency: 'Emergency',
        neededBy: today,
        contact: 'Dr. R. Patel (Ext. 4412)',
        notes: 'Acute post-op hemorrhage; crossmatch STAT.',
        status: 'Pending',
        createdAt: today
      },
      {
        id: 'REQ-102',
        patientName: 'Marcus Sterling',
        hospital: 'City Oncology Center',
        bloodGroup: 'A+',
        component: 'Platelets',
        unitsNeeded: 1,
        fulfilledUnits: 0,
        urgency: 'Urgent',
        neededBy: addDaysISO(today, 1),
        contact: 'Dr. H. Lin (Ext. 2208)',
        notes: 'Thrombocytopenia prior to scheduled infusion.',
        status: 'Pending',
        createdAt: today
      },
      {
        id: 'REQ-103',
        patientName: 'Hannah Brooks',
        hospital: 'Mercy Maternity Ward',
        bloodGroup: 'O+',
        component: 'Whole Blood',
        unitsNeeded: 1,
        fulfilledUnits: 1,
        urgency: 'Routine',
        neededBy: addDaysISO(today, -1),
        contact: 'Nurse K. Adams (Ext. 1190)',
        notes: 'Scheduled C-section standby fulfilled.',
        status: 'Fulfilled',
        createdAt: addDaysISO(today, -2)
      }
    ];

    const logs = [
      {
        id: 'LOG-103',
        timestamp: nowTimestamp(),
        type: 'Request',
        message: 'Emergency request REQ-101 logged for Elena Rostova (2 units A+ Packed RBC).'
      },
      {
        id: 'LOG-102',
        timestamp: nowTimestamp(),
        type: 'Inventory',
        message: 'Bag BAG-105 (A+ Platelets) screened negative and marked Available.'
      },
      {
        id: 'LOG-101',
        timestamp: nowTimestamp(),
        type: 'System',
        message: 'HemoVault BBMS initialized with baseline clinical dataset.'
      }
    ];

    const settings = {
      facilityName: 'HemoVault Regional Blood Center',
      lowStockThreshold: 2,
      cooldownDays: 56
    };

    return { donors, inventory, requests, logs, settings };
  }

  // Application State
  let state = loadState();
  let currentView = 'dashboard';
  let activeFulfillRequestId = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.donors) || !Array.isArray(parsed.inventory) || !Array.isArray(parsed.requests)) {
        throw new Error('Corrupted state schema');
      }
      return {
        donors: parsed.donors,
        inventory: parsed.inventory,
        requests: parsed.requests,
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        settings: parsed.settings || {
          facilityName: 'HemoVault Regional Blood Center',
          lowStockThreshold: 2,
          cooldownDays: 56
        }
      };
    } catch (err) {
      const seed = createSeedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
  }

  function saveState(logMessage = null, logType = 'System') {
    if (logMessage) {
      state.logs.unshift({
        id: `LOG-${Date.now().toString(36).toUpperCase()}`,
        timestamp: nowTimestamp(),
        type: logType,
        message: logMessage
      });
      if (state.logs.length > 150) {
        state.logs = state.logs.slice(0, 150);
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const lbl = document.getElementById('lastSavedLabel');
      if (lbl) lbl.textContent = `Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch (err) {
      showToast('LocalStorage quota exceeded or unavailable.', 'error');
    }
  }

  // Automatically expire outdated units
  function syncExpiredUnits() {
    const today = todayISO();
    let expiredCount = 0;
    state.inventory.forEach(unit => {
      if (
        (unit.status === 'Available' || unit.status === 'Reserved' || unit.status === 'Quarantined') &&
        unit.expiryDate &&
        unit.expiryDate < today
      ) {
        unit.status = 'Expired';
        expiredCount += 1;
      }
    });
    if (expiredCount > 0) {
      saveState(`Auto-flagged ${expiredCount} expired blood unit(s) past shelf life.`, 'Inventory');
    }
  }

  // Donor Eligibility Evaluator
  function evaluateDonorEligibility(donor) {
    if (donor.deferred) {
      return {
        eligible: false,
        code: 'Deferred',
        label: 'Deferred',
        badgeClass: 'badge-deferred',
        reason: 'Donor is marked medically deferred.'
      };
    }
    if (donor.age < 18 || donor.age > 65) {
      return {
        eligible: false,
        code: 'Deferred',
        label: 'Age Ineligible',
        badgeClass: 'badge-deferred',
        reason: `Age must be between 18 and 65 (currently ${donor.age}).`
      };
    }
    if (donor.weight < 50) {
      return {
        eligible: false,
        code: 'Deferred',
        label: 'Low Weight',
        badgeClass: 'badge-deferred',
        reason: `Weight must be at least 50 kg (currently ${donor.weight} kg).`
      };
    }
    if (donor.hemoglobin < 12.5) {
      return {
        eligible: false,
        code: 'Deferred',
        label: 'Low Hb',
        badgeClass: 'badge-deferred',
        reason: `Hemoglobin must be ≥ 12.5 g/dL (currently ${donor.hemoglobin} g/dL).`
      };
    }
    if (donor.lastDonation) {
      const daysSince = daysBetween(donor.lastDonation, todayISO());
      const cooldown = Number(state.settings.cooldownDays) || 56;
      if (daysSince < cooldown) {
        const remaining = cooldown - daysSince;
        return {
          eligible: false,
          code: 'Cooldown',
          label: `Cooldown (${remaining}d)`,
          badgeClass: 'badge-cooldown',
          reason: `Last donated ${daysSince} days ago. Must wait ${remaining} more day(s).`
        };
      }
    }
    return {
      eligible: true,
      code: 'Eligible',
      label: 'Eligible',
      badgeClass: 'badge-eligible',
      reason: 'Meets all age, weight, hemoglobin, and cooldown criteria.'
    };
  }

  function getCompatibleDonorGroups(recipientGroup, component) {
    if (component === 'Fresh Frozen Plasma') {
      return FFP_COMPATIBILITY[recipientGroup] || [recipientGroup];
    }
    if (component === 'Platelets') {
      // Exact ABO/Rh preferred; ABO-compatible or Rh-compatible fallback
      return RBC_COMPATIBILITY[recipientGroup] || [recipientGroup];
    }
    return RBC_COMPATIBILITY[recipientGroup] || [recipientGroup];
  }

  // Toast Notification
  function showToast(message, variant = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast toast-${variant}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  // Modal Helpers
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = false;
    const firstInput = modal.querySelector('input:not([type="hidden"]), select, button');
    if (firstInput) firstInput.focus();
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = true;
  }

  // Navigation & View Switching
  const VIEW_META = {
    dashboard: {
      title: 'Operational Dashboard',
      subtitle: 'Real-time blood inventory, donor readiness, and hospital requests'
    },
    inventory: {
      title: 'Blood Bag Inventory',
      subtitle: 'Track individual units, components, shelf life, and cold-chain storage'
    },
    donors: {
      title: 'Donor Registry',
      subtitle: 'Manage donor profiles, vitals screening, and 56-day cooldown eligibility'
    },
    requests: {
      title: 'Hospital Blood Requests',
      subtitle: 'Triage urgent transfusions and issue crossmatched compatible blood units'
    },
    compatibility: {
      title: 'Compatibility & Audit Logs',
      subtitle: 'ABO/Rh transfusion compatibility reference and chronological system log'
    },
    settings: {
      title: 'Data & Settings',
      subtitle: 'Facility thresholds, LocalStorage backup export/import, and sample reset'
    }
  };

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
    const meta = VIEW_META[viewName] || VIEW_META.dashboard;
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSubtitle').textContent = `${state.settings.facilityName} — ${meta.subtitle}`;
    closeMobileSidebar();
    renderAll();
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').hidden = true;
    document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', 'false');
  }

  // Global Render Coordinator
  function renderAll() {
    syncExpiredUnits();
    updateNavBadges();
    renderAlertBanner();

    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'inventory') renderInventory();
    if (currentView === 'donors') renderDonors();
    if (currentView === 'requests') renderRequests();
    if (currentView === 'compatibility') renderCompatibilityView();
    if (currentView === 'settings') renderSettingsView();
  }

  function updateNavBadges() {
    const availCount = state.inventory.filter(u => u.status === 'Available').length;
    const pendingReqs = state.requests.filter(r => r.status === 'Pending' || r.status === 'Partially Fulfilled').length;

    document.getElementById('navInventoryBadge').textContent = availCount;
    document.getElementById('navDonorsBadge').textContent = state.donors.length;
    document.getElementById('navRequestsBadge').textContent = pendingReqs;
  }

  function renderAlertBanner() {
    const banner = document.getElementById('alertBanner');
    const threshold = Number(state.settings.lowStockThreshold) || 2;
    const today = todayISO();

    const available = state.inventory.filter(u => u.status === 'Available');
    const emptyOrLowGroups = BLOOD_GROUPS.filter(bg => {
      const count = available.filter(u => u.bloodGroup === bg).length;
      return count < threshold;
    });

    const emergencyReqs = state.requests.filter(
      r => (r.status === 'Pending' || r.status === 'Partially Fulfilled') && r.urgency === 'Emergency'
    );

    const expiringSoon = available.filter(u => {
      const diff = daysBetween(today, u.expiryDate);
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
    banner.innerHTML = `
      <div>${alerts.join(' &nbsp;&bull;&nbsp; ')}</div>
      <button class="btn btn-sm btn-outline" id="bannerGoRequestsBtn">Review Queue</button>
    `;
    document.getElementById('bannerGoRequestsBtn').addEventListener('click', () => {
      switchView(emergencyReqs.length > 0 ? 'requests' : 'inventory');
    });
  }

  // Dashboard Renderer
  function renderDashboard() {
    const today = todayISO();
    const availableUnits = state.inventory.filter(u => u.status === 'Available');
    const eligibleDonors = state.donors.filter(d => evaluateDonorEligibility(d).eligible);
    const pendingReqs = state.requests.filter(r => r.status === 'Pending' || r.status === 'Partially Fulfilled');
    const emergencyCount = pendingReqs.filter(r => r.urgency === 'Emergency').length;
    const expiringCount = availableUnits.filter(u => {
      const d = daysBetween(today, u.expiryDate);
      return d >= 0 && d <= 7;
    }).length;
    const totalVolumeLiters = (availableUnits.reduce((sum, u) => sum + Number(u.volume || 0), 0) / 1000).toFixed(1);

    document.getElementById('dashboardKpis').innerHTML = `
      <div class="kpi-card accent-crimson">
        <span class="kpi-label">Available Blood Units</span>
        <strong class="kpi-value">${availableUnits.length}</strong>
        <span class="kpi-meta">${totalVolumeLiters} L total ready stock</span>
      </div>
      <div class="kpi-card accent-emerald">
        <span class="kpi-label">Eligible Donors</span>
        <strong class="kpi-value">${eligibleDonors.length} <span style="font-size:15px;font-weight:500;color:#6b7280">/ ${state.donors.length}</span></strong>
        <span class="kpi-meta">Cleared &amp; past cooldown</span>
      </div>
      <div class="kpi-card accent-amber">
        <span class="kpi-label">Open Blood Requests</span>
        <strong class="kpi-value">${pendingReqs.length}</strong>
        <span class="kpi-meta">${emergencyCount} marked Emergency STAT</span>
      </div>
      <div class="kpi-card accent-blue">
        <span class="kpi-label">Expiring (&le; 7 Days)</span>
        <strong class="kpi-value">${expiringCount}</strong>
        <span class="kpi-meta">Priority FEFO allocation</span>
      </div>
    `;

    // Blood Group Stock Grid
    const threshold = Number(state.settings.lowStockThreshold) || 2;
    const maxScale = Math.max(8, threshold * 3);
    const stockHtml = BLOOD_GROUPS.map(bg => {
      const units = availableUnits.filter(u => u.bloodGroup === bg);
      const count = units.length;
      const pct = Math.min(100, Math.round((count / maxScale) * 100));
      let statusClass = 'stock-ok';
      let statusText = 'Healthy';
      if (count === 0) {
        statusClass = 'stock-empty';
        statusText = 'Out of Stock';
      } else if (count < threshold) {
        statusClass = 'stock-low';
        statusText = 'Low Stock';
      }
      const vol = units.reduce((acc, u) => acc + Number(u.volume || 0), 0);
      return `
        <button class="blood-card ${statusClass}" data-filter-bg="${bg}" type="button">
          <div class="blood-card-top">
            <span class="blood-type-pill">${bg}</span>
            <span class="cell-sub">${statusText}</span>
          </div>
          <div class="blood-card-count">${count} <span style="font-size:12px;font-weight:500;color:#6b7280">units</span></div>
          <div class="blood-card-sub">${vol} mL available</div>
          <div class="stock-bar-track">
            <div class="stock-bar-fill" style="width:${pct}%"></div>
          </div>
        </button>
      `;
    }).join('');
    const stockGrid = document.getElementById('bloodGroupStockGrid');
    stockGrid.innerHTML = stockHtml;
    stockGrid.querySelectorAll('.blood-card').forEach(card => {
      card.addEventListener('click', () => {
        document.getElementById('invFilterBloodGroup').value = card.dataset.filterBg;
        document.getElementById('invFilterStatus').value = 'Available';
        switchView('inventory');
      });
    });

    // Component Breakdown Chart
    const totalAvail = Math.max(1, availableUnits.length);
    const compHtml = COMPONENTS.map(comp => {
      const count = availableUnits.filter(u => u.component === comp).length;
      const pct = Math.round((count / totalAvail) * 100);
      return `
        <div class="chart-row">
          <div class="chart-row-head">
            <span>${escapeHtml(comp)}</span>
            <span>${count} units (${availableUnits.length ? pct : 0}%)</span>
          </div>
          <div class="chart-track">
            <div class="chart-fill" style="width:${availableUnits.length ? pct : 0}%"></div>
          </div>
        </div>
      `;
    }).join('');
    document.getElementById('componentChartContainer').innerHTML = compHtml;

    // Expiring Soon List
    const expiringUnits = availableUnits
      .map(u => ({ ...u, daysLeft: daysBetween(today, u.expiryDate) }))
      .filter(u => u.daysLeft >= 0 && u.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const expContainer = document.getElementById('expiringList');
    if (expiringUnits.length === 0) {
      expContainer.innerHTML = '<p class="cell-sub">No available units expiring within the next 7 days.</p>';
    } else {
      expContainer.innerHTML = expiringUnits.slice(0, 5).map(u => `
        <div class="mini-item">
          <div class="mini-item-main">
            <div class="mini-item-title">${escapeHtml(u.id)} &bull; ${escapeHtml(u.bloodGroup)} ${escapeHtml(u.component)}</div>
            <div class="mini-item-sub">Expires ${formatDateShort(u.expiryDate)} (${u.daysLeft === 0 ? 'Today' : `${u.daysLeft}d left`}) &bull; ${escapeHtml(u.storage)}</div>
          </div>
          <span class="badge badge-reserved">${u.daysLeft}d</span>
        </div>
      `).join('');
    }

    // Pending Hospital Requests
    const urgencyRank = { Emergency: 0, Urgent: 1, Routine: 2 };
    const sortedPending = [...pendingReqs].sort((a, b) => (urgencyRank[a.urgency] ?? 9) - (urgencyRank[b.urgency] ?? 9));
    const reqContainer = document.getElementById('dashboardPendingRequests');
    if (sortedPending.length === 0) {
      reqContainer.innerHTML = '<p class="cell-sub">All hospital blood requests have been fulfilled.</p>';
    } else {
      reqContainer.innerHTML = sortedPending.slice(0, 4).map(r => {
        const remaining = Math.max(0, r.unitsNeeded - r.fulfilledUnits);
        const badgeCls = r.urgency === 'Emergency' ? 'badge-emergency' : r.urgency === 'Urgent' ? 'badge-urgent' : 'badge-routine';
        return `
          <div class="mini-item">
            <div class="mini-item-main">
              <div class="mini-item-title">${escapeHtml(r.patientName)} (${escapeHtml(r.bloodGroup)})</div>
              <div class="mini-item-sub">${escapeHtml(r.hospital)} &bull; Need ${remaining} ${escapeHtml(r.component)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="badge ${badgeCls}">${escapeHtml(r.urgency)}</span>
              <button class="btn btn-xs btn-primary" data-dash-fulfill="${escapeHtml(r.id)}">Issue</button>
            </div>
          </div>
        `;
      }).join('');
      reqContainer.querySelectorAll('[data-dash-fulfill]').forEach(btn => {
        btn.addEventListener('click', () => openFulfillModal(btn.dataset.dashFulfill));
      });
    }

    // Recent Activity Feed
    const actContainer = document.getElementById('dashboardActivityFeed');
    if (state.logs.length === 0) {
      actContainer.innerHTML = '<p class="cell-sub">No activity logged yet.</p>';
    } else {
      actContainer.innerHTML = state.logs.slice(0, 5).map(log => `
        <div class="activity-item">
          <span class="activity-dot"></span>
          <div>
            <div class="activity-text">${escapeHtml(log.message)}</div>
            <div class="activity-time">${escapeHtml(log.type)} &bull; ${escapeHtml(log.timestamp)}</div>
          </div>
        </div>
      `).join('');
    }
  }

  // Inventory Renderer
  function renderInventory() {
    const search = document.getElementById('inventorySearch').value.trim().toLowerCase();
    const bgFilter = document.getElementById('invFilterBloodGroup').value;
    const compFilter = document.getElementById('invFilterComponent').value;
    const statusFilter = document.getElementById('invFilterStatus').value;
    const today = todayISO();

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
    const expSoon = filtered.filter(u => u.status === 'Available' && daysBetween(today, u.expiryDate) <= 7).length;

    document.getElementById('inventorySummaryStrip').innerHTML = `
      <span>Showing: <strong>${filtered.length}</strong> unit(s)</span>
      <span>Available: <strong>${avail}</strong></span>
      <span>Reserved: <strong>${reserved}</strong></span>
      <span>Expiring &le;7d: <strong>${expSoon}</strong></span>
    `;

    const tbody = document.getElementById('inventoryTableBody');
    const emptyEl = document.getElementById('inventoryEmptyState');

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.textContent = 'No blood units match the selected filters.';
      return;
    }

    emptyEl.hidden = true;
    tbody.innerHTML = filtered.map(u => {
      const daysLeft = daysBetween(today, u.expiryDate);
      const expiryNote = u.status === 'Available' && daysLeft >= 0 && daysLeft <= 7
        ? `<div class="cell-sub" style="color:#b45309;font-weight:600">${daysLeft === 0 ? 'Expires today' : `${daysLeft}d left`}</div>`
        : '';

      const statusMap = {
        Available: 'badge-available',
        Reserved: 'badge-reserved',
        Transfused: 'badge-transfused',
        Quarantined: 'badge-quarantined',
        Expired: 'badge-expired'
      };
      const badgeCls = statusMap[u.status] || 'badge-neutral';

      const quickActionBtn = u.status === 'Quarantined'
        ? `<button class="btn btn-xs btn-outline" data-unit-clear="${escapeHtml(u.id)}">Clear</button>`
        : u.status === 'Available'
          ? `<button class="btn btn-xs btn-outline" data-unit-reserve="${escapeHtml(u.id)}">Reserve</button>`
          : u.status === 'Reserved'
            ? `<button class="btn btn-xs btn-outline" data-unit-release="${escapeHtml(u.id)}">Release</button>`
            : '';

      return `
        <tr>
          <td class="mono cell-primary">${escapeHtml(u.id)}</td>
          <td><span class="blood-type-pill">${escapeHtml(u.bloodGroup)}</span></td>
          <td>${escapeHtml(u.component)}</td>
          <td class="mono">${escapeHtml(u.volume)} mL</td>
          <td>
            <div class="cell-primary">${escapeHtml(u.donorName || 'External Source')}</div>
            ${u.donorId ? `<div class="cell-sub mono">${escapeHtml(u.donorId)}</div>` : ''}
          </td>
          <td>${formatDateShort(u.collectedDate)}</td>
          <td>
            <div>${formatDateShort(u.expiryDate)}</div>
            ${expiryNote}
          </td>
          <td>${escapeHtml(u.storage)}</td>
          <td><span class="badge ${badgeCls}">${escapeHtml(u.status)}</span></td>
          <td class="text-right">
            <div class="row-actions">
              ${quickActionBtn}
              <button class="btn btn-xs btn-outline" data-unit-edit="${escapeHtml(u.id)}">Edit</button>
              <button class="btn btn-xs btn-outline" data-unit-del="${escapeHtml(u.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-unit-edit]').forEach(b => b.addEventListener('click', () => openUnitModal(b.dataset.unitEdit)));
    tbody.querySelectorAll('[data-unit-del]').forEach(b => b.addEventListener('click', () => deleteUnit(b.dataset.unitDel)));
    tbody.querySelectorAll('[data-unit-reserve]').forEach(b => b.addEventListener('click', () => changeUnitStatus(b.dataset.unitReserve, 'Reserved')));
    tbody.querySelectorAll('[data-unit-release]').forEach(b => b.addEventListener('click', () => changeUnitStatus(b.dataset.unitRelease, 'Available')));
    tbody.querySelectorAll('[data-unit-clear]').forEach(b => b.addEventListener('click', () => changeUnitStatus(b.dataset.unitClear, 'Available')));
  }

  // Donors Renderer
  function renderDonors() {
    const search = document.getElementById('donorSearch').value.trim().toLowerCase();
    const bgFilter = document.getElementById('donorFilterBloodGroup').value;
    const eligFilter = document.getElementById('donorFilterEligibility').value;

    const evaluated = state.donors.map(d => ({
      donor: d,
      elig: evaluateDonorEligibility(d)
    }));

    const filtered = evaluated.filter(({ donor, elig }) => {
      if (bgFilter !== 'ALL' && donor.bloodGroup !== bgFilter) return false;
      if (eligFilter !== 'ALL' && elig.code !== eligFilter) return false;
      if (search) {
        const hay = `${donor.id} ${donor.name} ${donor.phone} ${donor.city} ${donor.bloodGroup}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const totalElig = evaluated.filter(x => x.elig.eligible).length;
    const totalCooldown = evaluated.filter(x => x.elig.code === 'Cooldown').length;
    document.getElementById('donorSummaryStrip').innerHTML = `
      <span>Showing: <strong>${filtered.length}</strong> of ${state.donors.length} donors</span>
      <span>Eligible Now: <strong>${totalElig}</strong></span>
      <span>In Cooldown: <strong>${totalCooldown}</strong></span>
    `;

    const tbody = document.getElementById('donorsTableBody');
    const emptyEl = document.getElementById('donorsEmptyState');

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.textContent = 'No donors match your search criteria.';
      return;
    }

    emptyEl.hidden = true;
    tbody.innerHTML = filtered.map(({ donor, elig }) => `
      <tr>
        <td class="mono cell-primary">${escapeHtml(donor.id)}</td>
        <td>
          <div class="cell-primary">${escapeHtml(donor.name)}</div>
          <div class="cell-sub">${escapeHtml(donor.city)}</div>
        </td>
        <td><span class="blood-type-pill">${escapeHtml(donor.bloodGroup)}</span></td>
        <td>${escapeHtml(donor.age)} yrs / ${escapeHtml(donor.gender)}</td>
        <td>
          <div>${escapeHtml(donor.phone)}</div>
          <div class="cell-sub">${escapeHtml(donor.email || '—')}</div>
        </td>
        <td>${escapeHtml(donor.weight)} kg &bull; ${escapeHtml(donor.hemoglobin)} g/dL</td>
        <td>${formatDateShort(donor.lastDonation)}</td>
        <td class="mono">${escapeHtml(donor.totalDonations)}</td>
        <td><span class="badge ${elig.badgeClass}" title="${escapeHtml(elig.reason)}">${escapeHtml(elig.label)}</span></td>
        <td class="text-right">
          <div class="row-actions">
            <button class="btn btn-xs btn-primary" data-donor-donate="${escapeHtml(donor.id)}" ${elig.eligible ? '' : 'disabled'}>Donate</button>
            <button class="btn btn-xs btn-outline" data-donor-view="${escapeHtml(donor.id)}">Profile</button>
            <button class="btn btn-xs btn-outline" data-donor-edit="${escapeHtml(donor.id)}">Edit</button>
            <button class="btn btn-xs btn-outline" data-donor-del="${escapeHtml(donor.id)}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-donor-donate]').forEach(b => b.addEventListener('click', () => openRecordDonationModal(b.dataset.donorDonate)));
    tbody.querySelectorAll('[data-donor-view]').forEach(b => b.addEventListener('click', () => openDonorProfileModal(b.dataset.donorView)));
    tbody.querySelectorAll('[data-donor-edit]').forEach(b => b.addEventListener('click', () => openDonorModal(b.dataset.donorEdit)));
    tbody.querySelectorAll('[data-donor-del]').forEach(b => b.addEventListener('click', () => deleteDonor(b.dataset.donorDel)));
  }

  // Requests Renderer
  function renderRequests() {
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

    const openCount = state.requests.filter(r => r.status === 'Pending' || r.status === 'Partially Fulfilled').length;
    const fulfilledCount = state.requests.filter(r => r.status === 'Fulfilled').length;
    document.getElementById('requestSummaryStrip').innerHTML = `
      <span>Showing: <strong>${filtered.length}</strong> request(s)</span>
      <span>Open / Pending: <strong>${openCount}</strong></span>
      <span>Fulfilled: <strong>${fulfilledCount}</strong></span>
    `;

    const tbody = document.getElementById('requestsTableBody');
    const emptyEl = document.getElementById('requestsEmptyState');

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.textContent = 'No blood requests match the selected filters.';
      return;
    }

    emptyEl.hidden = true;
    tbody.innerHTML = filtered.map(r => {
      const urgCls = r.urgency === 'Emergency' ? 'badge-emergency' : r.urgency === 'Urgent' ? 'badge-urgent' : 'badge-routine';
      const stCls = r.status === 'Fulfilled' ? 'badge-fulfilled'
        : r.status === 'Partially Fulfilled' ? 'badge-partial'
        : r.status === 'Rejected' ? 'badge-rejected' : 'badge-pending';
      const canFulfill = r.status === 'Pending' || r.status === 'Partially Fulfilled';

      return `
        <tr>
          <td class="mono cell-primary">${escapeHtml(r.id)}</td>
          <td>
            <div class="cell-primary">${escapeHtml(r.patientName)}</div>
            <div class="cell-sub">${escapeHtml(r.hospital)} &bull; ${escapeHtml(r.contact)}</div>
          </td>
          <td>
            <span class="blood-type-pill">${escapeHtml(r.bloodGroup)}</span>
            <span style="margin-left:6px">${escapeHtml(r.component)}</span>
          </td>
          <td class="mono">${escapeHtml(r.fulfilledUnits)} / ${escapeHtml(r.unitsNeeded)}</td>
          <td><span class="badge ${urgCls}">${escapeHtml(r.urgency)}</span></td>
          <td>${formatDateShort(r.neededBy)}</td>
          <td><span class="badge ${stCls}">${escapeHtml(r.status)}</span></td>
          <td class="text-right">
            <div class="row-actions">
              ${canFulfill ? `<button class="btn btn-xs btn-primary" data-req-fulfill="${escapeHtml(r.id)}">Fulfill / Issue</button>` : ''}
              ${canFulfill ? `<button class="btn btn-xs btn-outline" data-req-reject="${escapeHtml(r.id)}">Reject</button>` : ''}
              <button class="btn btn-xs btn-outline" data-req-del="${escapeHtml(r.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-req-fulfill]').forEach(b => b.addEventListener('click', () => openFulfillModal(b.dataset.reqFulfill)));
    tbody.querySelectorAll('[data-req-reject]').forEach(b => b.addEventListener('click', () => rejectRequest(b.dataset.reqReject)));
    tbody.querySelectorAll('[data-req-del]').forEach(b => b.addEventListener('click', () => deleteRequest(b.dataset.reqDel)));
  }

  // Compatibility & Audit Logs View
  function renderCompatibilityView() {
    const recGroup = document.getElementById('compatRecipientGroup').value;
    const comp = document.getElementById('compatComponent').value;
    const compatibleGroups = getCompatibleDonorGroups(recGroup, comp);
    const available = state.inventory.filter(u => u.status === 'Available' && (comp === 'Packed RBC' ? (u.component === 'Packed RBC' || u.component === 'Whole Blood') : u.component === comp));

    const totalMatchingUnits = available.filter(u => compatibleGroups.includes(u.bloodGroup)).length;

    const chipsHtml = compatibleGroups.map(bg => {
      const cnt = available.filter(u => u.bloodGroup === bg).length;
      return `
        <span class="compat-chip ${cnt > 0 ? 'has-stock' : 'no-stock'}">
          <span>${bg}</span>
          <span class="cell-sub">(${cnt} in stock)</span>
        </span>
      `;
    }).join('');

    document.getElementById('compatResultBox').innerHTML = `
      <div><strong>Recipient ${escapeHtml(recGroup)}</strong> (${escapeHtml(comp)}) can safely receive from <strong>${compatibleGroups.length}</strong> blood group(s) &mdash; <strong>${totalMatchingUnits}</strong> compatible unit(s) currently available:</div>
      <div class="compat-chips">${chipsHtml}</div>
    `;

    // Full 8x8 RBC Compatibility Matrix
    const matrixTable = document.getElementById('compatMatrixTable');
    const headerRow = `<tr><th>Rec \\ Don</th>${BLOOD_GROUPS.map(d => `<th>${d}</th>`).join('')}</tr>`;
    const bodyRows = BLOOD_GROUPS.map(rec => {
      const allowed = RBC_COMPATIBILITY[rec];
      const cells = BLOOD_GROUPS.map(don =>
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
            <strong>${escapeHtml(log.type)}</strong>
            <span>${escapeHtml(log.timestamp)}</span>
          </div>
          <div>${escapeHtml(log.message)}</div>
        </div>
      `).join('');
    }
  }

  // Settings View
  function renderSettingsView() {
    document.getElementById('settingFacilityName').value = state.settings.facilityName;
    document.getElementById('settingLowStock').value = state.settings.lowStockThreshold;
    document.getElementById('settingCooldownDays').value = state.settings.cooldownDays;

    const bytesUsed = new Blob([localStorage.getItem(STORAGE_KEY) || '']).size;
    document.getElementById('storageStatsBox').innerHTML = `
      <div class="data-stat-box"><span>Blood Units Stored</span><strong>${state.inventory.length}</strong></div>
      <div class="data-stat-box"><span>Registered Donors</span><strong>${state.donors.length}</strong></div>
      <div class="data-stat-box"><span>Blood Requests</span><strong>${state.requests.length}</strong></div>
      <div class="data-stat-box"><span>LocalStorage Size</span><strong>${(bytesUsed / 1024).toFixed(1)} KB</strong></div>
    `;
  }

  // Donor CRUD
  function openDonorModal(donorId = null) {
    const form = document.getElementById('donorForm');
    form.reset();
    document.getElementById('donorFormId').value = '';
    document.getElementById('donorModalTitle').textContent = 'Register New Donor';

    if (donorId) {
      const donor = state.donors.find(d => d.id === donorId);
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
      document.getElementById('donorDeferred').checked = Boolean(donor.deferred);
    }

    openModal('donorModal');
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
      deferred: document.getElementById('donorDeferred').checked
    };

    if (id) {
      const idx = state.donors.findIndex(d => d.id === id);
      if (idx !== -1) {
        state.donors[idx] = { ...state.donors[idx], ...payload };
        saveState(`Updated donor profile ${id} (${payload.name}).`, 'Donor');
        showToast(`Donor ${payload.name} updated.`);
      }
    } else {
      const newId = generateId('DNR', state.donors);
      state.donors.unshift({
        id: newId,
        ...payload,
        totalDonations: payload.lastDonation ? 1 : 0
      });
      saveState(`Registered new donor ${newId} (${payload.name}, ${payload.bloodGroup}).`, 'Donor');
      showToast(`Donor ${payload.name} (${newId}) registered.`);
    }

    closeModal('donorModal');
    renderAll();
  }

  function deleteDonor(donorId) {
    const donor = state.donors.find(d => d.id === donorId);
    if (!donor) return;
    if (!window.confirm(`Delete donor ${donor.name} (${donor.id})? Existing blood bags will retain their donor name.`)) return;
    state.donors = state.donors.filter(d => d.id !== donorId);
    saveState(`Removed donor ${donor.id} (${donor.name}) from registry.`, 'Donor');
    showToast(`Donor ${donor.name} removed.`, 'warn');
    renderAll();
  }

  function openDonorProfileModal(donorId) {
    const donor = state.donors.find(d => d.id === donorId);
    if (!donor) return;
    const elig = evaluateDonorEligibility(donor);
    const bags = state.inventory.filter(u => u.donorId === donor.id);

    document.getElementById('donorDetailTitle').textContent = `${donor.name} (${donor.id})`;
    document.getElementById('donorDetailBody').innerHTML = `
      <div class="profile-grid">
        <div class="profile-item"><span>Blood Group</span><strong>${escapeHtml(donor.bloodGroup)}</strong></div>
        <div class="profile-item"><span>Eligibility</span><strong><span class="badge ${elig.badgeClass}">${escapeHtml(elig.label)}</span></strong></div>
        <div class="profile-item"><span>Age / Gender</span><strong>${escapeHtml(donor.age)} yrs &bull; ${escapeHtml(donor.gender)}</strong></div>
        <div class="profile-item"><span>Vitals</span><strong>${escapeHtml(donor.weight)} kg &bull; Hb ${escapeHtml(donor.hemoglobin)} g/dL</strong></div>
        <div class="profile-item"><span>Contact</span><strong>${escapeHtml(donor.phone)}</strong></div>
        <div class="profile-item"><span>Location</span><strong>${escapeHtml(donor.city)}</strong></div>
        <div class="profile-item"><span>Last Donation</span><strong>${formatDateShort(donor.lastDonation)}</strong></div>
        <div class="profile-item"><span>Total Donations</span><strong>${escapeHtml(donor.totalDonations)}</strong></div>
      </div>
      <p class="cell-sub" style="margin-bottom:12px;">${escapeHtml(elig.reason)}</p>
      <h4 class="subsection-title">Linked Blood Units (${bags.length})</h4>
      ${bags.length === 0
        ? '<p class="cell-sub">No blood units currently linked to this donor.</p>'
        : `<div class="mini-list">${bags.map(b => `
            <div class="mini-item">
              <div>
                <div class="mini-item-title">${escapeHtml(b.id)} &bull; ${escapeHtml(b.component)} (${escapeHtml(b.volume)} mL)</div>
                <div class="mini-item-sub">Collected ${formatDateShort(b.collectedDate)} &bull; Expires ${formatDateShort(b.expiryDate)}</div>
              </div>
              <span class="badge badge-neutral">${escapeHtml(b.status)}</span>
            </div>
          `).join('')}</div>`
      }
    `;
    openModal('donorDetailModal');
  }

  // Record Donation Workflow
  function openRecordDonationModal(preselectDonorId = null) {
    if (state.donors.length === 0) {
      showToast('Please register a donor first.', 'warn');
      openDonorModal();
      return;
    }

    const select = document.getElementById('donationDonorSelect');
    select.innerHTML = state.donors.map(d => {
      const elig = evaluateDonorEligibility(d);
      return `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} (${escapeHtml(d.bloodGroup)}) — ${escapeHtml(elig.label)}</option>`;
    }).join('');

    if (preselectDonorId) {
      select.value = preselectDonorId;
    } else {
      const firstElig = state.donors.find(d => evaluateDonorEligibility(d).eligible);
      if (firstElig) select.value = firstElig.id;
    }

    document.getElementById('donationDate').value = todayISO();
    document.getElementById('donationVolume').value = 450;
    document.getElementById('donationStorage').value = 'Refrig-A1';
    updateDonationEligibilityHint();
    openModal('recordDonationModal');
  }

  function updateDonationEligibilityHint() {
    const donorId = document.getElementById('donationDonorSelect').value;
    const donor = state.donors.find(d => d.id === donorId);
    const hint = document.getElementById('donationEligibilityHint');
    const submitBtn = document.getElementById('submitDonationBtn');

    if (!donor) return;
    const elig = evaluateDonorEligibility(donor);
    hint.textContent = elig.reason;
    hint.className = `field-hint ${elig.eligible ? 'hint-ok' : 'hint-error'}`;
    submitBtn.disabled = !elig.eligible;
  }

  function handleRecordDonationSubmit(e) {
    e.preventDefault();
    const donorId = document.getElementById('donationDonorSelect').value;
    const donor = state.donors.find(d => d.id === donorId);
    if (!donor) return;

    const elig = evaluateDonorEligibility(donor);
    if (!elig.eligible) {
      showToast(elig.reason, 'error');
      return;
    }

    const component = document.getElementById('donationComponent').value;
    const volume = Number(document.getElementById('donationVolume').value);
    const collectedDate = document.getElementById('donationDate').value;
    const storage = document.getElementById('donationStorage').value.trim();
    const status = document.getElementById('donationScreening').value;
    const shelfDays = SHELF_LIFE_DAYS[component] || 35;
    const expiryDate = addDaysISO(collectedDate, shelfDays);

    const bagId = generateId('BAG', state.inventory);
    state.inventory.unshift({
      id: bagId,
      bloodGroup: donor.bloodGroup,
      component,
      volume,
      collectedDate,
      expiryDate,
      donorId: donor.id,
      donorName: donor.name,
      storage,
      status
    });

    donor.lastDonation = collectedDate;
    donor.totalDonations = (Number(donor.totalDonations) || 0) + 1;

    saveState(
      `Recorded donation ${bagId} (${donor.bloodGroup} ${component}, ${volume} mL) from ${donor.name}.`,
      'Donation'
    );
    showToast(`Donation logged! Bag ${bagId} added as ${status}.`);
    closeModal('recordDonationModal');
    renderAll();
  }

  // Blood Unit CRUD
  function openUnitModal(unitId = null) {
    const form = document.getElementById('unitForm');
    form.reset();
    document.getElementById('unitFormId').value = '';
    document.getElementById('unitModalTitle').textContent = 'Add Blood Unit to Inventory';
    const today = todayISO();
    document.getElementById('unitCollectedDate').value = today;
    document.getElementById('unitExpiryDate').value = addDaysISO(today, 35);

    if (unitId) {
      const unit = state.inventory.find(u => u.id === unitId);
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

    openModal('unitModal');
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

    if (payload.expiryDate < payload.collectedDate) {
      showToast('Expiry date cannot be earlier than collection date.', 'error');
      return;
    }

    if (id) {
      const idx = state.inventory.findIndex(u => u.id === id);
      if (idx !== -1) {
        state.inventory[idx] = { ...state.inventory[idx], ...payload };
        saveState(`Updated blood unit ${id} (${payload.bloodGroup} ${payload.component}, ${payload.status}).`, 'Inventory');
        showToast(`Blood unit ${id} updated.`);
      }
    } else {
      const bagId = generateId('BAG', state.inventory);
      state.inventory.unshift({
        id: bagId,
        donorId: '',
        ...payload
      });
      saveState(`Added blood unit ${bagId} (${payload.bloodGroup} ${payload.component}) to ${payload.storage}.`, 'Inventory');
      showToast(`Blood unit ${bagId} added to inventory.`);
    }

    closeModal('unitModal');
    renderAll();
  }

  function changeUnitStatus(unitId, nextStatus) {
    const unit = state.inventory.find(u => u.id === unitId);
    if (!unit) return;
    unit.status = nextStatus;
    saveState(`Changed bag ${unit.id} (${unit.bloodGroup}) status to ${nextStatus}.`, 'Inventory');
    showToast(`Bag ${unit.id} marked ${nextStatus}.`);
    renderAll();
  }

  function deleteUnit(unitId) {
    const unit = state.inventory.find(u => u.id === unitId);
    if (!unit) return;
    if (!window.confirm(`Delete blood unit ${unit.id} (${unit.bloodGroup} ${unit.component})?`)) return;
    state.inventory = state.inventory.filter(u => u.id !== unitId);
    saveState(`Deleted blood unit ${unit.id} from inventory.`, 'Inventory');
    showToast(`Blood unit ${unit.id} deleted.`, 'warn');
    renderAll();
  }

  // Blood Request CRUD & Crossmatch Fulfillment
  function openRequestModal() {
    document.getElementById('requestForm').reset();
    document.getElementById('reqNeededBy').value = todayISO();
    document.getElementById('reqUnits').value = 1;
    openModal('requestModal');
  }

  function handleRequestSubmit(e) {
    e.preventDefault();
    const newReq = {
      id: generateId('REQ', state.requests),
      patientName: document.getElementById('reqPatientName').value.trim(),
      hospital: document.getElementById('reqHospital').value.trim(),
      bloodGroup: document.getElementById('reqBloodGroup').value,
      component: document.getElementById('reqComponent').value,
      unitsNeeded: Number(document.getElementById('reqUnits').value),
      fulfilledUnits: 0,
      urgency: document.getElementById('reqUrgency').value,
      neededBy: document.getElementById('reqNeededBy').value,
      contact: document.getElementById('reqContact').value.trim(),
      notes: document.getElementById('reqNotes').value.trim(),
      status: 'Pending',
      createdAt: todayISO()
    };

    state.requests.unshift(newReq);
    saveState(
      `${newReq.urgency} request ${newReq.id} created for ${newReq.patientName} (${newReq.unitsNeeded}x ${newReq.bloodGroup} ${newReq.component}).`,
      'Request'
    );
    showToast(`Blood request ${newReq.id} submitted.`);
    closeModal('requestModal');
    renderAll();
  }

  function openFulfillModal(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;
    activeFulfillRequestId = requestId;

    const remaining = Math.max(0, req.unitsNeeded - req.fulfilledUnits);
    const compatibleGroups = getCompatibleDonorGroups(req.bloodGroup, req.component);

    // Filter available units matching component & compatible ABO/Rh
    const matchingUnits = state.inventory
      .filter(u => u.status === 'Available' && u.component === req.component && compatibleGroups.includes(u.bloodGroup))
      .sort((a, b) => {
        // Exact match first, then FEFO (soonest expiry first)
        const aExact = a.bloodGroup === req.bloodGroup ? 0 : 1;
        const bExact = b.bloodGroup === req.bloodGroup ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        return a.expiryDate.localeCompare(b.expiryDate);
      });

    document.getElementById('fulfillRequestSummary').innerHTML = `
      <strong>${escapeHtml(req.id)}</strong> &bull; Patient: <strong>${escapeHtml(req.patientName)}</strong> (${escapeHtml(req.hospital)})<br>
      Required: <strong>${escapeHtml(req.bloodGroup)} ${escapeHtml(req.component)}</strong> &bull; Remaining needed: <strong>${remaining}</strong> unit(s)
      ${req.notes ? `<div class="cell-sub" style="margin-top:4px;">Note: ${escapeHtml(req.notes)}</div>` : ''}
    `;

    const listEl = document.getElementById('fulfillUnitList');
    const confirmBtn = document.getElementById('confirmFulfillBtn');

    if (matchingUnits.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding:20px;">
          No available <strong>${escapeHtml(req.component)}</strong> units compatible with <strong>${escapeHtml(req.bloodGroup)}</strong>
          (compatible groups: ${compatibleGroups.join(', ')}).
        </div>
      `;
      confirmBtn.disabled = true;
    } else {
      confirmBtn.disabled = false;
      listEl.innerHTML = matchingUnits.map((u, idx) => {
        const isExact = u.bloodGroup === req.bloodGroup;
        const autoChecked = idx < remaining ? 'checked' : '';
        return `
          <label class="fulfill-unit-option">
            <div class="fulfill-unit-left">
              <input type="checkbox" class="fulfill-unit-cb" value="${escapeHtml(u.id)}" ${autoChecked}>
              <div>
                <div class="cell-primary">
                  <span class="mono">${escapeHtml(u.id)}</span> &bull;
                  <span class="blood-type-pill">${escapeHtml(u.bloodGroup)}</span>
                  ${isExact ? '<span class="badge badge-available">Exact Match</span>' : '<span class="badge badge-pending">Compatible</span>'}
                </div>
                <div class="cell-sub">${escapeHtml(u.component)} (${escapeHtml(u.volume)} mL) &bull; Storage: ${escapeHtml(u.storage)} &bull; Expires ${formatDateShort(u.expiryDate)}</div>
              </div>
            </div>
          </label>
        `;
      }).join('');
    }

    openModal('fulfillModal');
  }

  function confirmFulfillRequest() {
    const req = state.requests.find(r => r.id === activeFulfillRequestId);
    if (!req) return;

    const selectedIds = Array.from(document.querySelectorAll('.fulfill-unit-cb:checked')).map(cb => cb.value);
    if (selectedIds.length === 0) {
      showToast('Select at least one compatible blood unit to issue.', 'warn');
      return;
    }

    const remaining = Math.max(0, req.unitsNeeded - req.fulfilledUnits);
    if (selectedIds.length > remaining) {
      showToast(`This request only needs ${remaining} more unit(s). Deselect extra bags.`, 'warn');
      return;
    }

    selectedIds.forEach(bagId => {
      const unit = state.inventory.find(u => u.id === bagId);
      if (unit && unit.status === 'Available') {
        unit.status = 'Transfused';
      }
    });

    req.fulfilledUnits += selectedIds.length;
    req.status = req.fulfilledUnits >= req.unitsNeeded ? 'Fulfilled' : 'Partially Fulfilled';

    saveState(
      `Issued ${selectedIds.join(', ')} to ${req.id} (${req.patientName} at ${req.hospital}). Status: ${req.status}.`,
      'Transfusion'
    );
    showToast(`Issued ${selectedIds.length} unit(s) for ${req.id}.`);
    activeFulfillRequestId = null;
    closeModal('fulfillModal');
    renderAll();
  }

  function rejectRequest(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;
    if (!window.confirm(`Mark request ${req.id} for ${req.patientName} as Rejected?`)) return;
    req.status = 'Rejected';
    saveState(`Marked blood request ${req.id} (${req.patientName}) as Rejected.`, 'Request');
    showToast(`Request ${req.id} rejected.`, 'warn');
    renderAll();
  }

  function deleteRequest(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;
    if (!window.confirm(`Delete blood request ${req.id}?`)) return;
    state.requests = state.requests.filter(r => r.id !== requestId);
    saveState(`Deleted blood request ${req.id}.`, 'Request');
    showToast(`Request ${req.id} deleted.`, 'warn');
    renderAll();
  }

  // Settings, Backup & Restore
  function handleSettingsSubmit(e) {
    e.preventDefault();
    state.settings.facilityName = document.getElementById('settingFacilityName').value.trim() || 'HemoVault Blood Center';
    state.settings.lowStockThreshold = Math.max(1, Number(document.getElementById('settingLowStock').value) || 2);
    state.settings.cooldownDays = Math.max(28, Number(document.getElementById('settingCooldownDays').value) || 56);
    saveState('Updated facility settings and alert thresholds.', 'Settings');
    showToast('Settings saved.');
    switchView('settings');
  }

  function exportJsonBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hemovault-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('LocalStorage backup exported as JSON.');
  }

  function importJsonBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.donors) || !Array.isArray(parsed.inventory) || !Array.isArray(parsed.requests)) {
          throw new Error('Invalid backup structure');
        }
        state = {
          donors: parsed.donors,
          inventory: parsed.inventory,
          requests: parsed.requests,
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          settings: parsed.settings || state.settings
        };
        saveState('Imported database backup from JSON file.', 'System');
        showToast('Backup restored successfully.');
        renderAll();
      } catch (err) {
        showToast('Invalid JSON backup file.', 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file);
  }

  function restoreDemoData() {
    if (!window.confirm('Replace current LocalStorage records with fresh sample clinical data?')) return;
    state = createSeedState();
    saveState('Restored sample demonstration dataset.', 'System');
    showToast('Sample data restored.');
    renderAll();
  }

  function wipeAllData() {
    if (!window.confirm('Permanently clear ALL donors, blood units, requests, and logs from LocalStorage?')) return;
    state = {
      donors: [],
      inventory: [],
      requests: [],
      logs: [],
      settings: state.settings
    };
    saveState('Cleared all clinical records.', 'System');
    showToast('All records cleared.', 'warn');
    renderAll();
  }

  // Event Wiring
  function bindEvents() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.querySelectorAll('[data-jump-view]').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.jumpView));
    });

    // Mobile sidebar toggle
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarBackdrop').hidden = false;
      document.getElementById('mobileMenuBtn').setAttribute('aria-expanded', 'true');
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

    // Topbar & View Quick Buttons
    document.getElementById('quickDonorBtn').addEventListener('click', () => openDonorModal());
    document.getElementById('addDonorBtn').addEventListener('click', () => openDonorModal());
    document.getElementById('quickDonationBtn').addEventListener('click', () => openRecordDonationModal());
    document.getElementById('mobileQuickAddBtn').addEventListener('click', () => openRecordDonationModal());
    document.getElementById('quickRequestBtn').addEventListener('click', () => openRequestModal());
    document.getElementById('addRequestBtn').addEventListener('click', () => openRequestModal());
    document.getElementById('addUnitBtn').addEventListener('click', () => openUnitModal());

    // Modal close triggers
    document.querySelectorAll('[data-close-modal]').forEach(el => {
      el.addEventListener('click', () => closeModal(el.dataset.closeModal));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not([hidden])').forEach(m => {
          m.hidden = true;
        });
      }
    });

    // Forms
    document.getElementById('donorForm').addEventListener('submit', handleDonorSubmit);
    document.getElementById('recordDonationForm').addEventListener('submit', handleRecordDonationSubmit);
    document.getElementById('donationDonorSelect').addEventListener('change', updateDonationEligibilityHint);
    document.getElementById('unitForm').addEventListener('submit', handleUnitSubmit);
    const syncUnitExpiry = () => {
      if (!document.getElementById('unitFormId').value) {
        const comp = document.getElementById('unitComponent').value;
        const collected = document.getElementById('unitCollectedDate').value || todayISO();
        document.getElementById('unitExpiryDate').value = addDaysISO(collected, SHELF_LIFE_DAYS[comp] || 35);
      }
    };
    document.getElementById('unitComponent').addEventListener('change', syncUnitExpiry);
    document.getElementById('unitCollectedDate').addEventListener('change', syncUnitExpiry);
    document.getElementById('requestForm').addEventListener('submit', handleRequestSubmit);
    document.getElementById('confirmFulfillBtn').addEventListener('click', confirmFulfillRequest);
    document.getElementById('settingsForm').addEventListener('submit', handleSettingsSubmit);

    // Filters & Search
    ['inventorySearch', 'invFilterBloodGroup', 'invFilterComponent', 'invFilterStatus'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderInventory);
      document.getElementById(id).addEventListener('change', renderInventory);
    });

    ['donorSearch', 'donorFilterBloodGroup', 'donorFilterEligibility'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderDonors);
      document.getElementById(id).addEventListener('change', renderDonors);
    });

    ['requestSearch', 'reqFilterUrgency', 'reqFilterStatus'].forEach(id => {
      document.getElementById(id).addEventListener('input', renderRequests);
      document.getElementById(id).addEventListener('change', renderRequests);
    });

    document.getElementById('compatRecipientGroup').addEventListener('change', renderCompatibilityView);
    document.getElementById('compatComponent').addEventListener('change', renderCompatibilityView);

    document.getElementById('clearLogsBtn').addEventListener('click', () => {
      state.logs = [];
      saveState();
      renderCompatibilityView();
      showToast('Audit log cleared.', 'warn');
    });

    // Backup & Reset buttons
    document.getElementById('exportJsonBtn').addEventListener('click', exportJsonBackup);
    document.getElementById('importJsonInput').addEventListener('change', importJsonBackup);
    document.getElementById('resetDemoBtn').addEventListener('click', restoreDemoData);
    document.getElementById('wipeDataBtn').addEventListener('click', wipeAllData);
  }

  // Initialize App
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    switchView('dashboard');
  });
})();
