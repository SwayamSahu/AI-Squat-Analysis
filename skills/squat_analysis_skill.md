# Squat analysis skill — source-grounded criteria

**Status:** Living, independently editable assessment reference. The source is the supplied *Starting Strength*, Chapter 2 “The Squat” excerpt (combined assignment PDF pages 4–38; reference pages 1–35). Page numbers below are **reference-PDF page numbers**, not combined-PDF page numbers. Criteria cite the chapter section and the source figure/text; do not infer a requirement from a figure when it is not stated in the text.

## Agent contract

1. Assess the low-bar back squat described by the source. A side-view recording is not proof of a low-bar position or a three-dimensional movement.
2. Only use supplied computer-vision observations and their tracking confidence. Never manufacture a landmark, angle, bar location, pain report, weight, muscle recruitment, or certainty.
3. Each criterion result is `MEETS_STANDARD`, `DOES_NOT_MEET_STANDARD`, or `CANNOT_ASSESS`. Use the last result whenever the needed landmark, view, visibility, or evidence is insufficient. Confidence describes visibility/tracking only; it is not probability that a lifter is safe or that the source is correct.
4. A numeric angle is a geometric observation, not a source-mandated target unless a criterion explicitly says otherwise. Do not invent tolerances, medical judgments, universal safety claims, or “ideal” angle ranges.
5. For an assessable observation, return rep, criterion, result, source reference, timestamp/frame, measurement, explanation, useful cue grounded in the source, confidence and uncertainty. Keep the observation separate from interpretation.
6. The client’s image processing estimates pose landmarks. The assessment layer compares those estimates to this skill. A language model may summarize only the supplied result; it cannot change a deterministic verdict, add a criterion, or provide unsupported thresholds.

## Rules

### R1 — Full squat depth
- **Source reference:** Reference p. 1, “The Squat,” Figure 2-1 caption; reference pp. 12–13, “Squat Depth – Safety and Importance,” Figure 2-10.
- **Standard:** At the bottom, the hip-joint landmark (the crease/apex described by the source) must drop below the top of the patella. The source calls a shallower squat partial.
- **Side-view assessable:** Potentially, when hip crease proxy and top-of-patella proxy are both visible at the detected bottom and the camera is near perpendicular to the lifter.
- **Assessment method:** Compare hip and knee/patella vertical image coordinates at the lowest tracked hip position. Pose landmarks are proxies, not direct anatomical palpation; report the observed relation, not false anatomical precision.
- **Confidence / uncertainty:** Require both landmarks visible with stable tracking around bottom; use `CANNOT_ASSESS` if either is occluded, clipped, unreliable, or view is unsuitable. Never infer a knee cap exactly from a generic knee keypoint.
- **Cannot-assess reason:** Hip crease/top-of-patella not identifiable from pose, low visibility, poor side view, or frame boundary.

### R2 — Bar path and balance over midfoot
- **Source reference:** Reference pp. 5–7, “Loaded Human Movement,” Figures 2-3 to 2-7; reference pp. 8–9, “The Squat”; Figure 2-22 caption (reference p. 34).
- **Standard:** The source describes a vertical bar path and the bar directly over the middle of the foot for balance. It gives no pixel tolerance or universal pass/fail deviation.
- **Side-view assessable:** Potentially only if the bar and foot sole/midfoot are visible, camera is fixed, and bar localization is reliable.
- **Assessment method:** Track visible bar-center across frames; report its pixel/image-coordinate path and relative position to estimated foot midpoint. Report drift descriptively. Do not convert a small arbitrary pixel tolerance into a source standard.
- **Confidence / uncertainty:** Bar detection is a visual estimate and may fail on dark bars, plates, rack overlap, occlusion, or camera movement. If bar or sole is not clearly visible, `CANNOT_ASSESS`.
- **Cannot-assess reason:** Bar not automatically localized with sufficient evidence, foot/midfoot occluded, or camera/view unsuitable.

### R3 — Hip, knee and back angles
- **Source reference:** Reference pp. 7–8, Figure 2-5 caption and diagnostic-angle definitions (lines/section “The Squat”).
- **Standard:** The source defines hip angle as torso plane–femur, knee angle as femur–tibia, and back angle as torso plane–floor. It does not define one numeric target angle for all lifters. It describes the back as changing/being managed in context of bar position and balance.
- **Side-view assessable:** Geometric angles can be estimated when shoulder/hip/knee/ankle are visible and the side view is stable.
- **Assessment method:** Calculate joint angles from visible landmarks and label each as an estimated observation. Compare consistency within a repetition only; do not assign pass/fail from an invented “ideal” angle.
- **Confidence / uncertainty:** Require adequate visibility and near-profile view. 2D projection is not a clinical or 3D joint measurement.
- **Cannot-assess reason:** Missing landmarks, occlusion, major camera obliquity, or unstable tracking.

### R4 — Knee direction relative to feet
- **Source reference:** Reference pp. 10–11, “Generating hip drive,” Figure 2-13 caption; reference p. 35, “The Important Things You’re Going to Do Wrong.”
- **Standard:** The source instructs knees out, with thighs parallel to the feet. This is a three-dimensional directional relationship; the excerpt gives no numerical knee-valgus cutoff.
- **Side-view assessable:** Not reliably from a single side view. At most, report visible sagittal motion; do not claim frontal-plane knee tracking.
- **Assessment method:** Return `CANNOT_ASSESS` for knee-to-foot alignment from side-only video. Explain that a front/oblique view is needed.
- **Confidence / uncertainty:** No side-view pass/fail inference.
- **Cannot-assess reason:** Required frontal/3D alignment is not visible in the supplied camera view.

### R5 — Stance width and toe angle
- **Source reference:** Reference p. 10, “Generating hip drive,” Figure 2-12 caption; reference pp. 10–11, Figure 2-13 caption.
- **Standard:** The source describes heels about shoulder-width apart and toes about 30° outward. These observations require a front/top view and usable scale/orientation.
- **Side-view assessable:** No, not from a conventional single side view.
- **Assessment method:** `CANNOT_ASSESS`; do not estimate toe angle or stance width from foreshortened side-view pixels.
- **Confidence / uncertainty:** No pass/fail from this view.
- **Cannot-assess reason:** Foot orientation and bilateral stance width are not observable in side view.

### R6 — Hip drive out of the bottom
- **Source reference:** Reference pp. 10–11, “Generating hip drive,” Figure 2-14; reference p. 35, “The Important Things You’re Going to Do Wrong.”
- **Standard:** The text cues driving the hips/butt upward from the bottom, rather than the chest rising while the back becomes more vertical. It does not quantify a required hip velocity or torso-angle threshold.
- **Side-view assessable:** Partially; relative hip/shoulder vertical motion and torso-angle change can be observed if tracked through the ascent.
- **Assessment method:** Report hip and shoulder trajectories and whether torso inclination visibly changes during ascent. Do not infer muscle activation or assert a numeric pass threshold. A coach-facing cue may reference “drive hips up” only when evidence supports it.
- **Confidence / uncertainty:** Needs a visible bottom and ascent with stable shoulder/hip points.
- **Cannot-assess reason:** Incomplete rep, occlusion, or unstable torso/hip tracks.

### R7 — Back held tight / extended
- **Source reference:** Reference pp. 14–15, “Adding the bar,” Figures 2-19 and 2-20; reference p. 34, Figure 2-22 caption.
- **Standard:** The source describes a tight back in lumbar and thoracic extension. A single 2D side view cannot reliably establish spinal segment alignment or internal tension.
- **Side-view assessable:** Limited visual posture proxy only; not sufficient for confident spinal safety judgment.
- **Assessment method:** Report torso-line movement if landmarks permit; otherwise `CANNOT_ASSESS`. Never diagnose rounding, injury risk, or spinal safety from a single torso segment.
- **Confidence / uncertainty:** Explicitly note that a straight shoulder-to-hip segment does not measure spinal extension.
- **Cannot-assess reason:** Spine is not represented by sufficient landmarks; clothing, camera angle and occlusion further limit it.

### R8 — Eye gaze
- **Source reference:** Reference pp. 11–12, “Generating hip drive,” Figures 2-15 and 2-16.
- **Standard:** The source recommends looking at a floor point about 4–5 feet in front of the lifter. The distance cannot be measured from a typical side-view video without scene scale and camera geometry.
- **Side-view assessable:** Sometimes gaze direction is visually observable, but target distance is not.
- **Assessment method:** Unless face/eye landmarks are visibly reliable, return `CANNOT_ASSESS`; otherwise report direction only and avoid asserting target distance.
- **Confidence / uncertainty:** Face tracking is fragile and small eye direction is not inferable from generic pose landmarks.
- **Cannot-assess reason:** Face/eyes not resolved or scene distance unavailable.

### R9 — Bar placement on back
- **Source reference:** Reference pp. 8–9, low-bar position below scapular spine; reference pp. 14–15, “Adding the bar,” Figures 2-19/2-20.
- **Standard:** Source describes the bar just below the spine of the scapula / on the posterior deltoids in a low-bar squat.
- **Side-view assessable:** Not reliably when the bar/shoulder anatomy is occluded; pose model alone cannot identify the scapular spine or contact.
- **Assessment method:** Only report a visible bar-to-shoulder image relation if clearly localized; otherwise `CANNOT_ASSESS`. Never assume the squat style solely from torso angle.
- **Confidence / uncertainty:** Low-bar contact and scapular anatomy usually require close visual inspection and may be hidden.
- **Cannot-assess reason:** Bar or scapular landmark not identifiable.

## Outside the evidence of a side-view clip

Do not claim exact bar load, pain, fatigue, muscle activation/recruitment, internal forces, injury diagnosis, safety certification, or precise three-dimensional knee/foot alignment. Hip drive cannot reveal which muscles activated. Do not claim any source rule is a medical consensus. These are outside the video evidence and/or this source excerpt.

## Executable runtime rule block

The browser reads this block from `GET /api/assessment/skill` for each analysis. Criterion labels, source citations, assessment methods, uncertainty statements and recommendations are loaded from the rule entries below; the assessment engine validates all nine entries and fails closed if the block is missing or malformed. The depth relation and confidence gate are explicit implementation policy, not source-derived fitness thresholds. Editing a supported value in this block changes the next assessment without editing application code.

<!-- runtime-rules:start -->
```json
{
  "depth": {
    "relation": "hip_proxy_below_knee_proxy",
    "minimum_visibility": 0.62,
    "when_not_below": "CANNOT_ASSESS"
  },
  "rules": [
    {"id":"depth","label":"Squat depth","source_reference":"Reference p. 1, “The Squat,” Figure 2-1; pp. 12–13, “Squat Depth – Safety and Importance.”","assessment_method":"Compare estimated hip and knee vertical coordinates at the lowest tracked frame; the knee landmark is an imperfect patella proxy.","cannot_assess_reason":"The bottom frame does not provide reliable hip/knee proxies, the relevant landmark is clipped, or the hip-crease/top-of-patella relation cannot be established from the proxy.","recommendation":"Review the bottom frame with a coach; compare the hip crease with the top of the patella in the source reference.","uncertainty":"The pose model does not directly identify the hip crease or top of the patella. A positive relation to the knee center is a conservative proxy, not a calibrated anatomy measurement.","meets_explanation":"At the detected bottom, the estimated hip point is below the estimated knee point. This is only a pose-landmark proxy for the source’s hip-crease/top-of-patella test."},
    {"id":"bar","label":"Bar path & balance","source_reference":"Reference pp. 5–7, “Loaded Human Movement,” Figures 2-3–2-7; p. 34, Figure 2-22.","assessment_method":"A candidate image track is shown only when detected; the source comparison needs a verified bar center and visible foot midpoint. No numeric tolerance is specified.","cannot_assess_reason":"The source calls for a vertical bar path over midfoot. The lightweight line detector is not validated for rack, bar and plate separation and cannot support a verdict.","recommendation":"Re-record with the complete bar and feet visible against a static background; visually review the path.","uncertainty":"Candidate image detection may track background edges or rack parts; no pass/fail is inferred."},
    {"id":"angles","label":"Joint angles","source_reference":"Reference pp. 7–8, Figure 2-5 and diagnostic-angle definitions.","assessment_method":"Calculate 2D hip, knee and torso angles at bottom from pose keypoints; do not apply a universal target.","cannot_assess_reason":"Angles are geometric observations only. The source defines these angles but does not prescribe a numeric target for every lifter.","recommendation":"Use the measurements to compare positions across this set; ask a qualified coach to interpret them in context.","uncertainty":"Two-dimensional side-view geometry is not a 3D or clinical measurement; no universal pass threshold is encoded."},
    {"id":"knee","label":"Knee tracking","source_reference":"Reference pp. 10–11, “Generating hip drive,” Figure 2-13; p. 35, “The Important Things You’re Going to Do Wrong.”","assessment_method":"Requires a frontal or oblique view; a profile view cannot establish knee-to-foot alignment.","cannot_assess_reason":"Knee-to-foot tracking is a three-dimensional relationship and cannot be judged reliably from this side view.","recommendation":"A front or oblique view is needed to inspect the knees relative to the feet.","uncertainty":"No frontal-plane alignment conclusion is inferred."},
    {"id":"stance","label":"Stance & toe angle","source_reference":"Reference p. 10, “Generating hip drive,” Figure 2-12.","assessment_method":"Requires a front/top view and scale; a profile video cannot measure bilateral stance width or foot rotation.","cannot_assess_reason":"Stance width and toe angle are foreshortened or hidden in a side view.","recommendation":"Use a front/top view to assess stance and foot orientation.","uncertainty":"No toe-angle or stance-width estimate is produced."},
    {"id":"drive","label":"Hip drive","source_reference":"Reference pp. 10–11, “Generating hip drive,” Figure 2-14; p. 35, “The Important Things You’re Going to Do Wrong.”","assessment_method":"Report hip/shoulder trajectory around ascent; do not infer muscle recruitment or impose an angle threshold.","cannot_assess_reason":"The source describes hip drive, but hip displacement is not evidence of specific muscle recruitment and has no source-defined numeric cutoff.","recommendation":"Review the bottom-to-ascent frames for the source cue: hips drive upward from the bottom.","uncertainty":"The rep segment is detected from sampled 2D landmarks; it is not a direct measurement of force or muscle activity."},
    {"id":"back","label":"Back position","source_reference":"Reference pp. 14–15, “Adding the bar,” Figures 2-19–2-20; p. 34, Figure 2-22.","assessment_method":"A shoulder-to-hip line estimates torso inclination only; spinal extension and tension cannot be read from pose landmarks.","cannot_assess_reason":"A shoulder-to-hip line is only a torso proxy; it does not show spinal segment alignment or whether the back is held tight.","recommendation":"Review the original video with a coach; do not treat this estimate as a spinal-safety assessment.","uncertainty":"Spinal extension/tension cannot be established by the pose skeleton."},
    {"id":"gaze","label":"Eye gaze","source_reference":"Reference pp. 11–12, “Generating hip drive,” Figures 2-15–2-16.","assessment_method":"Requires reliable face/eye tracking and a scene scale; neither is provided by the pose skeleton.","cannot_assess_reason":"The source specifies a floor focus point, but the pose model does not provide reliable eye-target distance.","recommendation":"For the source cue, visually check whether gaze is directed down to a nearby floor point.","uncertainty":"Target distance and eye direction are not reliably observable."},
    {"id":"placement","label":"Bar placement","source_reference":"Reference pp. 8–9, low-bar position; pp. 14–15, “Adding the bar,” Figures 2-19–2-20.","assessment_method":"Would require identifying the bar contact point and scapular spine; pose landmarks do not establish either.","cannot_assess_reason":"The bar’s contact point and scapular spine cannot be inferred from these pose landmarks.","recommendation":"Review a close, unobstructed view of bar placement with a coach.","uncertainty":"No low-bar/high-bar classification is inferred."}
  ]
}
```
<!-- runtime-rules:end -->

## Assessment output contract

```json
{
  "rep": 1,
  "criterion": "Squat depth",
  "result": "MEETS_STANDARD | DOES_NOT_MEET_STANDARD | CANNOT_ASSESS",
  "source_reference": "Reference p. 1, The Squat, Figure 2-1",
  "assessment_method": "Compare estimated hip and knee vertical coordinates at the lowest tracked frame",
  "timestamp_seconds": 1.2,
  "frame": 36,
  "observed_measurement": "Hip proxy is 0.04 frame-heights below knee proxy; estimated",
  "explanation": "...",
  "recommendation": "...",
  "confidence": 0.0,
  "uncertainty": "...",
  "cannot_assess_reason": null
}
```

This schema is illustrative; include only measurements actually computed. A numerical confidence is landmark/model visibility, never a confidence in medical safety. The machine-readable rule block in this file is parsed for every assessment. Its criterion metadata and supported depth-proxy rule take effect on the next request; adding a new measurement capability requires an explicit code change and validation.
