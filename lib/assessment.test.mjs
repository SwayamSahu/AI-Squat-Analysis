import assert from 'node:assert/strict'
import test from 'node:test'
import { angle, assess, buildReps, measureAngles, parseSkill } from './assessment.ts'
import { AssessmentAgentOutputSchema } from './squat-assessment-contract.ts'
import { selectTrackedPose } from './pose-tracking.ts'

const ruleIds = ['depth', 'bar', 'angles', 'knee', 'stance', 'drive', 'back', 'gaze', 'placement']
const labels = ['Squat depth', 'Bar path & balance', 'Joint angles', 'Knee tracking', 'Stance & toe angle', 'Hip drive', 'Back position', 'Eye gaze', 'Bar placement']

function skillDocument({ minimumVisibility = 0.62, sourceSuffix = '' } = {}) {
  const rules = ruleIds.map((id, index) => ({
    id,
    label: labels[index],
    source_reference: `Reference ${index + 1}${sourceSuffix}`,
    assessment_method: `Compare the ${id} evidence against the supplied reference.`,
    cannot_assess_reason: `Insufficient evidence for ${id}.`,
    recommendation: `Review ${id} evidence.`,
    uncertainty: `The ${id} measure is an estimate.`,
    ...(id === 'depth' ? { meets_explanation: 'The hip proxy is below the knee proxy.' } : {}),
  }))
  const ruleset = {
    depth: { relation: 'hip_proxy_below_knee_proxy', minimum_visibility: minimumVisibility, when_not_below: 'CANNOT_ASSESS' },
    rules,
  }
  return `<!-- runtime-rules:start -->\n\`\`\`json\n${JSON.stringify(ruleset)}\n\`\`\`\n<!-- runtime-rules:end -->`
}

function frame(time, hipY, visibility = 0.9) {
  return {
    time,
    landmarks: {
      left_shoulder: { x: 0.5, y: hipY - 0.24, visibility },
      left_hip: { x: 0.5, y: hipY, visibility },
      left_knee: { x: 0.5, y: hipY + 0.12, visibility },
      left_ankle: { x: 0.5, y: hipY + 0.34, visibility },
      left_foot: { x: 0.5, y: hipY + 0.37, visibility },
    },
  }
}

function twoRepFrames() {
  const cycle = [0.36, 0.36, 0.39, 0.43, 0.49, 0.56, 0.62, 0.66, 0.64, 0.59, 0.53, 0.47, 0.42, 0.38, 0.36, 0.36]
  return [...cycle, ...cycle].map((hipY, index) => frame(index / 10, hipY))
}

function poseCandidate(centerX, height, visibility) {
  const landmarks = Array.from({ length: 33 }, () => ({ x: centerX, y: 0.5, visibility: 0.1 }))
  const points = [
    [11, centerX - 0.05, 0.5 - height * 0.34], [12, centerX + 0.05, 0.5 - height * 0.34],
    [23, centerX - 0.04, 0.5], [24, centerX + 0.04, 0.5],
    [25, centerX - 0.04, 0.5 + height * 0.18], [26, centerX + 0.04, 0.5 + height * 0.18],
    [27, centerX - 0.04, 0.5 + height * 0.34], [28, centerX + 0.04, 0.5 + height * 0.34],
  ]
  for (const [index, x, y] of points) landmarks[index] = { x, y, visibility }
  return landmarks
}

test('pose selection chooses the fuller lifter and keeps tracking them across frames', () => {
  const largeLifter = poseCandidate(0.76, 0.8, 0.82)
  const backgroundPerson = poseCandidate(0.24, 0.36, 0.92)
  assert.equal(selectTrackedPose([backgroundPerson, largeLifter], null), largeLifter)

  const movedLifter = poseCandidate(0.74, 0.68, 0.82)
  const closerBackgroundPerson = poseCandidate(0.25, 0.95, 0.88)
  assert.equal(selectTrackedPose([closerBackgroundPerson, movedLifter], largeLifter), movedLifter)
  assert.equal(selectTrackedPose([], largeLifter), null)
})

test('pose selection preserves a larger lifter when the shoulders are partially occluded', () => {
  const partiallyOccludedLifter = poseCandidate(0.72, 0.8, 0.82)
  partiallyOccludedLifter[11].visibility = 0.05
  partiallyOccludedLifter[12].visibility = 0.05
  const distantPerson = poseCandidate(0.24, 0.36, 0.98)
  assert.equal(selectTrackedPose([distantPerson, partiallyOccludedLifter], null), partiallyOccludedLifter)
})

test('2D angle math returns a right angle and a straight-line angle', () => {
  const point = (x, y) => ({ x, y, visibility: 1 })
  assert.equal(angle(point(0, 0), point(0, 1), point(1, 1)), 90)
  assert.equal(angle(point(0, 0), point(0, 1), point(0, 2)), 180)
})

test('vertical torso is reported as 90 degrees to horizontal', () => {
  const measured = measureAngles(frame(0, 0.5).landmarks)
  assert.equal(measured.back, 90)
  assert.equal(measured.hip, 180)
  assert.equal(measured.knee, 180)
})

test('rep segmentation finds two cycles and preserves timestamped evidence', () => {
  const frames = twoRepFrames()
  const reps = buildReps(frames)
  assert.equal(reps.length, 2)
  assert.equal(reps[0].index, 1)
  assert.ok(reps[0].bottom > reps[0].start)
  assert.ok(reps[0].evidenceFrame > 0)
  assert.equal(reps[0].confidence, 0.9)
  assert.equal(reps[0].backAngle, 90)
})

test('rep detection does not split one squat on hip-tracking jitter and ignores incomplete cycles', () => {
  const jitteredCycle = [
    0.36, 0.36, 0.39, 0.43, 0.49, 0.56, 0.62, 0.66,
    0.50, 0.56, 0.62, 0.66, 0.64, 0.59,
    0.50, 0.56, 0.62, 0.66, 0.64, 0.59,
    0.53, 0.47, 0.42, 0.38, 0.36, 0.36,
  ]
  const incompleteCycle = [0.36, 0.39, 0.43, 0.49, 0.56, 0.62, 0.66]
  const frames = [...jitteredCycle, ...incompleteCycle].map((hipY, index) => frame(index / 10, hipY))

  const reps = buildReps(frames)
  assert.equal(reps.length, 1)
  assert.equal(reps[0].index, 1)
  assert.ok(reps[0].bottom >= 0.7 && reps[0].bottom <= 1.7)
})

test('depth is conservative, source-cited, and dynamically governed by the skill block', () => {
  const frames = twoRepFrames()
  for (const sample of frames) {
    const hip = sample.landmarks.left_hip
    if (hip.y === 0.66) sample.landmarks.left_knee.y = 0.64
  }
  const reps = buildReps(frames)
  const baselineSkill = skillDocument()
  assert.ok(parseSkill(baselineSkill))
  const findings = assess(reps, frames, baselineSkill)
  const depth = findings.find((finding) => finding.rep === 1 && finding.criterion === 'Squat depth')
  assert.equal(depth.result, 'MEETS_STANDARD')
  assert.equal(depth.source_reference, 'Reference 1')
  assert.equal(depth.timestamp_seconds, reps[0].bottom)
  assert.equal(depth.frame, reps[0].evidenceFrame)
  assert.ok(depth.assessment_method)
  assert.equal(depth.cannot_assess_reason, null)

  const stricterSkill = skillDocument({ minimumVisibility: 0.95, sourceSuffix: ' (revised)' })
  const stricterFindings = assess(reps, frames, stricterSkill)
  const stricterDepth = stricterFindings.find((finding) => finding.rep === 1 && finding.criterion === 'Squat depth')
  assert.equal(stricterDepth.result, 'CANNOT_ASSESS')
  assert.equal(stricterDepth.source_reference, 'Reference 1 (revised)')
  assert.ok(stricterDepth.cannot_assess_reason)
})

test('clipped evidence and side-view-only criteria do not receive fabricated verdicts', () => {
  const frames = twoRepFrames()
  const reps = buildReps(frames)
  frames[reps[0].evidenceFrame - 1].frameClipped = true
  const findings = assess(reps, frames, skillDocument())
  const clippedDepth = findings.find((finding) => finding.rep === 1 && finding.criterion === 'Squat depth')
  const toeAngle = findings.find((finding) => finding.rep === 1 && finding.criterion === 'Stance & toe angle')
  assert.equal(clippedDepth.result, 'CANNOT_ASSESS')
  assert.match(clippedDepth.cannot_assess_reason, /outside/i)
  assert.equal(toeAngle.result, 'CANNOT_ASSESS')
  assert.ok(toeAngle.recommendation)
})

test('missing or malformed skill rules fail closed', () => {
  assert.equal(parseSkill('no rules'), null)
  assert.deepEqual(assess([], [], 'no rules'), [])
})

test('agent output schema rejects any model-authored verdict field', () => {
  assert.equal(AssessmentAgentOutputSchema.safeParse({ summary: 'Review the cited frames and their visibility limits.' }).success, true)
  assert.equal(AssessmentAgentOutputSchema.safeParse({ summary: 'Review the cited frames and their visibility limits.', result: 'DOES_NOT_MEET_STANDARD' }).success, false)
})
