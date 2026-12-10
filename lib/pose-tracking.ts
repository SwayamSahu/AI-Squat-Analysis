export type PoseCandidateLandmark = {
  x: number
  y: number
  visibility?: number
}

const LOWER_BODY_LANDMARKS = [23, 24, 25, 26, 27, 28]
const SHOULDER_LANDMARKS = [11, 12]
const BODY_LANDMARKS = [...LOWER_BODY_LANDMARKS, ...SHOULDER_LANDMARKS]
const TRACKING_GROUPS = [[23, 24], [25, 26], [11, 12]]
const MIN_LANDMARK_VISIBILITY = 0.15

type PoseMetrics = {
  centerX: number
  centerY: number
  height: number
  quality: number
  size: number
  usable: boolean
}

function metrics(landmarks: PoseCandidateLandmark[]): PoseMetrics {
  const visibility = (index: number) => landmarks[index]?.visibility ?? 0
  const averageVisibility = (indices: number[]) => indices.reduce((sum, index) => sum + visibility(index), 0) / indices.length
  const quality = averageVisibility(LOWER_BODY_LANDMARKS) * 0.9 + averageVisibility(SHOULDER_LANDMARKS) * 0.1
  const geometryPoints = BODY_LANDMARKS
    .map((index) => landmarks[index])
    .filter((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.visibility ?? 0) >= 0.05)
  const points = geometryPoints.filter((point) => (point.visibility ?? 0) >= MIN_LANDMARK_VISIBILITY)
  if (points.length < 2 || geometryPoints.length < 2) return { centerX: 0.5, centerY: 0.5, height: 0, quality: 0, size: 0, usable: false }

  const minX = Math.min(...geometryPoints.map((point) => point.x))
  const maxX = Math.max(...geometryPoints.map((point) => point.x))
  const minY = Math.min(...geometryPoints.map((point) => point.y))
  const maxY = Math.max(...geometryPoints.map((point) => point.y))
  const height = maxY - minY
  const width = maxX - minX
  const trackingPoints = TRACKING_GROUPS
    .map((group) => group.map((index) => landmarks[index]).filter((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.visibility ?? 0) >= MIN_LANDMARK_VISIBILITY))
    .find((group) => group.length > 0) ?? points
  const centerX = trackingPoints.reduce((sum, point) => sum + point.x, 0) / trackingPoints.length
  const centerY = trackingPoints.reduce((sum, point) => sum + point.y, 0) / trackingPoints.length
  return { centerX, centerY, height, quality, size: height + width * 0.2, usable: points.length >= 2 }
}

export function selectTrackedPose<T extends PoseCandidateLandmark[]>(candidates: T[], previous: T | null): T | null {
  const usableCandidates = candidates.filter((candidate) => metrics(candidate).usable)
  if (!usableCandidates.length) return null
  const previousMetrics = previous ? metrics(previous) : null
  return usableCandidates.reduce((best, candidate) => {
    const current = metrics(candidate)
    const displacement = previousMetrics
      ? Math.hypot(current.centerX - previousMetrics.centerX, current.centerY - previousMetrics.centerY) / Math.max(previousMetrics.height, 0.2)
      : 0
    const scaleChange = previousMetrics ? Math.abs(current.size - previousMetrics.size) : 0
    const continuityPenalty = displacement * 1.5 + scaleChange * 1.25
    const score = current.quality * 1.2 + current.size * 3 - continuityPenalty
    return score > best.score ? { pose: candidate, score } : best
  }, { pose: usableCandidates[0], score: Number.NEGATIVE_INFINITY }).pose
}
