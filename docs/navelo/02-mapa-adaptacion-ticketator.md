# Technical Adaptation Map: Ticketator → STS Fleet Request Manager

This document maps **Ticketator's** existing modules to the **100% English, online** STS Fleet demo.

---

## 1. Repository & Deployment Strategy

- **New independent repository** seeded from `SOL---TICKETATOR` (`quality` branch).
- **Online deployment:** Separate Firebase Hosting site / Firestore database / Storage bucket / Cloud Functions codebase (or dedicated Firebase project) so `artbpo/ticketator` production is never touched.
- **Gemini AI active:** Reuse `functions/src/gemini_service.ts` with an English maritime prompt for 60s video / voice transcription and structured summary.

---

## 2. Reused Directly (High Leverage)

| Ticketator Module | STS Fleet Usage | Notes |
| :--- | :--- | :--- |
| `src/components/ticket-detail/CommentSection.tsx` + `CommentItemCard.tsx` | Traceable thread with Markdown & attachments | Used for Captain ↔ Owner ↔ Tech communications |
| `src/components/ticket-form/AttachmentDropzone.tsx` + `ImageLightboxModal.tsx` | Photo, PDF, and 60s video upload + lightbox | Add `accept="video/*,image/*,.pdf"` & mobile `capture="environment"` + 60s duration check |
| `src/components/ticket-form/VoiceDictationBox.tsx` + `hooks/useVoiceDictation.ts` | Hands-free voice dictation in English | Ideal for Captains on deck / engine room |
| `src/components/dev-kanban/KanbanBoard.tsx` + `KanbanFiltersBar.tsx` + `KanbanTicketCard.tsx` | Fleet Kanban board for Owner & Tech Dept | Filter by Vessel, Category, Priority, and *"My Turn"* |
| `src/components/user-view/UserTicketList.tsx` + `userTicketGrouping.ts` | Vessel-grouped list view | Maps `companyName` → `vesselName` across the 9+ vessels |
| `src/services/ticketStorageService.ts` | Firebase Storage upload for 60s videos, photos, PDFs | Enforce 60s video validation in UI |
| `functions/src/gemini_service.ts` | Auto-title & technical summary from video/audio | Update prompt in `functions/src/prompts.ts` to English maritime context |

---

## 3. Exact Code Adaptations Required

### 3.1 Roles, Vessels & Demo Switcher (`src/types/user.ts`)
- Change `Role = 'user' | 'dev'` → `Role = 'captain' | 'owner' | 'tech'`.
- Add `vesselName?: string` to `UserProfile` (used when `role === 'captain'`).
- Seed `MOCK_USERS` / demo profiles:
  - 1 Captain per vessel (`Ledra Ena`, `Ledra II`, `Ledra III`, `Pavlos T`, `Ledra Express`, `Ledra Pride`, `Ledra Explorer`, `Ledra Pioneer`, `Othello`)
  - `Owner` (`Fleet Owner`)
  - `Tech Dept` (`Technical Superintendent`)
- Add a **1-click Role & Vessel Switcher** in `Header.tsx` for the live online demo.

### 3.2 Ticket Model & Quotes (`src/types/ticket.ts`)
- `TicketCategory`: `'maintenance' | 'spare_parts' | 'provisions'`
- `TicketStatus`: `'submitted' | 'needs_info' | 'tech_review' | 'quote_approval' | 'in_execution' | 'captain_validation' | 'closed' | 'rejected'`
- `waitingFor` / `lastActorRole`: `'captain' | 'owner' | 'tech' | 'none'`
- `vesselName`: replaces/aliases `companyName` (UI labels: *Vessel / Tugboat*).
- Add `quotes?: QuoteOption[]` and `approvedQuoteId?: string`:
  ```ts
  export interface QuoteOption {
    id: string;
    supplier: string;
    amount: number;
    currency: 'USD' | 'EUR' | 'GBP' | string;
    leadTime?: string;
    notes?: string;
    attachmentUrl?: string;
    attachmentName?: string;
    submittedBy: string;
    submittedAt: string;
    status: 'pending' | 'approved' | 'rejected';
  }
  ```

### 3.3 3-Way "Who Has the Ball" & Ownership History
- **`src/utils/ticketFlow.ts`**:
  - `TicketWaitingFor = 'captain' | 'owner' | 'tech' | 'none'`.
  - Support flexible initial routing (`owner` by default, or `tech` if Captain selects direct technical routing; always `owner` for `provisions`).
  - Allow Tech Dept comments/clarifications to target **either** `captain` or `owner`.
  - Enforce `captain_validation` → `closed` only by `captain`.
- **`src/utils/slaUtils.ts` & `src/components/ticket-detail/OwnershipHistoryModal.tsx`**:
  - Extend `TicketOwnershipSegment['owner']` to `'captain' | 'owner' | 'tech'`.
  - Display 3-party time breakdown (Captain / Owner / Tech Dept) in English.

### 3.4 Creator & Detail Views (Mobile + Bridge PC)
- **`src/components/ticket-form/SmartTicketCreator.tsx`**:
  - Replace screen-recorder-first layout with **Mobile/PC Video (max 60s) + Photo + Voice Dictation**.
  - Add **Vessel** selector (locked to Captain's vessel when logged in as Captain), **Category** (`Maintenance`, `Spare Parts`, `Provisions`), **Priority**, and **Send to** (`Owner (Standard)` / `Tech Dept (Direct)` — hidden for `Provisions`).
- **`src/components/ticket-detail/TicketDetailModal.tsx`**:
  - Prominent **3-way "Who Has the Ball"** banner + quick handoff actions (*Ask Captain*, *Send to Tech Dept*, *Submit Quote*, *Approve Quote*, *Mark Delivered / Fixed*, *Confirm & Close*).
  - **Quotes & Approval Card**: Tech Dept can add 1 or more multi-currency quotes; Owner can approve one or reject.
  - Inline `<video controls>` player for 60s vessel videos.

### 3.5 Cleanups (Remove/Hide Unused Ticketator Modules)
Remove from `App.tsx` & `Header.tsx`:
- `emailer` (`EmailerMainView`)
- `peer-balance` (`PeerBalanceMainView`)
- `questionnaire` (`QuestionnaireMainView`, `?dudas=`)
- `time-tracking` (`TimeTrackingDashboard`)
- `BatchDeployModal` & `FloatingPipWidget` (Document PiP screen recorder)
- `mcp-server/` & `antigravityConversationId`
- Resend email triggers (keep disabled/optional until post-demo phase).
