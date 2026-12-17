# Mokhatlo — SILC Savings Group App for Lesotho

**Mokhatlo** is a mobile-first community savings and internal lending (**SILC / VSLA / Stokvel**) web application built for Lesotho.

It pairs a guided **14-step live SILC meeting engine** (Social Fund + Main Fund, role-based controls, 3-way balance verification, 50% member voting approvals, and an immutable auto-log) with **PayHub REST API** integration for Vodacom Lesotho **M-Pesa** deposits, loan disbursements, repayments, and end-of-cycle share-outs.

> **Note on PayHub:** PayHub is a **separate sibling project** (`../payhub`) running on port `3000`. This repository contains the Mokhatlo web app, its state/meeting engine, and the PayHub client & reverse-proxy integration (`server.js` and `public/js/payhub.js`).

---

## Key Features

1. **14-Step Live Meeting Workflow (`state-manager.js`)**
   - Guided, sequential meeting progression enforced by role:
     - **Chairperson** (`Modulasetulo`) opens, advances (no skipping), and closes/locks the meeting.
     - **Secretary** (`Mongoli`) records attendance, 3-way balance checks, fines, savings, and loan repayments.
     - **Members** vote on payout requests (50% approval threshold).
   - **3-Way Balance Verification** (Steps 2, 6, 7, 13): Reconciles Cash Box + Bank/M-Pesa + Ledger Records before allowing progression.
   - **Uneditable Meeting Auto-Log**: Automatically records timestamped audit entries for every step and transaction.

2. **Social Fund (SF) & Main Fund (MF)**
   - **Social Fund**: Member contributions, emergency loan/gift payout requests with voting, paybacks, and dedicated SF Ledger & Cashbook.
   - **Main Fund**: Weekly share-based savings (`Poloko ea Beke`), fines due & payments, loan requests/approvals/disbursals, loan repayments, and MF + Bank/M-Pesa Cashbooks.

3. **PayHub & M-Pesa Integration**
   - **Customer & Wallet Provisioning** (`POST /api/customers`, `/payment-methods`)
   - **Inflows / Deposits** (`POST /api/charges`): Weekly savings, SF contributions, and loan repayments.
   - **Outflows / Payouts** (`POST /api/payouts`): Approved loan disbursements, SF payouts, and end-of-cycle share-outs.
   - **Reverse Proxy & API Inspector**: Built-in `/payhub-proxy` in `server.js` plus a live PayHub Ledger view in the UI.

4. **End-of-Cycle Share-Out (`Kabelano ea Chelete`)**
   - Calculates each member's profit share proportionally from group loan interest earned, minus any unpaid debt:
     $$\text{Profit Rate} = \frac{\text{Total Group Loan Interest Earned}}{\text{Total Group Savings}}$$
     $$\text{Member Profit Share} = \text{Member Total Savings} \times \text{Profit Rate}$$
     $$\text{Net Payout} = \text{Member Total Savings} + \text{Member Profit Share} - \text{Unpaid Debt}$$

5. **Bilingual Sesotho + English & Mobile-First UI**
   - Switch between **Bilingual (Sesotho + English)**, **Sesotho**, and **English**.
   - Offline-capable local persistence alongside server-side JSON state (`data/mokhatlo-state.json`).

---

## Project Structure

```text
Mokhatlo/
├── data/
│   └── mokhatlo-state.json   # Persisted live meeting & ledger state (auto-created if missing)
├── public/
│   ├── assets/               # Static assets directory
│   ├── css/
│   │   └── styles.css        # Responsive Lesotho theme, badges, modals, receipt cards
│   ├── js/
│   │   ├── app.js            # Main UI controller, navigation & event handlers
│   │   ├── payhub.js         # PayHub REST API client & call inspector
│   │   ├── silc.js           # SILC financial calculations & share-out logic
│   │   ├── storage.js        # LocalStorage persistence & Lesotho seed data
│   │   ├── translations.js   # Bilingual Sesotho / English dictionary
│   │   └── ui.js             # View rendering, receipts, cashbooks & meeting UI
│   └── index.html            # Mobile-first single-page application
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── server.js                 # Express server, meeting/state APIs & /payhub-proxy
├── start-all.js              # Starts sibling ../payhub (3000) and Mokhatlo (5000)
└── state-manager.js          # 14-step SILC meeting state machine & JSON persistence
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- *(Optional, for live payment processing)* The **PayHub** server project placed as a sibling directory at `../payhub`

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

If you also have the sibling PayHub project at `../payhub`:

```bash
npm install --prefix ../payhub
```

### 2. Run the Application

**Option A — Run Mokhatlo only** (Port `5000`):

```bash
npm start
```

**Option B — Run both PayHub (`3000`) and Mokhatlo (`5000`) together** (requires `../payhub`):

```bash
npm run start:all
```

### 3. Open in Browser

- **Mokhatlo Web App**: [http://localhost:5000](http://localhost:5000)
- **System Status Health Check**: [http://localhost:5000/api/system-status](http://localhost:5000/api/system-status)
- **PayHub Interactive API Docs** *(when PayHub is running)*: [http://localhost:3000/docs](http://localhost:3000/docs)

---

## Environment Variables

You can optionally create a `.env` file in the project root:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Port for the Mokhatlo Express server |
| `PAYHUB_URL` | `http://localhost:3000` | Base URL of the external PayHub API server |

---

## API Overview

### Mokhatlo Server Endpoints (`server.js`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/state` | Returns the current meeting & ledger state plus the 14 meeting steps |
| `POST` | `/api/meeting/action` | Executes role-validated meeting actions (`start_meeting`, `advance_step`, `save_attendance`, `verify_balance`, `record_sf_contribution`, `record_sf_payback`, `create_payout_request`, `cast_vote`, `execute_payout`, `pay_fine`, `add_fine`, `record_savings`, `record_loan_repayment`, `close_meeting`) |
| `POST` | `/api/meeting/reset` | Resets state back to default seed data |
| `GET` | `/api/system-status` | Checks Mokhatlo server health and PayHub connectivity |
| `ALL` | `/payhub-proxy/*` | Reverse-proxies frontend requests to `PAYHUB_URL` |

### PayHub Money Flows

| Action | Direction | PayHub Endpoint | Identifier |
| :--- | :--- | :--- | :--- |
| **Add Member** | Register | `POST /api/customers` + `/payment-methods` | `cus_*`, `pm_*` |
| **Weekly Savings / SF / Fines** | Inflow (Charge) | `POST /api/charges` | `ch_*` |
| **Loan Disbursal / SF Payout / Share-Out** | Outflow (Payout) | `POST /api/payouts` | `po_*` |
| **Loan Repayment** | Inflow (Charge) | `POST /api/charges` | `ch_*` |
| **Audit Ledger** | Accounting | `GET /api/transactions` | `txn_*` |

---

## License

ISC
