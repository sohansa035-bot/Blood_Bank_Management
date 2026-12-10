# HemoVault — Blood Bank Management System (BBMS)

A lightweight, offline-ready Blood Bank Management System built exclusively with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6)**, using browser **LocalStorage** for persistence.

## Features

- **Operational Dashboard**: Live KPIs (available units, eligible donors, open requests, units expiring within 7 days), interactive 8-group ABO/Rh stock cards, component breakdown bars, urgent request queue, and recent activity feed.
- **Blood Inventory Management**: Track individual blood bags (`BAG-XXX`) across Whole Blood, Packed RBC, Platelets, and Fresh Frozen Plasma, with automatic shelf-life expiry detection, search, multi-filter controls, status transitions (`Available`, `Reserved`, `Quarantined`, `Transfused`, `Expired`), and full CRUD.
- **Donor Registry & Eligibility Screening**: Manage donor profiles, vitals (weight, hemoglobin), automatic cooldown calculation (configurable, default 56 days), linked donation history, and one-click donation recording that updates donor stats and adds a new blood bag to inventory.
- **Hospital Blood Requests & Crossmatch Issuance**: Create and triage Routine, Urgent, and Emergency requests. Fulfill requests via a clinically aware ABO/Rh compatibility matcher ordered by exact match and FEFO (First Expired, First Out).
- **Compatibility Checker & Audit Log**: Interactive ABO/Rh compatibility checker for RBC, FFP, and Platelets, full 8×8 RBC compatibility matrix, and chronological audit trail.
- **Data & Settings**: Configure facility name, low-stock threshold, and cooldown period; export/import JSON backups; restore sample data; or clear LocalStorage records.

## Project Structure

- `index.html` — Semantic HTML5 application shell and modals
- `style.css` — Responsive CSS3 clinical dashboard styling
- `script.js` — Vanilla ES6 application logic and `localStorage` persistence (`hemovault_bbms_v1`)
- `README.md` — Project documentation

## How to Run

1. Open `index.html` directly in any modern web browser (no build tools, server, or dependencies required).
2. All changes are automatically saved in browser `localStorage`.

