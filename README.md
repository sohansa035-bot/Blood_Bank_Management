# HemoVault — Blood Bank Management System (BBMS)

A lightweight, offline-ready Blood Bank Management System built exclusively with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+)**, using browser **LocalStorage** for local client-side persistence.

## Features

- **Landing Homepage**: Responsive dark-navy & crimson healthcare overview featuring a Hero showcase, About section, Call-to-Action, and smooth navigation into the live dashboard.
- **Operational Dashboard**: Live KPIs (available units, preliminary screened donors, open requests, units expiring within 7 days), interactive 8-group ABO/Rh stock cards, component breakdown bars, urgent request queue, and recent activity feed.
- **Blood Inventory Management**: Track individual blood bags (`BAG-XXX`) across Whole Blood, Packed RBC, Platelets, and Fresh Frozen Plasma with automatic expiry detection, search, multi-filter controls, validated status transitions (`Available`, `Reserved`, `Quarantined`, `Transfused`, `Expired`), and full CRUD.
- **Donor Registry & Preliminary Screening**: Manage donor profiles, vitals (weight, hemoglobin), cooldown calculation (configurable, default 56 days), preliminary screening statuses (`Preliminary Pass`, `Requires Review`, `Deferred`), linked donation history, and medically confirmed donation recording that updates donor records and adds a new blood bag atomically.
- **Hospital Blood Requests & Issuance**: Create, edit, and triage Routine, Urgent, and Emergency requests. Fulfill requests using component-specific matching ordered by exact match and FEFO (First Expired, First Out), verifying every selected bag before issuance.
- **Compatibility Reference & Audit Log**: Component-separated ABO/Rh compatibility reference (Packed RBC, Whole Blood, and FFP rules kept separate; automated cross-group recommendations disabled for Platelets with a clinical warning), full 8×8 Packed RBC reference matrix, and chronological audit log.
- **Safe LocalStorage Persistence & Backups**: Configure facility name, low-stock threshold, and cooldown period; export/import JSON backups; restore sample data; or recover safely from corrupted LocalStorage data without silently overwriting it.

> **Disclaimer:** HemoVault is an educational Blood Bank Management System prototype. Automated preliminary donor screening and compatibility reference tables do not substitute for qualified medical assessment, laboratory crossmatching, or antibody screening. Browser `localStorage` is local to a single browser and does not provide server-side security, multi-user access, or database transactions.

## Project Structure

```text
Blood_Bank_Management/
├── index.html          # Semantic HTML5 application shell and modals
├── style.css           # Responsive CSS3 clinical dashboard styling
├── README.md           # Project documentation
└── js/
    ├── utils.js        # Constants, date/ID helpers, validation, UI helpers
    ├── storage.js      # Centralized LocalStorage read/write, schema validation, backups
    ├── inventory.js    # Blood bag CRUD, expiry tracking, component compatibility rules
    ├── donors.js       # Donor CRUD, preliminary screening, donation recording
    ├── requests.js     # Hospital request CRUD, matching, safe blood issuance
    └── app.js          # App initialization, navigation, dashboard, event wiring
```

## How to Run

1. Open `index.html` directly in any modern web browser (no build tools, server, or external dependencies required).
2. All records are saved locally in your browser's `localStorage` under the key `hemovault_bbms_v1`.
