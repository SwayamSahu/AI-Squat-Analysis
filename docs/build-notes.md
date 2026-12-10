# Build, cost and evidence notes

## Timing and cost

- Video size: maximum 150 MB; duration: maximum 60 seconds.
- Sampling cadence: 10 frames/second at up to 640 px wide; decoded frames are processed in the browser.
- The browser-side pose inference has no per-frame inference charge. Actual latency varies by device and browser; no labelled squat clip was supplied for timing, so target-device performance remains unmeasured.
- Each completed report makes one compact AI summary request. The video is never sent to the AI model. At the AI Gateway catalog rates checked on 2026-12-10 for `openai/gpt-4.1-mini` ($0.40/1M input tokens, $1.60/1M output tokens), a short review estimated at 8,000 input + 250 output tokens across its tool loop is about $0.0036. This is a usage estimate, not a measured bill; actual report size, caching, retries and platform pricing vary. Current catalog: https://ai-gateway.vercel.sh/v1/models. If generation fails, the app retains its deterministic assessment and uses a local fallback summary.
- Exact elapsed implementation time was not instrumented and is not claimed here.

## Verification status

- Automated checks on 2026-12-10: all 10 core tests passed; `pnpm typecheck` passed; `pnpm build` completed successfully on Next.js 16.4.6.
- Browser checks on 2026-12-10: the desktop flow was exercised at 1192×763 and a mobile layout pass at 390×844; `document.documentElement.scrollWidth` matched the 390 px viewport. A newly selected 3-second synthetic no-person MP4 loaded locally, showed its preview, ran MediaPipe, and returned the explicit tracking error rather than producing a squat score. This verifies upload and negative-input handling only; it is not squat-accuracy evidence. A QA recording and timestamped report are available in the current v0 chat artifacts.
- The Vercel AI Gateway integration is connected, but this workspace development server lacks Gateway/OIDC authentication. The summary API was exercised in prior validation and correctly returned its deterministic fallback. The deployed Vercel OIDC path is configured but was not live-tested here.
- Rep segmentation tests against labelled real footage: not performed. The assignment refers to a “common sample” YouTube squat video but supplies no URL or video file, so that exact sample could not be reproduced.
- Pose estimation and the luminance-based candidate bar locator have not been validated against a labelled/difficult video set. The user is instructed to keep the phone fixed, but camera movement is not automatically detected. Bar tracking is shown only as an unverified candidate overlay; bar path, stance, toe angle, spinal posture, hip drive, eye gaze, and bar placement do not receive automated pass/fail scores.
- Do not use this prototype as a clinical assessment or safety certification. Real accuracy claims require a labelled test set, multiple camera views, repeated manual annotations, and a defined error metric.

## Run and develop

The app uses Next.js 16, React, AI SDK 7, Zod, and MediaPipe Tasks Vision. The developer server is `pnpm dev`; type verification uses `pnpm exec tsc --noEmit`; the production compiler is `pnpm build`. A user can install or fork the code with the shadcn CLI or connect the project to GitHub.
