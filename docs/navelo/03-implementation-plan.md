# Navelo — Step-by-Step Implementation Plan

> Adaptation of **Ticketator** into **Navelo (STS Fleet Request Manager)** — 100% English, 3-way "Who Has the Ball" (`Captain` ↔ `Owner` ↔ `Tech Dept`), 9 named vessels (+ extensible catalog), 60s video + Gemini AI, multi-currency quotes, and 1-click Demo Role & Vessel Switcher.

---

## Step 1: Project Setup, Branding & Module Cleanup
- **Dependencies:** Run `npm install` and verify baseline TypeScript/Vite environment.
- **Branding (`package.json`, `index.html`, `src/styles/index.css`):**
  - Rename package/title/meta to **Navelo — STS Fleet Request Manager** (`lang="en"`).
  - Keep clean maritime-friendly palette (slate/navy/sky).
- **Cleanup (`src/App.tsx`, `src/components/header/Header.tsx`):**
  - Remove unused Ticketator views & modals: `emailer`, `peer-balance`, `questionnaire` (`?dudas=`), `time-tracking`, `BatchDeployModal`, `FloatingPipWidget`, `McpConnectModal`.
  - Remove `antigravityConversationId` / Resend email triggers from active UI flows.
  - Translate remaining `App.tsx` / `Header.tsx` / `LoginView.tsx` / `PendingApprovalView.tsx` copy to 100% English.

## Step 2: Domain Types, Fleet Catalog & Demo Switcher
- **Roles & Fleet (`src/types/user.ts`):**
  - Change `Role = 'user' | 'dev'` → `Role = 'captain' | 'owner' | 'tech'`.
  - Add `vesselName?: string` to `UserProfile`.
  - Seed `MOCK_USERS` for all 9 initial vessels (`Ledra Ena`, `Ledra II`, `Ledra III`, `Pavlos T`, `Ledra Express`, `Ledra Pride`, `Ledra Explorer`, `Ledra Pioneer`, `Othello`) + `Fleet Owner` (`owner`) + `Technical Superintendent` (`tech`).
- **Ticket Model & Quotes (`src/types/ticket.ts`):**
  - `TicketCategory`: `'maintenance' | 'spare_parts' | 'provisions'`
  - `TicketStatus`: `'submitted' | 'needs_info' | 'tech_review' | 'quote_approval' | 'in_execution' | 'captain_validation' | 'closed' | 'rejected'`
  - `STATUS_CONFIG`: 100% English labels & colors.
  - `waitingFor` / `lastActorRole`: `'captain' | 'owner' | 'tech' | 'none'`.
  - `vesselName?: string` (replacing/aliasing `companyName`).
  - Add `QuoteOption` interface and `quotes?: QuoteOption[]`, `approvedQuoteId?: string`, `rejectionReason?: string`.
- **Vessel Catalog (`src/services/ticketCatalogService.ts`, `SystemSettingsModal.tsx`):**
  - Default vessels list = the 9 named STS tugboats, extensible from Vessel Catalog settings.
- **Demo Role & Vessel Switcher (`src/context/AuthContext.tsx`, `src/components/header/Header.tsx`):**
  - Default demo mode enabled when unconfigured/offline or via 1-click **Demo Role & Vessel Switcher** in `Header.tsx` so presenters can jump between *Captain (any of the 9 vessels)*, *Owner*, and *Tech Dept* live without logging out.

## Step 3: 3-Way "Who Has the Ball" & Ownership History
- **Workflow Engine (`src/utils/ticketFlow.ts`):**
  - `TicketWaitingFor = 'captain' | 'owner' | 'tech' | 'none'`.
  - Initial routing: `owner` by default, or `tech` if Captain selects direct technical routing (always `owner` for `provisions`).
  - Support Tech Dept clarifications targeting **either** `captain` or `owner`.
  - Enforce `captain_validation` → `closed` only by `captain`.
- **Ownership Time Tracking (`src/utils/slaUtils.ts`, `src/components/ticket-detail/OwnershipHistoryModal.tsx`):**
  - Extend `TicketOwnershipSegment['owner']` to `'captain' | 'owner' | 'tech'`.
  - Display 3-party time breakdown (*Captain* / *Owner* / *Tech Dept*) in English.

## Step 4: Mobile + Bridge PC Request Creator & Gemini AI Prompt
- **Creator (`src/components/ticket-form/SmartTicketCreator.tsx`, `AttachmentDropzone.tsx`):**
  - Replace screen-recorder-first flow with **60s Video Upload / Mobile Camera Capture** (`accept="video/*,image/*,.pdf"`, `capture="environment"`, max 60s duration check) + Photos + English Voice Dictation (`VoiceDictationBox`).
  - Add **Vessel** selector (auto-locked to Captain's vessel when `role === 'captain'`), **Category** (`Maintenance / Repair`, `Spare Parts`, `Provisions`), **Priority** (`Normal`, `High`, `Urgent`), and **Send to** (`Owner (Standard)` / `Tech Dept (Direct)`, hidden for `Provisions`).
- **Gemini AI (`functions/src/prompts.ts`):**
  - Update AI transcription/structuring prompt to English maritime/tugboat context (generating concise English Title & Technical Summary).

## Step 5: Fleet Views, Detail Modal & Multi-Currency Quotes
- **Fleet Views (`KanbanBoard.tsx`, `KanbanFiltersBar.tsx`, `KanbanTicketCard.tsx`, `UserTicketList.tsx`, `UserTicketCard.tsx`):**
  - Captain sees **own vessel only**; Owner & Tech Dept see **all vessels** (Kanban + Vessel-grouped list).
  - Filters: Vessel, Category, Priority, and **"My Turn"** (`waitingFor === currentRole`).
  - Prominent badge on every card: `Waiting on: Captain (Vessel)` / `Waiting on: Owner` / `Waiting on: Tech Dept`.
- **Detail Modal (`TicketDetailModal.tsx` & `src/components/ticket-detail/sections/`):**
  - Prominent 3-way **"Who Has the Ball"** banner + role-aware quick handoff actions (*Ask Captain*, *Ask Owner*, *Send to Tech Dept*, *Submit Quote*, *Approve Quote*, *Reject*, *Mark Delivered / Fixed*, *Confirm & Close*).
  - **Quotes & Owner Approval Card:** Tech Dept adds 1+ multi-currency quotes (`USD | EUR | GBP`, supplier, lead time, notes, PDF attachment); Owner approves one or rejects with reason.
  - Inline `<video controls>` player for 60s vessel videos.

## Step 6: Seed Demo Fleet Cases & Final Verification
- **Demo Seed (`src/services/ticketLocalStore.ts`):**
  - Seed realistic STS tugboat cases across the 9 vessels (`Ledra Ena`, `Ledra II`, `Ledra III`, `Pavlos T`, `Ledra Express`, `Ledra Pride`, `Ledra Explorer`, `Ledra Pioneer`, `Othello`) covering `maintenance`, `spare_parts`, and `provisions` across all lifecycle stages.
- **Verification:**
  - Update unit tests in `tests/` for `ticketFlow` and `slaUtils` (3-way).
  - Run `npm run build` (`tsc && vite build`) and `npm test` (`vitest run`) to confirm zero errors.
  - Smoke-test the running app in the browser across Captain, Owner, and Tech Dept roles.
