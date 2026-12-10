(function (HV) {
  'use strict';

  const U = HV.utils;
  const STORAGE_KEY = 'hemovault_bbms_v1';
  const SCHEMA_VERSION = 2;

  const DEFAULT_SETTINGS = {
    facilityName: 'HemoVault Regional Blood Center',
    lowStockThreshold: 2,
    cooldownDays: 56
  };

  let currentState = null;
  let corruptionInfo = { active: false, rawData: null, error: null };

  function createEmptyState(settings = DEFAULT_SETTINGS) {
    return {
      schemaVersion: SCHEMA_VERSION,
      donors: [],
      inventory: [],
      requests: [],
      logs: [],
      settings: {
        facilityName: String(settings.facilityName || DEFAULT_SETTINGS.facilityName),
        lowStockThreshold: Math.max(1, Number(settings.lowStockThreshold) || DEFAULT_SETTINGS.lowStockThreshold),
        cooldownDays: Math.max(28, Number(settings.cooldownDays) || DEFAULT_SETTINGS.cooldownDays)
      }
    };
  }

  function createSeedState() {
    const today = U.todayISO();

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
        lastDonation: U.addDaysISO(today, -74),
        totalDonations: 6,
        reviewRequired: false,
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
        lastDonation: U.addDaysISO(today, -92),
        totalDonations: 9,
        reviewRequired: false,
        deferred: false
      },
      {
        id: 'DNR-103',
        name: "Liam O'Connor",
        bloodGroup: 'A+',
        age: 26,
        gender: 'Male',
        weight: 78,
        hemoglobin: 15.1,
        phone: '+1 555-0124',
        email: 'liam.oconnor@example.com',
        city: 'Downtown Central',
        lastDonation: U.addDaysISO(today, -22),
        totalDonations: 4,
        reviewRequired: false,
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
        lastDonation: U.addDaysISO(today, -65),
        totalDonations: 3,
        reviewRequired: false,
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
        lastDonation: U.addDaysISO(today, -110),
        totalDonations: 11,
        reviewRequired: false,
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
        lastDonation: U.addDaysISO(today, -120),
        totalDonations: 2,
        reviewRequired: false,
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
        reviewRequired: false,
        deferred: false
      }
    ];

    const inventory = [
      {
        id: 'BAG-101',
        bloodGroup: 'O+',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: U.addDaysISO(today, -10),
        expiryDate: U.addDaysISO(today, 32),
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
        collectedDate: U.addDaysISO(today, -31),
        expiryDate: U.addDaysISO(today, 4),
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
        collectedDate: U.addDaysISO(today, -14),
        expiryDate: U.addDaysISO(today, 28),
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
        collectedDate: U.addDaysISO(today, -8),
        expiryDate: U.addDaysISO(today, 34),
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
        collectedDate: U.addDaysISO(today, -2),
        expiryDate: U.addDaysISO(today, 3),
        donorId: 'DNR-103',
        donorName: "Liam O'Connor",
        storage: 'Agitator-P1',
        status: 'Available'
      },
      {
        id: 'BAG-106',
        bloodGroup: 'A+',
        component: 'Packed RBC',
        volume: 350,
        collectedDate: U.addDaysISO(today, -22),
        expiryDate: U.addDaysISO(today, 20),
        donorId: 'DNR-103',
        donorName: "Liam O'Connor",
        storage: 'Refrig-B1',
        status: 'Available'
      },
      {
        id: 'BAG-107',
        bloodGroup: 'B+',
        component: 'Whole Blood',
        volume: 450,
        collectedDate: U.addDaysISO(today, -12),
        expiryDate: U.addDaysISO(today, 23),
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
        collectedDate: U.addDaysISO(today, -40),
        expiryDate: U.addDaysISO(today, 325),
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
        collectedDate: U.addDaysISO(today, -20),
        expiryDate: U.addDaysISO(today, 345),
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
        collectedDate: U.addDaysISO(today, -5),
        expiryDate: U.addDaysISO(today, 37),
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
        collectedDate: U.addDaysISO(today, -1),
        expiryDate: U.addDaysISO(today, 41),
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
        collectedDate: U.addDaysISO(today, -45),
        expiryDate: U.addDaysISO(today, -3),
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
        neededBy: U.addDaysISO(today, 1),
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
        neededBy: U.addDaysISO(today, -1),
        contact: 'Nurse K. Adams (Ext. 1190)',
        notes: 'Scheduled C-section standby fulfilled.',
        status: 'Fulfilled',
        createdAt: U.addDaysISO(today, -2)
      }
    ];

    const logs = [
      {
        id: 'LOG-103',
        timestamp: U.nowTimestamp(),
        type: 'Request',
        message: 'Emergency request REQ-101 logged for Elena Rostova (2 units A+ Packed RBC).'
      },
      {
        id: 'LOG-102',
        timestamp: U.nowTimestamp(),
        type: 'Inventory',
        message: 'Bag BAG-105 (A+ Platelets) screened negative and marked Available.'
      },
      {
        id: 'LOG-101',
        timestamp: U.nowTimestamp(),
        type: 'System',
        message: 'HemoVault BBMS initialized with baseline clinical dataset.'
      }
    ];

    return {
      schemaVersion: SCHEMA_VERSION,
      donors,
      inventory,
      requests,
      logs,
      settings: { ...DEFAULT_SETTINGS }
    };
  }

  function hasUniqueIds(list, label) {
    const seen = new Set();
    for (const item of list) {
      if (!U.isPlainObject(item) || typeof item.id !== 'string' || !item.id.trim()) {
        return `${label} contains an entry without a valid string ID.`;
      }
      if (seen.has(item.id)) {
        return `Duplicate ID "${item.id}" found in ${label}.`;
      }
      seen.add(item.id);
    }
    return null;
  }

  function validateDonor(d) {
    if (typeof d.name !== 'string' || !d.name.trim()) return `Donor ${d.id} is missing a valid name.`;
    if (!U.isValidBloodGroup(d.bloodGroup)) return `Donor ${d.id} has an invalid blood group.`;
    if (!U.isValidNumberInRange(d.age, 18, 65)) return `Donor ${d.id} has an invalid age (must be 18–65).`;
    if (typeof d.gender !== 'string' || !d.gender.trim()) return `Donor ${d.id} is missing gender.`;
    if (!U.isValidNumberInRange(d.weight, 40, 200)) return `Donor ${d.id} has an invalid weight (40–200 kg).`;
    if (!U.isValidNumberInRange(d.hemoglobin, 8, 20)) return `Donor ${d.id} has an invalid hemoglobin value (8–20 g/dL).`;
    if (typeof d.phone !== 'string' || !d.phone.trim()) return `Donor ${d.id} is missing a phone number.`;
    if (typeof d.city !== 'string' || !d.city.trim()) return `Donor ${d.id} is missing a city/address.`;
    if (d.email !== undefined && typeof d.email !== 'string') return `Donor ${d.id} has an invalid email.`;
    if (d.lastDonation && !U.isValidISODate(d.lastDonation)) return `Donor ${d.id} has an invalid last donation date.`;
    const total = d.totalDonations === undefined ? 0 : Number(d.totalDonations);
    if (!Number.isInteger(total) || total < 0) return `Donor ${d.id} has an invalid totalDonations count.`;
    if (d.deferred !== undefined && typeof d.deferred !== 'boolean') return `Donor ${d.id} has invalid deferred flag.`;
    if (d.reviewRequired !== undefined && typeof d.reviewRequired !== 'boolean') return `Donor ${d.id} has invalid reviewRequired flag.`;
    return null;
  }

  function validateInventoryUnit(bag) {
    if (!U.isValidBloodGroup(bag.bloodGroup) || !U.isValidComponent(bag.component)) {
      return `Blood unit ${bag.id} has an invalid blood group or component.`;
    }
    if (!U.UNIT_STATUSES.includes(bag.status)) {
      return `Blood unit ${bag.id} has an invalid status.`;
    }
    if (!U.isValidNumberInRange(bag.volume, 50, 600)) {
      return `Blood unit ${bag.id} has an invalid volume (50–600 mL).`;
    }
    if (!U.isValidISODate(bag.collectedDate) || !U.isValidISODate(bag.expiryDate)) {
      return `Blood unit ${bag.id} has an invalid collection or expiry date.`;
    }
    if (bag.expiryDate < bag.collectedDate) {
      return `Blood unit ${bag.id} expiry date is earlier than collection date.`;
    }
    if (typeof bag.storage !== 'string' || !bag.storage.trim()) {
      return `Blood unit ${bag.id} is missing a storage location.`;
    }
    return null;
  }

  function validateRequest(req) {
    if (typeof req.patientName !== 'string' || !req.patientName.trim()) return `Request ${req.id} is missing patientName.`;
    if (typeof req.hospital !== 'string' || !req.hospital.trim()) return `Request ${req.id} is missing hospital.`;
    if (typeof req.contact !== 'string' || !req.contact.trim()) return `Request ${req.id} is missing contact.`;
    if (!U.isValidBloodGroup(req.bloodGroup) || !U.isValidComponent(req.component)) {
      return `Request ${req.id} has an invalid blood group or component.`;
    }
    if (!Number.isInteger(req.unitsNeeded) || req.unitsNeeded < 1 || req.unitsNeeded > 20) {
      return `Request ${req.id} has invalid unitsNeeded (1–20).`;
    }
    if (!Number.isInteger(req.fulfilledUnits) || req.fulfilledUnits < 0 || req.fulfilledUnits > req.unitsNeeded) {
      return `Request ${req.id} has invalid fulfilledUnits.`;
    }
    if (!U.URGENCY_LEVELS.includes(req.urgency)) {
      return `Request ${req.id} has an invalid urgency level.`;
    }
    const validStatuses = ['Pending', 'Partially Fulfilled', 'Fulfilled', 'Rejected'];
    if (!validStatuses.includes(req.status)) {
      return `Request ${req.id} has an invalid status.`;
    }
    if (req.status === 'Fulfilled' && req.fulfilledUnits !== req.unitsNeeded) {
      return `Request ${req.id} is Fulfilled but fulfilledUnits does not equal unitsNeeded.`;
    }
    if (req.status === 'Pending' && req.fulfilledUnits !== 0) {
      return `Request ${req.id} is Pending but has non-zero fulfilledUnits.`;
    }
    if (req.status === 'Partially Fulfilled' && (req.fulfilledUnits <= 0 || req.fulfilledUnits >= req.unitsNeeded)) {
      return `Request ${req.id} has inconsistent Partially Fulfilled unit counts.`;
    }
    if (!U.isValidISODate(req.neededBy)) {
      return `Request ${req.id} has an invalid neededBy date.`;
    }
    if (req.createdAt && !U.isValidISODate(req.createdAt)) {
      return `Request ${req.id} has an invalid createdAt date.`;
    }
    return null;
  }

  function validateStateShape(parsed) {
    if (!U.isPlainObject(parsed)) {
      return { valid: false, error: 'Root stored value is not a JSON object.' };
    }
    if (!Array.isArray(parsed.donors) || !Array.isArray(parsed.inventory) || !Array.isArray(parsed.requests)) {
      return { valid: false, error: 'Missing required donors, inventory, or requests arrays.' };
    }
    if (parsed.logs !== undefined && !Array.isArray(parsed.logs)) {
      return { valid: false, error: 'Logs field must be an array.' };
    }
    if (parsed.settings !== undefined && !U.isPlainObject(parsed.settings)) {
      return { valid: false, error: 'Settings field must be an object.' };
    }

    const idError =
      hasUniqueIds(parsed.donors, 'donors') ||
      hasUniqueIds(parsed.inventory, 'inventory') ||
      hasUniqueIds(parsed.requests, 'requests');
    if (idError) {
      return { valid: false, error: idError };
    }

    for (const donor of parsed.donors) {
      const err = validateDonor(donor);
      if (err) return { valid: false, error: err };
    }
    for (const bag of parsed.inventory) {
      const err = validateInventoryUnit(bag);
      if (err) return { valid: false, error: err };
    }
    for (const req of parsed.requests) {
      const err = validateRequest(req);
      if (err) return { valid: false, error: err };
    }

    if (parsed.logs) {
      for (const log of parsed.logs) {
        if (!U.isPlainObject(log) || typeof log.type !== 'string' || typeof log.message !== 'string') {
          return { valid: false, error: 'Audit log contains an invalid entry.' };
        }
      }
    }

    if (parsed.settings) {
      const s = parsed.settings;
      if (typeof s.facilityName !== 'string' || !s.facilityName.trim()) {
        return { valid: false, error: 'Settings facilityName must be a non-empty string.' };
      }
      if (!U.isValidNumberInRange(s.lowStockThreshold, 1, 100)) {
        return { valid: false, error: 'Settings lowStockThreshold must be between 1 and 100.' };
      }
      if (!U.isValidNumberInRange(s.cooldownDays, 28, 180)) {
        return { valid: false, error: 'Settings cooldownDays must be between 28 and 180.' };
      }
    }

    return { valid: true, error: null };
  }

  function normalizeState(parsed) {
    const rawSettings = parsed.settings || {};
    return {
      schemaVersion: SCHEMA_VERSION,
      donors: parsed.donors.map(d => ({ reviewRequired: false, deferred: false, ...d })),
      inventory: parsed.inventory,
      requests: parsed.requests,
      logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, 150) : [],
      settings: {
        facilityName: String(rawSettings.facilityName || DEFAULT_SETTINGS.facilityName),
        lowStockThreshold: Math.max(1, Number(rawSettings.lowStockThreshold) || DEFAULT_SETTINGS.lowStockThreshold),
        cooldownDays: Math.max(28, Number(rawSettings.cooldownDays) || DEFAULT_SETTINGS.cooldownDays)
      }
    };
  }

  function updateStorageIndicator(statusText, isError = false) {
    const label = document.getElementById('lastSavedLabel');
    const dot = document.getElementById('storageStatusDot');
    if (label && statusText) label.textContent = statusText;
    if (dot) dot.classList.toggle('status-error', Boolean(isError));
  }

  function writeRawToStorage(nextState) {
    const serialized = JSON.stringify(nextState);
    localStorage.setItem(STORAGE_KEY, serialized);
  }

  function initStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        const seed = createSeedState();
        currentState = seed;
        corruptionInfo = { active: false, rawData: null, error: null };
        try {
          writeRawToStorage(seed);
          updateStorageIndicator('Initialized locally');
        } catch (saveErr) {
          updateStorageIndicator('LocalStorage write blocked', true);
          U.showToast('Unable to write initial data to LocalStorage. Running in memory.', 'warn');
        }
        return currentState;
      }

      const parsed = JSON.parse(raw);
      const check = validateStateShape(parsed);
      if (!check.valid) {
        throw new Error(check.error);
      }

      currentState = normalizeState(parsed);
      corruptionInfo = { active: false, rawData: null, error: null };
      updateStorageIndicator('Synced locally');
      return currentState;
    } catch (err) {
      let preservedRaw = '';
      try {
        preservedRaw = localStorage.getItem(STORAGE_KEY) || '';
      } catch (_) {
        preservedRaw = '';
      }
      corruptionInfo = {
        active: true,
        rawData: preservedRaw,
        error: err && err.message ? err.message : 'Unable to parse stored JSON.'
      };
      // Keep original corrupted data untouched in localStorage; use empty safe state in memory
      currentState = createEmptyState();
      updateStorageIndicator('Corrupted data preserved', true);
      return currentState;
    }
  }

  function getState() {
    if (!currentState) initStorage();
    return currentState;
  }

  function isCorrupted() {
    return corruptionInfo.active;
  }

  function getCorruptionInfo() {
    return { ...corruptionInfo };
  }

  function appendLog(draft, logMessage, logType = 'System') {
    if (!logMessage) return;
    draft.logs.unshift({
      id: `LOG-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 100)}`,
      timestamp: U.nowTimestamp(),
      type: logType,
      message: logMessage
    });
    if (draft.logs.length > 150) {
      draft.logs = draft.logs.slice(0, 150);
    }
  }

  // Safe transactional update: validates & saves draft, restoring previous state if storage write fails
  function commitState(mutatorFn, logMessage = null, logType = 'System') {
    if (corruptionInfo.active) {
      U.showToast('Corrupted LocalStorage detected. Back up or reset corrupted data first.', 'error');
      return false;
    }

    const snapshot = U.deepClone(getState());
    const draft = U.deepClone(snapshot);

    try {
      const result = mutatorFn(draft);
      if (result === false) return false;
      appendLog(draft, logMessage, logType);

      const check = validateStateShape(draft);
      if (!check.valid) {
        U.showToast(`Invalid data update blocked: ${check.error}`, 'error');
        return false;
      }

      writeRawToStorage(draft);
      currentState = draft;
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      updateStorageIndicator(`Saved ${time}`);
      return true;
    } catch (err) {
      currentState = snapshot;
      updateStorageIndicator('Save failed (reverted)', true);
      const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22);
      U.showToast(
        isQuota
          ? 'LocalStorage quota exceeded. Previous state was restored.'
          : 'Failed to save to LocalStorage. Previous state was restored.',
        'error'
      );
      return false;
    }
  }

  function downloadCorruptedBackup() {
    const raw = corruptionInfo.rawData ?? '';
    U.downloadTextFile(`hemovault-corrupted-raw-${U.todayISO()}.txt`, raw, 'text/plain;charset=utf-8');
    U.showToast('Raw LocalStorage backup downloaded.');
  }

  function replaceStorageExplicitly(nextState, message) {
    const snapshot = U.deepClone(currentState || createEmptyState());
    try {
      const normalized = normalizeState(nextState);
      writeRawToStorage(normalized);
      currentState = normalized;
      corruptionInfo = { active: false, rawData: null, error: null };
      updateStorageIndicator('Synced locally');
      U.showToast(message);
      return true;
    } catch (err) {
      currentState = snapshot;
      U.showToast('Could not write to LocalStorage (quota exceeded or unavailable).', 'error');
      return false;
    }
  }

  function recoverWithSampleData() {
    if (!window.confirm('Overwrite corrupted LocalStorage data with fresh sample data? Download a raw backup first if needed.')) {
      return false;
    }
    return replaceStorageExplicitly(createSeedState(), 'Initialized fresh sample dataset.');
  }

  function recoverWithEmptyData() {
    if (!window.confirm('Overwrite corrupted LocalStorage data and start with an empty database?')) {
      return false;
    }
    return replaceStorageExplicitly(createEmptyState(), 'Initialized empty database.');
  }

  function exportJsonBackup() {
    if (corruptionInfo.active) {
      downloadCorruptedBackup();
      return;
    }
    const payload = JSON.stringify(getState(), null, 2);
    U.downloadTextFile(`hemovault-backup-${U.todayISO()}.json`, payload, 'application/json');
    U.showToast('LocalStorage backup exported as JSON.');
  }

  function importJsonBackup(rawText) {
    try {
      const parsed = JSON.parse(String(rawText));
      const check = validateStateShape(parsed);
      if (!check.valid) {
        U.showToast(`Invalid backup file: ${check.error}`, 'error');
        return false;
      }
      const nextState = normalizeState(parsed);
      appendLog(nextState, 'Imported database backup from JSON file.', 'System');
      return replaceStorageExplicitly(nextState, 'Backup restored successfully.');
    } catch (err) {
      U.showToast('Invalid JSON backup file.', 'error');
      return false;
    }
  }

  function restoreSampleData() {
    if (!window.confirm('Replace current LocalStorage records with fresh sample clinical data?')) {
      return false;
    }
    const seed = createSeedState();
    appendLog(seed, 'Restored sample demonstration dataset.', 'System');
    return replaceStorageExplicitly(seed, 'Sample data restored.');
  }

  function clearAllData() {
    if (!window.confirm('Permanently clear ALL donors, blood units, requests, and logs from LocalStorage?')) {
      return false;
    }
    const empty = createEmptyState(getState().settings);
    appendLog(empty, 'Cleared all clinical records.', 'System');
    return replaceStorageExplicitly(empty, 'All records cleared.');
  }

  function getStorageStats() {
    const st = getState();
    let bytesUsed = 0;
    try {
      bytesUsed = new Blob([localStorage.getItem(STORAGE_KEY) || '']).size;
    } catch (_) {
      bytesUsed = 0;
    }
    return {
      inventoryCount: st.inventory.length,
      donorsCount: st.donors.length,
      requestsCount: st.requests.length,
      sizeKB: (bytesUsed / 1024).toFixed(1)
    };
  }

  HV.storage = {
    STORAGE_KEY,
    initStorage,
    getState,
    isCorrupted,
    getCorruptionInfo,
    commitState,
    downloadCorruptedBackup,
    recoverWithSampleData,
    recoverWithEmptyData,
    exportJsonBackup,
    importJsonBackup,
    restoreSampleData,
    clearAllData,
    getStorageStats
  };
})(window.HemoVault = window.HemoVault || {});
