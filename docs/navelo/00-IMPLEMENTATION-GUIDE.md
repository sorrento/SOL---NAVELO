# Navelo — Setup & Implementation Guide

Welcome to **Navelo** (`SOL - NAVELO`), branched/cloned from **Ticketator** (`quality`) as an independent project for the **STS Tugboat Fleet Request Manager** demo.

---

## 1. Repository & GitHub Setup (Manual 1-Time Step)

Because `SOL---TICKETATOR` is your own GitHub repo (and `gh` CLI is not installed here), `SOL - NAVELO` is initialized locally on branch `main` with `upstream` pointing to `SOL---TICKETATOR` (push disabled for safety).

To connect **Navelo** to its own GitHub repository:

1. Create a new **empty** repository on GitHub (e.g., `https://github.com/sorrento/SOL---NAVELO.git` — do **not** initialize with README/gitignore).
2. Run in `SOL - NAVELO`:
   ```powershell
   git remote add origin https://github.com/sorrento/SOL---NAVELO.git
   git push -u origin main
   ```
3. Install dependencies when ready to run locally:
   ```powershell
   npm install
   ```

---

## 2. Online Deployment Setup (Firebase Isolation)

Do **not** deploy directly with Ticketator's existing `firebase.json` / `.firebaserc` until updated, or you will overwrite `artbpo/ticketator`.

Before deploying online:
1. Decide whether to create a **new Firebase project** (e.g. `navelo-sts`) or a **new isolated site/DB/bucket** inside `artbpo`.
2. Update:
   - `.firebaserc` (project ID)
   - `firebase.json` (hosting target/site, firestore database, storage bucket, functions codebase)
   - `.env` (Firebase Web SDK keys for Navelo)
   - `functions/src/` (function name prefixes if sharing a Firebase project)

---

## 3. Documentation Included

- [01-definicion-funcional.md](./01-definicion-funcional.md) — Complete functional specification (100% English, 9 named vessels + extensible, 3-way "Who Has the Ball", flexible routing, multi-currency quotes, 60s video + Gemini AI, mobile + bridge PC, 1-click demo role switcher).
- [02-mapa-adaptacion-ticketator.md](./02-mapa-adaptacion-ticketator.md) — Exact file-by-file adaptation map from Ticketator to Navelo.

---

## 4. Prompt to Start Implementation in Antigravity

Open `c:\Users\milen\Desktop\git26\SOL - NAVELO` in Antigravity and paste this prompt:

> Read `docs/navelo/01-definicion-funcional.md` and `docs/navelo/02-mapa-adaptacion-ticketator.md`. Let's adapt this Ticketator codebase into **Navelo** (100% English UI).
>
> Start with Phase 1 (Core & Demo-ready MVP):
> 1. Clean up `App.tsx` and `Header.tsx` (remove `emailer`, `peer-balance`, `questionnaire`, `time-tracking`, `BatchDeployModal`, `FloatingPipWidget`).
> 2. Update `src/types/user.ts` (`captain | owner | tech`, vessel assignment, 9 initial vessels: `Ledra Ena`, `Ledra II`, `Ledra III`, `Pavlos T`, `Ledra Express`, `Ledra Pride`, `Ledra Explorer`, `Ledra Pioneer`, `Othello`) and `src/types/ticket.ts` (maritime categories, statuses, `QuoteOption[]`, `waitingFor: 'captain' | 'owner' | 'tech' | 'none'`).
> 3. Adapt `src/utils/ticketFlow.ts`, `src/utils/slaUtils.ts`, and `OwnershipHistoryModal.tsx` for 3-way "Who Has the Ball" and ownership time tracking.
> 4. Adapt `SmartTicketCreator.tsx` (mobile + PC 60s video upload/capture, photos, voice dictation, flexible routing for Maintenance/Spare Parts vs Owner-only for Provisions) and `TicketDetailModal.tsx` (inline video player, multi-currency Quotes & Owner Approval card, 3-way handoff actions).
> 5. Add a 1-click **Demo Role & Vessel Switcher** in `Header.tsx` and seed realistic sample cases across the fleet so the demo works immediately.
> 6. Update `package.json`, `index.html`, and branding to **Navelo**.
