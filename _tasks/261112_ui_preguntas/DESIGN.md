---
name: Executive Precision
colors:
  surface: '#f8f9ff'
  surface-dim: '#ccdbf4'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dde9ff'
  surface-container-highest: '#d5e3fd'
  on-surface: '#0d1c2f'
  on-surface-variant: '#444651'
  inverse-surface: '#233144'
  inverse-on-surface: '#ebf1ff'
  outline: '#757682'
  outline-variant: '#c5c5d3'
  surface-tint: '#4059aa'
  primary: '#00236f'
  on-primary: '#ffffff'
  primary-container: '#1e3a8a'
  on-primary-container: '#90a8ff'
  inverse-primary: '#b6c4ff'
  secondary: '#1b6b51'
  on-secondary: '#ffffff'
  secondary-container: '#a6f2d1'
  on-secondary-container: '#237157'
  tertiary: '#003122'
  on-tertiary: '#ffffff'
  tertiary-container: '#004a34'
  on-tertiary-container: '#43c093'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dce1ff'
  primary-fixed-dim: '#b6c4ff'
  on-primary-fixed: '#00164e'
  on-primary-fixed-variant: '#264191'
  secondary-fixed: '#a6f2d1'
  secondary-fixed-dim: '#8bd6b6'
  on-secondary-fixed: '#002116'
  on-secondary-fixed-variant: '#00513b'
  tertiary-fixed: '#80f9c8'
  tertiary-fixed-dim: '#62dcad'
  on-tertiary-fixed: '#002115'
  on-tertiary-fixed-variant: '#00513a'
  background: '#f8f9ff'
  on-background: '#0d1c2f'
  surface-variant: '#d5e3fd'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.025em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.015em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Inter
    fontSize: 14.5px
    fontWeight: '400'
    lineHeight: 23px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: -0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.01em
  caption:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system establishes an architectural, high-trust environment tailored for complex B2B software configuration, regulatory evaluation, and onboarding workflows (such as FIS and Loss intake configurations). The interface eliminates cognitive friction across high-density operational questionnaires through a deliberate fusion of Scandinavian modernism and institutional precision. 

The aesthetic is characterized by a warm, humanized canvas that avoids stark clinical sterility while preserving absolute clarity. Elevated pure-white configuration surfaces float deliberately over an off-white foundation, creating immediate structural orientation. Interactions rely on tactile, state-aware option structures, disciplined data typography, and restrained status accents to communicate authority, completeness, and meticulous auditability.

## Colors

The palette establishes visual rigor through a disciplined balance of high-contrast structural indigos, calming semantic mints, and warm architectural neutrals.

- **Background Canvas (`#FAF9F6`)**: A tailored off-white/cream foundation that prevents screen fatigue during prolonged institutional auditing and technical intake sessions.
- **Card and Surface (`#FFFFFF`)**: Pure optical white dedicated to interactive containers, form groups, and nested content panels to signal interactable space.
- **Primary Accent (`#1E3A8A` base, `#172554` hover/active)**: Deep corporate indigo used strictly for decisive interactions, focused state rings, selected option perimeters, primary navigation nodes, and primary action buttons.
- **Success & Status (`#065F46` text/border, `#D1FAE5` surface background, `#6EE7B7` accent)**: Restrained, non-vibrant mint green tones reserved exclusively for verification markers, recommended pathways ('Recomendado'), and resolved intake phases ('Respondida').
- **Neutrals & Borders**:
  - `slate-900` (`#0F172A`): Maximum optical weight for headers, primary decision labels, and quantitative progress values.
  - `slate-700` (`#334155`): Calibrated body copy for technical guidance, option explanations, and legal parameters.
  - `slate-500` (`#64748B`): Secondary supporting metadata, input hints, unselected indicators, and structural hierarchy cues.
  - `slate-200` (`#E2E8F0`) / `slate-100` (`#E5E7EB`): Structural dividers, resting container borders, and neutral tab tracks.

## Typography

The typographic hierarchy utilizes **Plus Jakarta Sans** for structural section markers, phase headlines, and high-impact labels, paired with **Inter** for all dense transactional copy, inputs, questionnaires, and metadata.

- **Headline Treatment**: Section headers and questionnaire categories leverage geometric proportions and tightened tracking (`-0.02em`) to deliver authoritative wayfinding.
- **Body Hierarchy**: Standard intake descriptions set between `14px` and `15px` (`body-md`) demand generous, controlled line-heights (`1.55` to `1.6`) to ensure high readability of intricate compliance criteria and legal risk definitions.
- **Labeling & Tagging**: Badges, status markers, and radio indicator text utilize high-clarity medium/semibold weights to anchor interactive states against muted neutral narrative blocks.

## Layout & Spacing

The system implements an asymmetrical split-pane layout model configured specifically for macro-navigation alongside linear intake workflows:

- **Navigation Shell**: A fixed 320px collapsible contextual sidebar manages audit stages, macro-phases, and sub-phase completion statuses. On viewport widths below 1024px, the sidebar collapses into a slide-over modal drawer.
- **Configuration Stage**: A fluid work canvas centered within a max-width container of `960px` to maintain optimal line-lengths for technical evaluation questions and input controls.
- **Grid Structure**: Content fields use an adaptable 12-column layout. Multi-choice configuration units default strictly to an evenly spaced 2x2 grid on desktop and tablet screens (each card spanning 6 columns with a `1.5rem` / `space-lg` gap), snapping to a single-column stacked layout on mobile screens (< 768px).
- **Rhythm**: Component internals preserve disciplined whitespace: `space-lg` (24px) for card body padding, `space-md` (16px) between field titles and nested description nodes, and `space-xl` (40px) demarcating autonomous question blocks.

## Elevation & Depth

Visual hierarchy uses crisp architectural delineation and restrained, ambient physical depth:

- **Surface Layering**: The primary foundation rests at base canvas (`#FAF9F6`). Primary intake cards, option tiles, and the structured sidebar exist at surface elevation (`#FFFFFF`), relying primarily on a sharp `1px` border (`#E2E8F0`) rather than heavy dropshadows.
- **Ambient Shadow Token**: Active configuration panels and cards gain subtle presence via an ambient, cool-tinted shadow formula: `0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 4px 12px -2px rgba(15, 23, 42, 0.03)`.
- **Selected State Elevation**: Selected 2x2 option cards replace resting borders with an authoritative `2px` inset/outline in Indigo (`#1E3A8A`) complemented by a gentle soft glow: `0 0 0 1px #1E3A8A, 0 4px 14px -3px rgba(30, 58, 138, 0.12)`.
- **Flyouts and Expandables**: Disclosure panels (notes, file dropzones) emerge directly within the parent card boundary using a background shift to `#F8FAFC` and a top separator border of `#E5E7EB`, avoiding floating elevation to keep contextual association anchored.

## Shapes

The interface embraces a precise, balanced geometry calibrated to a unified baseline:

- **Standard Containers & Cards**: Set to `10px` to `12px` border radius (`rounded-lg`), producing tailored, contemporary panels that soften high data density without losing structural discipline.
- **Interactive Form Elements**: Input fields, select triggers, and action buttons align at `8px` (`rounded`), providing crisp focal targets.
- **Status Tags & Badges**: Set to `6px` or full pill execution depending on context (`rounded-sm` for system status; pill-shaped `9999px` for phase progress pills and priority indicators).

## Components

### 2x2 Option Cards
- **Architecture**: A distinct 2-column, 2-row option grid. Each tile is wrapped in `#FFFFFF` with a `1px` solid `#E2E8F0` border and `12px` border radius.
- **Interactive States**:
  - *Default*: Background `#FFFFFF`, border `#E2E8F0`. Title in `#0F172A`, technical explainer in `#334155`.
  - *Hover*: Border shifts to `#CBD5E1` with subtle translation (`-1px` Y-axis).
  - *Selected*: Border shifts to `2px` solid `#1E3A8A`, background remains pure white, radio indicator fills with an active indigo disc.
- **Radio Indicator**: 20px custom circular target positioned top-right or top-left. Features a clean 1.5px `#CBD5E1` ring when inactive, transitioning to a solid `#1E3A8A` border with an inner `8px` Indigo bullet on selection.

### Status Badges & Priority Chips
- **'Recomendado' Badge**: Surface `#D1FAE5`, border `1px` solid `#A7F3D0`, typography `#065F46` (`12px`, semibold). Placed neatly in the option card header to guide institutional best practice.
- **'Respondida' Badge**: Surface `#ECFDF5`, typography `#047857`, preceded by an integrated checkmark icon. Applied to sidebar progress nodes and question headers once validated.
- **Warning/Required Marker**: Discrete `#DC2626` badge or text tag for missing regulatory declarations.

### Progressive Disclosure Expandables
- **Trigger**: Flat secondary link or ghost button (`#1E3A8A`, `13px`, medium) situated at the base of configuration questions: *"Añadir notas de auditoría o documentos adjuntos"*.
- **Content Panel**: Smoothly animates height open into a unified recessed well (`#F8FAFC`, bordered by `#E5E7EB`). 
- **Nested Controls**: Houses a multiline textarea for contextual audit notes and an inline drag-and-drop zone (`1px` dashed `#CBD5E1`) for regulatory evidentiary uploads.

### Structured Collapsible Sidebar & Progress Bar
- **Sidebar Shell**: Left-anchored, `#FFFFFF` background with a right-hand delineation border of `1px` solid `#E2E8F0`. Includes macro-phase listing (e.g., *01. Configuración General*, *02. Evaluación de Riesgos FIS*, *03. Mitigación y Pérdida*).
- **Macro-Phase Navigation**: Each stage shows step status icons, title, and count of resolved questions. Active phases show an Indigo left edge highlight (`3px` solid `#1E3A8A`).
- **Global Progress Bar**: Fixed either in the header or sidebar bottom. Height of `6px` with a `#E2E8F0` track and a `#1E3A8A` fill transitioning smoothly into `#6EE7B7` upon reaching 100% phase validation.

### Input Fields & Controls
- **Text Inputs**: Height of `40px`, background `#FFFFFF`, border `1px` solid `#E2E8F0`, placeholder `#94A3B8`. Focus state yields a `2px` Indigo ring (`#1E3A8A`) with zero blur and a clean `1px` outline offset.
- **Buttons**:
  - *Primary*: Background `#1E3A8A`, hover `#172554`, active `#0F172A`, text `#FFFFFF`, radius `8px`, padding `10px 20px`.
  - *Secondary*: Background `#FFFFFF`, border `1px` solid `#E2E8F0`, hover `#F8FAFC`, text `#334155`.