# 15-minute Formcheck walkthrough

This walkthrough keeps measured evidence separate from source rules and model narration. Use a real, consented side-view clip; do not use a generated report as proof of accuracy.

## 0:00–5:00 — Product and evidence model

- **0:00–1:00:** Framecheck/Formcheck problem: lifters need evidence they can review, not a black-box score. Target user: a recreational lifter or coach reviewing a set.
- **1:00–2:00:** Show the journey: choose a video → inspect framing → local pose processing → annotated playback → cited, rep-level report.
- **2:00–3:00:** Explain constraints: MP4/MOV/WebM up to 150 MB and 60 seconds; side view, one person, fixed camera, full body/bar/feet in view, good lighting. The clip stays in the browser.
- **3:00–5:00:** Open the skill and show source reference, method, uncertainty and cannot-assess reason. Explain why the hip/knee keypoints are only a proxy for the source's hip-crease/top-of-patella relation.

## 5:00–8:00 — Live application

- Select a new source clip and inspect the preview and framing guidance.
- Run analysis. Point out browser-side MediaPipe pose sampling, progress, visibility, rep boundaries and the bottom-frame marker.
- Scrub the annotated video; show that the skeleton follows the sampled pose track and the report jumps back to evidence timestamps.
- Export the JSON report. Explain that no raw video is sent to the server.

## 8:00–11:00 — Architecture and AI

- Show `lib/assessment.ts` for 2D geometry/rep segmentation and the live `skills/squat_analysis_skill.md` for editable policy and source metadata.
- Show `lib/squat-assessment-agent-prompt.md` and the server route. MediaPipe supplies typed measurements; an AI SDK ToolLoopAgent receives the current skill, can read individual rule excerpts, and returns schema-validated supplementary prose only.
- Point out the guardrail: the agent cannot create or change criterion statuses; deterministic results and citations remain visible if the gateway is unavailable.

## 11:00–13:00 — Accuracy and limitations

- Use a real, consented squat clip if available. Inspect source frames manually and compare the bottom timestamp, landmark placement and bar candidate line with the original footage.
- Demonstrate an unsuitable no-person/occluded clip and show the clear rejection or `CANNOT_ASSESS` result. Do not call a synthetic blank clip a squat-accuracy test.
- Explain documented limits: 2D proxies, heuristic bar-line detection, no camera-motion compensation, and no verification of medical/safety outcomes. The official sample result remains unverified because its link was absent from the supplied assignment.

## 13:00–15:00 — Live skill change and questions

- Change `minimum_visibility` in the `depth` runtime rule block, rerun the deterministic core tests, and reanalyze the same clip. The resulting depth gate should change to `CANNOT_ASSESS` when the test visibility is below the new cutoff.
- Restore the committed rule after demonstrating. Show the matching test in `lib/assessment.test.mjs`.
- Close with what is verified and what still needs real-video validation. For scaling, discuss moving rate limiting to shared storage and using a queued GPU/worker pipeline only after measured demand and consent/privacy review.

## Interview prompts to prepare for

- Why MediaPipe and local inference rather than sending video to an LLM?
- How are the 2D angles and rep boundaries calculated, and what is their failure mode?
- Why can this view not prove a 30° toe angle, exact hip crease depth, or bar path over midfoot?
- What stops the model from inventing a verdict, and how are its outputs validated?
- Which real-video cases are still untested? How would calibrated labels and manual landmark review improve precision?
- What changes are needed for multi-instance rate limits, job queues, and 10,000-user operation?
