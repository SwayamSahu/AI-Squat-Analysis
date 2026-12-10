export type Landmark = { x: number; y: number; visibility: number }
export type PoseFrame = {
  time: number
  landmarks: Record<string, Landmark>
  bar?: { x: number; y: number; confidence: number } | null
  angles?: { hip: number | null; knee: number | null; back: number | null }
  frameClipped?: boolean
}
export type SquatRep = {
  index: number
  start: number
  bottom: number
  end: number
  depth: number | null
  kneeAngle: number | null
  hipAngle: number | null
  backAngle: number | null
  hipDrive: number | null
  confidence: number
  evidenceFrame: number
}
export type Finding = {
  rep: number | null
  criterion: string
  result: 'MEETS_STANDARD' | 'DOES_NOT_MEET_STANDARD' | 'CANNOT_ASSESS'
  source: string
  source_reference: string
  assessment_method: string
  timestamp: number | null
  timestamp_seconds: number | null
  frame: number | null
  measurement: string
  observed_measurement: string
  explanation: string
  recommendation: string
  confidence: number
  uncertainty: string
  cannot_assess_reason: string | null
}
export type AnalysisReport = { reps: SquatRep[]; frames: PoseFrame[]; findings: Finding[]; summary: string; fileName: string; duration: number }

export const SKILL_RULE_IDS = ['depth', 'bar', 'angles', 'knee', 'stance', 'drive', 'back', 'gaze', 'placement'] as const
export type SkillRuleId = (typeof SKILL_RULE_IDS)[number]
export type SkillRule = {
  id: SkillRuleId
  label: string
  source_reference: string
  assessment_method: string
  cannot_assess_reason: string
  recommendation: string
  uncertainty: string
  meets_explanation?: string
}
export type ParsedSkill = {
  rules: SkillRule[]
  depth: {
    relation: 'hip_proxy_below_knee_proxy'
    minimum_visibility: number
    when_not_below: 'CANNOT_ASSESS' | 'DOES_NOT_MEET_STANDARD'
  }
}

function isNonEmptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 1200
}

export function parseSkill(skill: string): ParsedSkill | null {
  try {
    const raw = skill.match(/<!-- runtime-rules:start -->([\s\S]*?)<!-- runtime-rules:end -->/)?.[1]
    const json = raw?.trim().match(/^```json\s*([\s\S]*?)```$/)?.[1]
    if (!json) return null
    const parsed = JSON.parse(json)
    const depth = parsed?.depth
    if (depth?.relation !== 'hip_proxy_below_knee_proxy' || !Number.isFinite(depth.minimum_visibility) || depth.minimum_visibility < 0 || depth.minimum_visibility > 1) return null
    if (depth.when_not_below !== 'CANNOT_ASSESS' && depth.when_not_below !== 'DOES_NOT_MEET_STANDARD') return null
    if (!Array.isArray(parsed.rules)) return null
    const byId = new Map(parsed.rules.map((rule: Record<string, unknown>) => [rule.id, rule]))
    const rules = SKILL_RULE_IDS.map((id) => byId.get(id)).filter((rule): rule is Record<string, unknown> => Boolean(rule)).map((rule) => ({
      id: rule.id as SkillRuleId,
      label: rule.label as string,
      source_reference: rule.source_reference as string,
      assessment_method: rule.assessment_method as string,
      cannot_assess_reason: rule.cannot_assess_reason as string,
      recommendation: rule.recommendation as string,
      uncertainty: rule.uncertainty as string,
      meets_explanation: rule.meets_explanation as string | undefined,
    }))
    if (rules.length !== SKILL_RULE_IDS.length || rules.some((rule) => !isNonEmptyText(rule.label) || !isNonEmptyText(rule.source_reference) || !isNonEmptyText(rule.assessment_method) || !isNonEmptyText(rule.cannot_assess_reason) || !isNonEmptyText(rule.recommendation) || !isNonEmptyText(rule.uncertainty))) return null
    return { rules, depth }
  } catch {
    return null
  }
}

export function angle(a: Landmark, b: Landmark, c: Landmark) {
  const ab = { x: a.x - b.x, y: a.y - b.y }
  const cb = { x: c.x - b.x, y: c.y - b.y }
  const dot = ab.x * cb.x + ab.y * cb.y
  const mag = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y)
  return mag ? Math.round((Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI) : null
}

function sideFor(points: Record<string, Landmark>) {
  const score = (side: 'left' | 'right') => ['shoulder', 'hip', 'knee', 'ankle'].reduce((sum, part) => sum + (points[`${side}_${part}`]?.visibility ?? 0), 0)
  return score('left') >= score('right') ? 'left' : 'right'
}

export function measureAngles(points: Record<string, Landmark>) {
  const side = sideFor(points)
  const hip = points[`${side}_hip`]
  const knee = points[`${side}_knee`]
  const ankle = points[`${side}_ankle`]
  const shoulder = points[`${side}_shoulder`]
  const reliable = (point?: Landmark) => point && point.visibility >= 0.45
  return {
    hip: reliable(hip) && reliable(knee) && reliable(shoulder) ? angle(shoulder!, hip!, knee!) : null,
    knee: reliable(hip) && reliable(knee) && reliable(ankle) ? angle(hip!, knee!, ankle!) : null,
    back: reliable(hip) && reliable(shoulder) ? Math.round(Math.abs((Math.atan2(shoulder!.y - hip!.y, shoulder!.x - hip!.x) * 180) / Math.PI)) : null,
  }
}

export function buildReps(frames: PoseFrame[]): SquatRep[] {
  const valid = frames.filter((frame) => {
    const side = sideFor(frame.landmarks)
    return ['hip', 'knee'].every((part) => (frame.landmarks[`${side}_${part}`]?.visibility ?? 0) > 0.45)
  })
  if (valid.length < 8) return []
  const getHip = (frame: PoseFrame) => frame.landmarks[`${sideFor(frame.landmarks)}_hip`]
  const hips = valid.map(getHip)
  const minY = Math.min(...hips.map((point) => point!.y))
  const maxY = Math.max(...hips.map((point) => point!.y))
  const range = maxY - minY
  if (range < 0.055) return []

  const descentThreshold = minY + range * 0.3
  const depthThreshold = minY + range * 0.58
  const standingThreshold = minY + range * 0.32
  const groups: PoseFrame[][] = []
  let candidate: PoseFrame[] = []
  let reachedDepth = false
  const resetCandidate = () => {
    candidate = []
    reachedDepth = false
  }

  for (let i = 0; i < valid.length; i++) {
    const frame = valid[i]
    const hipY = getHip(frame)!.y
    if (candidate.length && frame.time - valid[i - 1].time > 0.31) resetCandidate()

    if (!candidate.length) {
      if (hipY >= descentThreshold) candidate.push(frame)
      continue
    }

    candidate.push(frame)
    if (hipY >= depthThreshold) reachedDepth = true
    if (reachedDepth && hipY <= standingThreshold) {
      if (candidate.length >= 5) groups.push(candidate)
      resetCandidate()
    } else if (!reachedDepth && hipY <= standingThreshold) {
      resetCandidate()
    }
  }

  return groups.map((group, index) => {
    const bottomIndex = group.reduce((lowest, frame, i) => {
      const point = getHip(frame)!
      const lowPoint = getHip(group[lowest])!
      return point.y > lowPoint.y ? i : lowest
    }, 0)
    const bottomFrame = group[bottomIndex]
    const side = sideFor(bottomFrame.landmarks)
    const p = bottomFrame.landmarks
    const hip = p[`${side}_hip`]
    const knee = p[`${side}_knee`]
    const ankle = p[`${side}_ankle`]
    const shoulder = p[`${side}_shoulder`]
    const measurements = measureAngles(p)
    const hipAngle = measurements.hip
    const kneeAngle = measurements.knee
    const backAngle = measurements.back
    const confidence = group.reduce((sum, frame) => {
      const activeSide = sideFor(frame.landmarks)
      return sum + ['shoulder', 'hip', 'knee', 'ankle'].reduce((partSum, part) => partSum + (frame.landmarks[`${activeSide}_${part}`]?.visibility ?? 0), 0) / 4
    }, 0) / group.length
    const baselineFrame = valid.find((frame) => frame.time < group[0].time)
    const baselineHip = baselineFrame?.landmarks[`${sideFor(baselineFrame.landmarks)}_hip`]
    const depth = baselineHip && hip ? Number((hip.y - baselineHip.y).toFixed(3)) : null
    const last = group[group.length - 1]
    const lastHip = getHip(last)
    const hipDrive = hip && lastHip ? Number((hip.y - lastHip.y).toFixed(3)) : null
    return {
      index: index + 1,
      start: group[0].time,
      bottom: bottomFrame.time,
      end: last.time,
      depth,
      kneeAngle,
      hipAngle,
      backAngle,
      hipDrive,
      confidence: Number(confidence.toFixed(2)),
      evidenceFrame: frames.indexOf(bottomFrame) + 1,
    }
  })
}

function finding(rep: SquatRep, rule: SkillRule, result: Finding['result'], measurement: string, explanation: string, uncertainty = rule.uncertainty, cannotAssessReason = rule.cannot_assess_reason): Finding {
  return {
    rep: rep.index,
    criterion: rule.label,
    result,
    source: rule.source_reference,
    source_reference: rule.source_reference,
    assessment_method: rule.assessment_method,
    timestamp: rep.bottom,
    timestamp_seconds: rep.bottom,
    frame: rep.evidenceFrame,
    measurement,
    observed_measurement: measurement,
    explanation,
    recommendation: rule.recommendation,
    confidence: rep.confidence,
    uncertainty,
    cannot_assess_reason: result === 'CANNOT_ASSESS' ? cannotAssessReason : null,
  }
}

export function assess(reps: SquatRep[], frames: PoseFrame[], skill: string): Finding[] {
  const parsed = parseSkill(skill)
  if (!parsed) return []
  const rule = (id: SkillRuleId) => parsed.rules.find((item) => item.id === id)!
  const results: Finding[] = []
  for (const rep of reps) {
    const frame = frames[rep.evidenceFrame - 1]
    const p = frame?.landmarks ?? {}
    const side = sideFor(p)
    const hip = p[`${side}_hip`]
    const knee = p[`${side}_knee`]
    const visible = Boolean(!frame?.frameClipped && hip && knee && hip.visibility >= parsed.depth.minimum_visibility && knee.visibility >= parsed.depth.minimum_visibility)
    const hipToKnee = visible ? Number((knee!.y - hip!.y).toFixed(3)) : null
    const belowProxy = hipToKnee != null && hipToKnee < 0
    const depthResult: Finding['result'] = !visible ? 'CANNOT_ASSESS' : belowProxy ? 'MEETS_STANDARD' : parsed.depth.when_not_below
    const depthRule = rule('depth')
    const depthExplanation = !visible
      ? frame?.frameClipped ? 'A relevant body landmark lies outside the video frame at the detected bottom.' : depthRule.cannot_assess_reason
      : belowProxy ? depthRule.meets_explanation ?? 'The measured hip proxy is below the measured knee proxy.' : depthRule.cannot_assess_reason
    const depthFinding = finding(rep, depthRule, depthResult,
      hipToKnee == null ? 'Hip/knee landmark relation unavailable' : `Hip proxy is ${Math.abs(hipToKnee).toFixed(3)} frame-heights ${belowProxy ? 'below' : 'above'} knee proxy (estimated)`,
      depthExplanation,
      frame?.frameClipped ? 'Move the whole body into view and keep the camera fixed before recording again.' : depthRule.uncertainty,
      frame?.frameClipped ? 'A relevant body landmark lies outside the video frame at the detected bottom.' : depthRule.cannot_assess_reason)
    results.push(depthFinding)

    const bar = rule('bar')
    results.push(finding(rep, bar, 'CANNOT_ASSESS', 'Candidate bar line is overlaid when detected; no verified bar-center/midfoot comparison', bar.cannot_assess_reason))
    const angles = rule('angles')
    results.push(finding(rep, angles, 'CANNOT_ASSESS', `Estimated bottom angles: hip ${rep.hipAngle ?? '—'}°, knee ${rep.kneeAngle ?? '—'}°, torso-to-horizontal ${rep.backAngle ?? '—'}°`, angles.cannot_assess_reason))
    const kneeRule = rule('knee')
    results.push(finding(rep, kneeRule, 'CANNOT_ASSESS', 'Not measurable from side-view footage', kneeRule.cannot_assess_reason))
    const stance = rule('stance')
    results.push(finding(rep, stance, 'CANNOT_ASSESS', 'Not measurable from side-view footage', stance.cannot_assess_reason))
    const drive = rule('drive')
    results.push(finding(rep, drive, 'CANNOT_ASSESS', rep.hipDrive == null ? 'Hip tracking incomplete' : `Hip marker moved an estimated ${Math.abs(rep.hipDrive).toFixed(3)} frame-heights across the lower-phase segment`, drive.cannot_assess_reason))
    const back = rule('back')
    results.push(finding(rep, back, 'CANNOT_ASSESS', rep.backAngle == null ? 'Torso landmarks incomplete' : `Estimated torso-to-horizontal angle ${rep.backAngle}°`, back.cannot_assess_reason))
    const gaze = rule('gaze')
    results.push(finding(rep, gaze, 'CANNOT_ASSESS', 'Eye landmarks not available at sufficient resolution', gaze.cannot_assess_reason))
    const placement = rule('placement')
    results.push(finding(rep, placement, 'CANNOT_ASSESS', 'Scapular spine/bar contact not identified', placement.cannot_assess_reason))
  }
  return results
}
