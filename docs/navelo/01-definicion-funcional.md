# Functional Definition: STS Fleet Request Manager (Demo)

> Derived from **Ticketator**, adapted for an **STS (Ship-to-Ship) tugboat operator** to replace unorganized WhatsApp threads with a traceable, **100% English**, online platform.

---

## 1. Problem & Goal

### Current Pain (WhatsApp)
- Maintenance/repair requests, spare parts, and provisions across the fleet are handled over **WhatsApp**.
- **No traceability**: impossible to tell at a glance who needs to act next or recover old quotes, videos, and approvals.
- **Bottlenecks**: delays between Vessel, Owner, and Technical Department are invisible.

### Platform Goal
Turn every vessel request into a **traceable case** with:
1. **3-way "Who Has the Ball"** (`Captain` ↔ `Owner` ↔ `Tech Dept`) visible on every card and detail view.
2. **Complete audit & ownership history**: every message, quote, approval, and time spent per party.
3. **60-second Video + Voice + AI**: Captains record/upload a short video (max 60s) from mobile or bridge PC; **Gemini AI** transcribes and structures the English title and technical description automatically.
4. **Fleet-wide control** by vessel and a **"My Turn" (`Waiting on Me`)** filter.

---

## 2. Fleet Catalog (Initial Vessels)

Configured in the vessel catalog (extensible from Settings):
- `Ledra Ena`
- `Ledra II`
- `Ledra III`
- `Pavlos T`
- `Ledra Express`
- `Ledra Pride`
- `Ledra Explorer`
- `Ledra Pioneer`
- `Othello`

*(Additional vessels up to 12–14+ can be added anytime from the Vessel Catalog settings.)*

---

## 3. Roles & Visibility (3-Way)

| Role | Who | Visibility | Key Capabilities |
| :--- | :--- | :--- | :--- |
| **Captain** (`captain`) | Vessel Captain (linked to vessel account/email) | **Own vessel only** | Create requests (video/photo/voice), route to Owner (or directly to Tech Dept if urgent), answer clarifications, **confirm receipt/repair to close** |
| **Owner** (`owner`) | Fleet Owner / Management | **All vessels** | Review requests, request info, route to Tech Dept, handle **Provisions** directly with Captain, **approve/reject all quotes** |
| **Tech Dept** (`tech`) | Technical Superintendent / Engineering | **All vessels** | Diagnose issues from 60s videos/photos, ask clarifications **to either Captain or Owner**, submit **1 or more multi-currency quotes**, coordinate repair/dispatch |

> **Demo Mode (Online):** Includes a **1-click Role & Vessel Switcher** in the header to jump between *Captain (any vessel)*, *Owner*, and *Tech Dept* live during the presentation without logging out.

---

## 4. Request Categories & Routing Rules

1. **Maintenance / Repair** (`maintenance`)
   - Flexible routing: Captain can send to **Owner** (default) or directly to **Tech Dept** (visible to Owner).
   - Involves **Captain ↔ Owner ↔ Tech Dept**.
2. **Spare Parts** (`spare_parts`)
   - Flexible routing: Captain → **Owner** or directly to **Tech Dept**.
   - Involves **Captain ↔ Owner ↔ Tech Dept**.
3. **Provisions** (`provisions`)
   - Direct flow: **Captain ↔ Owner** (bypasses Tech Dept).

**Priorities:** `Normal` | `High` | `Urgent` *(Vessel immobilized / STS window at risk)*.

---

## 5. Lifecycle & 3-Way "Who Has the Ball"

| Status | Label (UI) | Ball (`waitingFor`) | Description |
| :--- | :--- | :--- | :--- |
| `submitted` | **New Request** | `owner` *(or `tech` if routed directly)* | Created by Captain with video/photo/description |
| `needs_info` | **Needs Info** | `captain` *(or `owner`)* | Tech Dept or Owner requested clarification |
| `tech_review` | **In Technical Review** | `tech` | Tech Dept diagnosing / sourcing quotes |
| `quote_approval` | **Pending Owner Approval** | `owner` | Tech Dept submitted quote(s); Owner must approve/reject |
| `in_execution` | **Approved / In Progress** | `tech` *(or `owner` for provisions)* | Approved by Owner; purchase, dispatch, or repair underway |
| `captain_validation` | **Pending Captain Sign-off** | `captain` | Delivered / repaired; **Captain** verifies on board |
| `closed` | **Closed** | `none` | Confirmed by Captain; full history archived |
| `rejected` | **Rejected** | `none` | Declined by Owner with reason logged |

### Typical Flows
- **Maintenance / Spare Parts:**
  `Captain creates (+ 60s video)` → `Owner` → `Tech Dept (uploads quote)` → `Owner (approves)` → `Tech Dept (executes/ships)` → `Captain (validates & closes)`
- **Urgent Direct Route:**
  `Captain creates (routed to Tech)` → `Tech Dept` ↔ `Captain/Owner` → `Owner (approves quote)` → `Tech Dept` → `Captain (closes)`
- **Provisions:**
  `Captain creates` → `Owner (approves/arranges)` → `Captain (confirms delivery & closes)`

---

## 6. Key Features

### 6.1 Mobile + Bridge PC UX & 60s Video + Gemini AI
- **Responsive layout** designed for both phone/tablet (on deck / engine room) and bridge PC.
- **60-second video upload / mobile camera capture** (`capture="environment"`), plus photos & PDFs.
- **Gemini AI auto-structuring**: transcribes voice/video audio and generates a clear English **Title** and **Technical Summary** automatically.

### 6.2 Multi-Currency Quotes & Owner Approval
- Tech Dept can attach **one or multiple quote options** (`amount`, `currency: USD | EUR | GBP | ...`, `supplier`, `leadTime`, `PDF attachment`).
- **Owner** always has final sign-off (**Approve** a selected quote or **Reject / Request alternative**), with timestamp and user logged.

### 6.3 "Who Has the Ball" & Ownership History
- Prominent badge on every card and modal:
  - `Waiting on: Captain (Ledra Ena)`
  - `Waiting on: Owner`
  - `Waiting on: Tech Dept`
- **"My Turn" filter** (`waitingFor === currentRole`).
- **Ownership History Modal**: visual timeline showing exact duration held by Captain, Owner, and Tech Dept.

### 6.4 Notifications (Demo Scope)
- **In-app** real-time turn indicators and badges.
- Email/WhatsApp/Push alerts deferred to post-demo phase once the client validates the workflow.
