# CRPF Tender Evaluation Platform - Product Requirements Document

A production-grade multi-agent AI system that automates government tender eligibility evaluation with full explainability, human oversight, and audit trail compliance.

**Experience Qualities**:
1. **Authoritative** - Government-grade interface that projects credibility and institutional trust through formal design patterns
2. **Transparent** - Every AI decision must be traceable with evidence, confidence scores, and human override capabilities
3. **Methodical** - Sequential pipeline workflow that mirrors formal procurement evaluation processes with clear status indicators

**Complexity Level**: Complex Application (advanced functionality, likely with multiple views)
- This is a sophisticated multi-agent orchestration platform with document processing, AI evaluation pipelines, human review workflows, audit logging, and report generation. It requires state management across six specialized agents, file handling for multiple formats, OCR processing, database operations, and a comprehensive evaluation UI with drill-down capabilities.

## Essential Features

### Feature 1: Tender Document Upload & Criteria Extraction
- **Functionality**: Upload tender RFP document (PDF/DOCX) and extract eligibility criteria using Agent 1 (Tender Parser)
- **Purpose**: Convert unstructured tender documents into machine-readable criteria for automated evaluation
- **Trigger**: User drags tender document into upload zone and clicks "Extract Criteria"
- **Progression**: File upload → Agent 1 processing (loading state) → Structured criteria table display → Manual edit capability → Save for evaluation
- **Success Criteria**: Extracted criteria JSON contains all mandatory/optional criteria with types, thresholds, and units; criteria table is editable

### Feature 2: Multi-Bidder Document Submission
- **Functionality**: Upload multiple documents per bidder (PDFs, images, DOCX) for batch evaluation
- **Purpose**: Collect all bidder evidence documents for automated processing through OCR and text extraction
- **Trigger**: User selects bidder, uploads their documents, repeats for all bidders
- **Progression**: Select bidder → Multi-file upload → OCR preview per document → Confidence score display → Repeat for all bidders → Run evaluation button
- **Success Criteria**: System handles scanned PDFs, photographs, and digital documents with OCR confidence tracking

### Feature 3: Automated Multi-Agent Evaluation Pipeline
- **Functionality**: Six-agent sequential pipeline that processes all bidders against all criteria
- **Purpose**: Automate the eligibility evaluation with explainable per-criterion verdicts
- **Trigger**: "Run Evaluation" button after all bidders have submitted documents
- **Progression**: Agent 1 (criteria) → Agent 2 (OCR) → Agent 3 (matcher) → Agent 4 (verdict) → Agent 5 (report) → Agent 6 (review router) → Results display
- **Success Criteria**: Pipeline completes with per-bidder, per-criterion verdicts; ambiguous cases flagged for review; status bar shows current agent

### Feature 4: Evaluation Report with Evidence Trail
- **Functionality**: Detailed verdict table showing criterion-by-criterion evaluation with evidence references
- **Purpose**: Provide human evaluators with complete transparency into AI decisions
- **Trigger**: Pipeline completion automatically navigates to report tab
- **Progression**: Summary cards (eligible/not eligible/review counts) → Bidder accordion list → Criterion verdict table → Evidence document + extracted value → Confidence score → Export PDF
- **Success Criteria**: Every verdict cites specific document, page, extracted value, and confidence; review flags visible with tooltips

### Feature 5: Human Review Queue & Override
- **Functionality**: Dedicated UI for reviewing flagged cases with override and sign-off capabilities
- **Purpose**: Ensure human oversight on ambiguous cases; never auto-reject below 70% confidence
- **Trigger**: Agent 6 routes NEEDS_REVIEW cases to review queue
- **Progression**: Review queue sorted by priority → Select case → View criterion + evidence + reason → Override to ELIGIBLE/NOT_ELIGIBLE → Add notes → Sign off → Log to audit trail
- **Success Criteria**: All overrides logged with officer ID, timestamp, justification; original AI verdict preserved

### Feature 6: Complete Audit Trail
- **Functionality**: Immutable log of all agent decisions, human overrides, and evidence chains
- **Purpose**: Government compliance and formal accountability for procurement decisions
- **Trigger**: Automatic logging on every agent operation and human action
- **Progression**: Agent executes → Input hash + output + model version logged → Human reviews → Override logged → Report generated → Full audit JSON available
- **Success Criteria**: /audit/:tender_id returns complete decision trail with timestamps, agent versions, confidence scores

## Edge Case Handling

- **OCR Failure**: Explicitly flag documents where OCR confidence < 50%; never treat as "not found" → route to manual review
- **Missing Documents**: If criterion expects specific document type not uploaded → NEEDS_REVIEW with reason "Required document not found"
- **Ambiguous Thresholds**: If criterion has no numeric threshold (e.g. "adequate experience") → flag for human interpretation
- **Multi-Language Documents**: Detect non-English text → flag for translation review
- **Corrupted Files**: Upload validation with file integrity checks → clear error message with retry option
- **Conflicting Evidence**: If multiple documents have different values for same criterion → NEEDS_REVIEW with conflict noted
- **Empty Pipeline**: Running evaluation without criteria or bidders → validation error with clear instruction
- **Stale Data**: Criteria edited after bidders uploaded → show warning and require re-upload confirmation

## Design Direction

The design must evoke institutional authority, procedural rigor, and technological confidence. This is a government procurement tool—users are officers processing high-stakes decisions. The interface should feel like a digital command center: serious, professional, data-dense but organized, with military precision in layout and typography.

## Color Selection

- **Primary Color**: `oklch(0.35 0.08 240)` - Deep navy blue communicating government authority and trustworthiness
- **Secondary Color**: `oklch(0.25 0.05 240)` - Darker navy for headers and emphasis
- **Accent Color**: `oklch(0.65 0.15 140)` - Measured teal-green for success states and eligible verdicts
- **Destructive**: `oklch(0.55 0.20 25)` - Professional red for rejection and critical flags
- **Warning**: `oklch(0.75 0.15 65)` - Amber for review-needed states
- **Foreground/Background Pairings**: 
  - Primary navy: White text (#FFFFFF) - Ratio 9.2:1 ✓
  - Accent teal: White text (#FFFFFF) - Ratio 4.8:1 ✓
  - Warning amber: Dark navy (#1a1f3a) - Ratio 8.5:1 ✓
  - Background (light gray `oklch(0.98 0.01 240)`): Primary navy text - Ratio 12.1:1 ✓

## Font Selection

Typography must convey precision and formality appropriate for legal/government documentation, while remaining highly readable for data-heavy interfaces.

- **Primary Font**: IBM Plex Sans - Technical clarity with government-appropriate formality
- **Monospace Font**: JetBrains Mono - For criterion IDs, document references, and confidence scores

**Typographic Hierarchy**:
- H1 (Page Title): IBM Plex Sans Semibold / 32px / -0.02em letter spacing
- H2 (Section Headers): IBM Plex Sans Medium / 24px / -0.01em letter spacing
- H3 (Card Titles): IBM Plex Sans Medium / 18px / normal letter spacing
- Body (Tables, Content): IBM Plex Sans Regular / 15px / 1.6 line height
- Labels: IBM Plex Sans Medium / 13px / 0.01em letter spacing / uppercase
- Monospace (IDs, Scores): JetBrains Mono Regular / 14px / tabular numbers

## Animations

Animations should reinforce the pipeline's sequential nature and provide status feedback without frivolity.

- **Pipeline Progress**: Smooth agent-to-agent transitions with connecting lines that fill from left to right
- **Document Upload**: Subtle scale-in for uploaded file cards with checkmark animation
- **Verdict Reveal**: Staggered fade-in for criterion rows (50ms delay between rows) to emphasize sequential evaluation
- **Review Flags**: Gentle pulse on warning icons to draw attention without distraction
- **Loading States**: Spinner with confidence percentage counter for OCR operations
- **Accordion Expansion**: Smooth height animation (300ms ease-out) for bidder detail rows

## Component Selection

- **Components**: 
  - Tabs for main navigation (Upload Tender / Bidder Submissions / Evaluation Report / Audit Trail)
  - Card for summary statistics and agent status
  - Table for criteria display and verdict results
  - Accordion for per-bidder expandable detail
  - Badge for verdict status (Eligible/Not Eligible/Needs Review)
  - Tooltip for confidence scores and review reasons
  - Progress for pipeline status bar
  - Alert for validation errors and OCR warnings
  - Dialog for human review override interface
  - Button with loading states for all agent triggers
  
- **Customizations**: 
  - Custom file upload zone with drag-drop visual feedback and file type icons
  - Custom pipeline visualization with six agent nodes and connecting progress bars
  - Custom evidence citation component showing document thumbnail + extracted text highlight
  - Custom confidence score display with color-coded threshold bars (< 0.5 red, 0.5-0.7 amber, > 0.7 green)
  
- **States**: 
  - Buttons: Default (navy solid) / Hover (darker navy) / Active (pressed inset) / Disabled (muted gray) / Loading (spinner + disabled)
  - File cards: Uploading (progress bar) / Success (green checkmark) / Error (red X with retry)
  - Verdict badges: Eligible (green background) / Not Eligible (red background) / Needs Review (amber background with flag icon)
  
- **Icon Selection**: 
  - UploadSimple for tender/document upload
  - FilePdf, FileDoc, Image for file types
  - CheckCircle for eligible verdicts
  - XCircle for not eligible
  - Warning for needs review
  - Eye for evidence preview
  - Download for report export
  - ClockCounterClockwise for audit trail
  - UserCircle for human reviewer
  
- **Spacing**: 
  - Container padding: p-8
  - Card padding: p-6
  - Section gaps: gap-8
  - Form element gaps: gap-4
  - Table cell padding: px-4 py-3
  
- **Mobile**: 
  - Tabs convert to vertical navigation drawer
  - Tables switch to card-based layout with stacked key-value pairs
  - Multi-column summary cards stack vertically
  - Pipeline visualization becomes vertical with agent nodes stacked
  - File upload zone maintains full-width drag-drop functionality
