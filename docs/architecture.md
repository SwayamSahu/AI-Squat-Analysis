# Formcheck architecture

## Data path

```text
User-selected video (File / object URL)
              |
              v
Browser video element -> 10 fps frame sampling -> MediaPipe Pose Landmarker
              |                                  -> candidate bar-row detector
              v
Normalized landmarks + timestamps -> rep segmentation -> 2D measurements
              |                                      -> deterministic rubric results
              |                                                        |
              +---- local annotated playback / canvas overlay           |
                                                                       v
                  POST /api/assessment (measurements + citation IDs only)
                            |                               |
                            v                               v
               schema & range validation             live skill Markdown
                            |                               |
                            +------ ToolLoopAgent ----------+
                                      |
                                      v
                        validated summary JSON

Report UI: synchronized video, pose overlay, rep markers, evidence details and JSON export
```

## Module map

- `app/squat-analyzer.tsx`: local video processing, MediaPipe initialization, frame sampling and status.
- `app/annotated-player.tsx`: synchronized 2D pose overlay, estimated foot midpoint, unverified candidate bar trace and rep markers.
- `lib/assessment.ts`: rep segmentation, normalized angle geometry, dynamic skill-block parsing and conservative findings.
- `skills/squat_analysis_skill.md`: separately editable source-grounded criteria, citations, view limitations and executable runtime rule block.
- `lib/squat-assessment-agent.ts`: AI SDK ToolLoopAgent, which retrieves one criterion from the live skill and returns schema-validated prose only.
- `app/api/assessment/route.ts`: validates compact inputs, citations, payload bounds and best-effort per-process rate limits. Model text cannot override deterministic statuses.
- `app/api/assessment/skill/route.ts`: no-store endpoint that exposes the Markdown source for runtime analysis and inspection.

## Privacy and limits

The video and decoded frames stay in the browser. Only rep geometry and compact findings are sent to the summary endpoint. The app does not persist video or reports; users can download the JSON report. Pose WebAssembly and the model file are fetched from public CDNs at first use. The bar-row detector is an unvalidated candidate overlay, not a barbell classifier. This prototype is not clinical assessment or safety certification. Public production use should add distributed rate limiting and validate model results against labelled clips.
