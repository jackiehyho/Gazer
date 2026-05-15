# GazeIQ MVP — Implementation Plan
**Generated**: 2026-05-09  
**Deadline**: May 2026  
**Scope**: MVP (unmoderated session runner → AI synthesis → results viewer)

---

## Status

| Wave | Scope | Status | Est. Days |
|------|-------|--------|-----------|
| ✅ Wave 0 | Session Runner (gaze + sentiment + audio) | **Complete** | Done |
| Wave 1 | Infrastructure & Auth | Pending | 2–3 |
| Wave 2 | Study Builder | Pending | 3–4 |
| Wave 3 | Session → Firebase integration | Pending | 2–3 |
| Wave 4 | AI Processing Pipeline | Pending | 3–4 |
| Wave 5 | Results Viewer | Pending | 4–5 |
| Wave 6 | Export & Polish | Pending | 2–3 |

**Total remaining**: ~16–22 days

---

## Risk Register

| Risk | Severity | Likelihood | Mitigation |
|------|----------|------------|------------|
| WebGazer accuracy complaints | High | High | Ship with expectation-setting copy; "directional not clinical" |
| Whisper latency on long sessions | Medium | Medium | Process async; show progress indicator |
| Claude summary quality inconsistency | High | Medium | Iterate prompt heavily in Wave 4 before building Results Viewer |
| Firebase Storage costs on audio | Low | Low | Compress to Opus before upload |
| face-api.js + WebGazer camera conflict | Medium | Certain | Already solved in Wave 0: reuse WebGazer's video element |
| Solo founder bandwidth | High | High | Hard MVP scope — Waves 1–6 only, no scope creep |

---

## Architecture Decisions

### ADR-001: Session data storage
- **Decision**: Raw gaze + expression arrays stored as JSON in Firestore documents (not separate collections)
- **Why**: Sessions are read as a unit; no need for per-event querying at MVP scale
- **Constraint**: Firestore document limit is 1MB — gaze events at 10Hz over 120s = ~2400 events × ~20 bytes = ~48KB. Safe.

### ADR-002: Audio storage
- **Decision**: Upload audio blob to Firebase Storage as `sessions/{sessionId}/audio.webm`
- **Why**: Firestore can't store binary blobs >1MB; Storage is the right layer

### ADR-003: AI processing trigger
- **Decision**: Client-side trigger on session complete → calls Firebase Cloud Function → runs Whisper + Claude pipeline
- **Why**: Keeps API keys server-side; client never sees Whisper/Claude keys

### ADR-004: Participant link architecture
- **Decision**: `/s/{studyId}` public route, no auth required for participants
- **Why**: Zero-friction participant experience; study has session limit + expiry date for abuse prevention

---

## Wave 1 — Infrastructure & Auth
**Est. 2–3 days**

### Issues
- [ ] Firebase project setup (Auth, Firestore, Storage, Functions)
- [ ] Environment variables (`.env.local` with Firebase config, Whisper key, Claude key)
- [ ] React Router v6 routing skeleton (Dashboard, Study Builder, Session Runner, Results, Settings)
- [ ] Firebase Auth (email/password + Google OAuth)
- [ ] Firestore data model (studies, sessions collections)
- [ ] Protected route wrapper

### Data Model
```
studies/{studyId}
  ownerId: string
  title: string
  task: string
  prompts: [{ at: number, text: string }]
  testSurfaceUrl: string | null
  participantLimit: number
  expiresAt: timestamp | null
  createdAt: timestamp

sessions/{sessionId}
  studyId: string
  status: 'recording' | 'processing' | 'complete' | 'failed'
  duration: number
  gazeEvents: [{ t, x, y }]
  expressionEvents: [{ t, expressions }]
  baseline: object
  audioUrl: string
  transcript: [{ timestamp, text }]
  summary: object | null
  createdAt: timestamp
```

### Agent: backend-developer
### Test targets: Auth flow, Firestore read/write, route guards

---

## Wave 2 — Study Builder
**Est. 3–4 days**

### Issues
- [ ] Study Builder page (`/studies/new`, `/studies/:id/edit`)
- [ ] Task briefing rich text input (character count guidance)
- [ ] Time-based prompt sequence builder (add/remove/reorder, time trigger, duration)
- [ ] Test surface upload (PNG/JPG/PDF → Firebase Storage → screenshot preview)
- [ ] Study save → Firestore
- [ ] Participant link generation (`/s/{studyId}`) with copy button
- [ ] Session limit + expiry date settings
- [ ] Dashboard page (list studies, session counts, status)

### Agent: frontend-developer
### Test targets: Form validation, file upload, Firestore write, link copy

---

## Wave 3 — Session Runner → Firebase Integration
**Est. 2–3 days**

### Issues
- [ ] Replace MockWebsite with real study test surface (loaded from Firestore/Storage)
- [ ] Session document created in Firestore on session start
- [ ] Audio blob uploaded to Firebase Storage on session end
- [ ] Gaze + expression arrays written to Firestore on session end
- [ ] Session status set to `'processing'` → trigger AI pipeline
- [ ] Participant-facing session limit enforcement (check count before allowing)
- [ ] `/s/{studyId}` public route renders Session Runner with real study data

### Agent: backend-developer + frontend-developer
### Test targets: Full participant flow end-to-end, storage upload, Firestore write

---

## Wave 4 — AI Processing Pipeline
**Est. 3–4 days** ← **Highest risk wave — iterate here before building Wave 5**

### Issues
- [ ] Firebase Cloud Function: `processSession`
  - Fetch session from Firestore
  - Download audio from Storage → send to Whisper API
  - Run gaze fixation detection (dwell >500ms in zone)
  - Run backtrack detection (return to prior zone)
  - Run UX emotion inference (see PRD logic)
  - Build Claude prompt (see PRD JSON schema)
  - Parse Claude response → store structured summary in Firestore
  - Set session status to `'complete'` or `'failed'`
- [ ] Processing view (spinner + status polling for participant/researcher)
- [ ] Claude prompt iteration (run 5+ real sessions before Wave 5)

### Whisper integration
```
POST https://api.openai.com/v1/audio/transcriptions
model: whisper-1
response_format: verbose_json  ← gives word-level timestamps
```

### Claude prompt key constraints
- Input: gazeEvents, confusionMoments, sentimentTimeline, transcript, promptResponses
- Output: structured summary with footnotes (see PRD F3.4 for exact format)
- Model: claude-sonnet-4-20250514
- Include prompt caching on system prompt (saves ~60% on repeat sessions)

### Agent: backend-developer
### Test targets: Whisper response parsing, fixation algorithm, Claude output schema validation

---

## Wave 5 — Results Viewer
**Est. 4–5 days** ← Build after Wave 4 is producing good summaries

### Issues
- [ ] Results page (`/studies/:studyId/sessions/:sessionId`)
- [ ] AI summary panel (formatted sections, footnote superscripts)
- [ ] Footnote click → gaze replay seeks to timestamp
- [ ] Gaze replay (canvas overlay on test surface, scrubable timeline, gaze dot + trail)
- [ ] Audio playback synced to replay position
- [ ] Sentiment timeline (color-coded emotion bands, click to seek)
- [ ] Fixation heatmap toggle (heatmap.js overlay)
- [ ] Playback speed control (0.5×, 1×, 2×)
- [ ] Session list on study page

### Key technical note
- Gaze replay: store events as array; on scrub, binary-search to timestamp; render dot at (x,y)
- Trail: keep last N=20 points, fade opacity by index
- Audio sync: `audioEl.currentTime = replayPosition`

### Agent: frontend-developer
### Test targets: Footnote navigation, replay seek accuracy, heatmap render

---

## Wave 6 — Export & Polish
**Est. 2–3 days**

### Issues
- [ ] PDF export: html2canvas → jsPDF (summary + heatmap screenshot + key metrics)
- [ ] Settings page (account info, billing placeholder)
- [ ] Free tier enforcement (3 sessions/month limit check)
- [ ] Error states (session failed, processing timeout)
- [ ] Loading skeletons on Results page
- [ ] Participant thank-you screen polish
- [ ] `robots.txt`, basic meta tags, OG image

### Out of scope (post-MVP)
- MP4 video export
- Share link (password-protected)
- Stripe billing
- Team seats

---

## Execution Order Note

**Do not start Wave 5 until Wave 4 produces consistently good Claude summaries.**  
The Results Viewer is only as valuable as the AI output. Run 5–10 real sessions through the pipeline and iterate the Claude prompt before building the viewer UI around it.
