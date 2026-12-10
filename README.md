# Formcheck — AI squat video review

A consumer-facing prototype for reviewing a side-view barbell squat video. It samples video locally, estimates pose with MediaPipe, segments repetitions, overlays tracked landmarks on synchronized playback, and cites findings against the supplied Chapter 2 squat reference. An AI SDK agent reads the editable skill to summarize the deterministic report. It never sees the video and cannot change per-rep verdicts.

## Run locally

Requirements: Node.js 22+ and pnpm.

```sh
pnpm install
pnpm dev
```

Open the local Next.js development URL. The app needs network access on first use to download MediaPipe Tasks Vision WebAssembly and its pose model. Browser support for the selected video codec is required. No database, video storage, or account setup is used.

### AI Gateway

In v0 previews and Vercel deployments, AI Gateway authentication is provided by the platform. Local model summaries may require an `AI_GATEWAY_API_KEY` supplied by your own local Vercel AI Gateway setup; without it, the app keeps the deterministic report and returns a fallback summary. Never commit a real key. No project-level key is required for the v0 preview.

## Video input requirements

- MP4, MOV, WebM or M4V; at most 150 MB and 60 seconds.
- Record one lifter with a fixed side-on camera; keep the full body, feet and complete bar in frame when possible.
- Bright, even lighting and a stable background improve tracking. The tracker selects a pose candidate and favors continuity across frames, but it is not a reliable multi-person identity or rejection system; avoid other people in the shot.
- Model inference samples about 10 frames/second with a maximum width of 640 px. Poor or missing landmarks and incomplete rep tracks produce an error or `CANNOT_ASSESS`.

The video is processed in the browser and is not uploaded. The AI endpoint receives only compact rep measurements and criteria. Reports are not persisted; the user can download one as JSON.

## Project files

- `skills/squat_analysis_skill.md` — editable, cited source criteria and the live runtime rule block.
- `lib/squat-assessment-agent-prompt.md` — separate AI agent role and guardrails.
- `docs/architecture.md` — data path and system boundaries.
- `docs/api.md` — assessment and skill endpoints.
- `docs/build-notes.md` — verification status, cost and trade-offs.
- `.env.example` — optional local AI Gateway variable name; keep real credentials in your local environment only.

## Important limitations

Only squat-depth proxy results can receive a conservative positive result, and even that is explicitly a pose proxy for hip crease vs top of patella. The source’s exact landmarks cannot be identified automatically by the current model. Angles are 2D observations, not standards. Bar detection is a luminance-based candidate line only and does not issue a pass/fail. Knee/foot alignment, stance, spine position, eye gaze, muscle recruitment, pain, bar load and injury risk cannot reliably be inferred from this side view. No real-video accuracy claim has been established.

The assignment mentions a common YouTube sample but the provided attachment does not contain its URL, so that exact clip could not be run. A labelled difficult-video validation set is also not included; see `docs/build-notes.md` before relying on these outputs.

## Verify and share

```sh
pnpm test:core
pnpm typecheck
pnpm build
```

For source handoff, connect the project to GitHub or use the shadcn CLI install flow. See `docs/build-notes.md` for validation caveats and build trade-offs.
