'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { PoseFrame, SquatRep } from '@/lib/assessment'

const connections = [
  ['left_shoulder', 'right_shoulder'], ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'], ['left_hip', 'right_hip'],
  ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'], ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
  ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'], ['right_hip', 'right_knee'], ['right_knee', 'right_ankle'],
  ['left_ankle', 'left_heel'], ['left_ankle', 'left_foot'], ['right_ankle', 'right_heel'], ['right_ankle', 'right_foot'],
]

export default function AnnotatedPlayer({ src, frames, reps, selectedRep, onSelectRep }: {
  src: string
  frames: PoseFrame[]
  reps: SquatRep[]
  selectedRep: number
  onSelectRep: (rep: number) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [time, setTime] = useState(0)
  const frame = useMemo(() => frames.reduce((best, current) => Math.abs(current.time - time) < Math.abs(best.time - time) ? current : best, frames[0]), [frames, time])
  const activeRep = reps.find((rep) => time >= rep.start && time <= rep.end)

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !frame) return
    const width = video.clientWidth
    const height = video.clientHeight
    if (!width || !height) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    ctx.lineWidth = 2
    const styles = getComputedStyle(document.documentElement)
    const primary = styles.getPropertyValue('--primary').trim()
    const card = styles.getPropertyValue('--card').trim()
    ctx.strokeStyle = primary
    ctx.fillStyle = primary
    ctx.lineCap = 'round'
    for (const [from, to] of connections) {
      const a = frame.landmarks[from]
      const b = frame.landmarks[to]
      if (!a || !b || a.visibility < 0.42 || b.visibility < 0.42) continue
      ctx.globalAlpha = Math.min(a.visibility, b.visibility)
      ctx.beginPath()
      ctx.moveTo(a.x * width, a.y * height)
      ctx.lineTo(b.x * width, b.y * height)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    const points = ['left_shoulder', 'right_shoulder', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle', 'left_elbow', 'right_elbow', 'left_heel', 'right_heel', 'left_foot', 'right_foot']
    for (const key of points) {
      const p = frame.landmarks[key]
      if (!p || p.visibility < 0.42) continue
      ctx.beginPath()
      ctx.arc(p.x * width, p.y * height, key.includes('hip') ? 5 : 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
    if (frame.bar && frame.bar.confidence > 0.5) {
      ctx.setLineDash([5, 6])
      ctx.strokeStyle = card
      ctx.lineWidth = 2
      ctx.beginPath()
      let started = false
      for (const item of frames) {
        if (!item.bar || item.bar.confidence <= 0.5) { started = false; continue }
        const x = item.bar.x * width
        const y = item.bar.y * height
        if (started) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
        started = true
      }
      ctx.stroke()
      ctx.setLineDash([])
    }
    const leftFootVisibility = Math.min(frame.landmarks.left_ankle?.visibility ?? 0, frame.landmarks.left_foot?.visibility ?? 0)
    const rightFootVisibility = Math.min(frame.landmarks.right_ankle?.visibility ?? 0, frame.landmarks.right_foot?.visibility ?? 0)
    const useLeftFoot = leftFootVisibility >= rightFootVisibility
    const ankle = useLeftFoot ? frame.landmarks.left_ankle : frame.landmarks.right_ankle
    const foot = useLeftFoot ? frame.landmarks.left_foot : frame.landmarks.right_foot
    const midfoot = ankle && foot ? { x: (ankle.x + foot.x) / 2, y: (ankle.y + foot.y) / 2 } : null
    if (midfoot) {
      ctx.strokeStyle = card
      ctx.setLineDash([2, 4])
      ctx.beginPath()
      ctx.moveTo(midfoot.x * width, midfoot.y * height - 14)
      ctx.lineTo(midfoot.x * width, midfoot.y * height + 14)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.fillStyle = card
    ctx.font = `600 11px ${getComputedStyle(document.body).fontFamily}`
    if (activeRep) {
      ctx.fillText(`REP ${activeRep.index} · ${activeRep.index === selectedRep ? 'SELECTED' : 'TRACKED'}`, 14, 25)
      const hipPoint = frame.landmarks.left_hip ?? frame.landmarks.right_hip
      if (hipPoint) ctx.fillText('TRACKED REP RANGE', Math.min(width - 130, hipPoint.x * width + 10), Math.min(height - 12, hipPoint.y * height + 8))
      if (Math.abs(time - activeRep.bottom) <= 0.2 && hipPoint) {
        ctx.strokeStyle = card
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(hipPoint.x * width, hipPoint.y * height, 11, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillText(`BOTTOM · ${activeRep.bottom.toFixed(1)}s`, 14, 44)
      }
    }
    const angleLabels = [
      { label: 'HIP', value: frame.angles?.hip, point: frame.landmarks.left_hip ?? frame.landmarks.right_hip },
      { label: 'KNEE', value: frame.angles?.knee, point: frame.landmarks.left_knee ?? frame.landmarks.right_knee },
      { label: 'TORSO', value: frame.angles?.back, point: frame.landmarks.left_shoulder ?? frame.landmarks.right_shoulder },
    ]
    for (const item of angleLabels) {
      if (item.value == null || !item.point || item.point.visibility < 0.45) continue
      ctx.fillText(`${item.label} ${item.value}°`, Math.min(width - 82, item.point.x * width + 9), Math.max(13, item.point.y * height - 8))
    }
    if (midfoot) ctx.fillText('MIDFOOT EST.', Math.min(width - 92, midfoot.x * width + 6), Math.min(height - 8, midfoot.y * height + 28))
  }, [frame, frames, activeRep, selectedRep])

  return (
    <section className="player-shell" aria-label="Synchronized annotated squat video">
      <div className="player-toolbar">
        <span className="live-mark"><span /> POSE OVERLAY</span>
        <span>{frames.length} tracked frames · {reps.length} reps</span>
      </div>
      <div className="video-stage">
        <video ref={videoRef} src={src} controls playsInline onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setTime(event.currentTarget.currentTime)} aria-label="Uploaded squat video with synchronized annotations" />
        <canvas ref={canvasRef} className="pose-canvas" aria-hidden="true" />
        {frame && !activeRep && <span className="video-hint">Tracked landmarks appear during detected repetitions.</span>}
      </div>
      <div className="timeline-bar" aria-label="Repetition timestamps">
        <span className="timeline-label">REP MARKERS</span>
        {reps.map((rep) => (
          <button key={rep.index} type="button" className={`rep-marker ${selectedRep === rep.index ? 'selected' : ''}`} onClick={() => { onSelectRep(rep.index); if (videoRef.current) { videoRef.current.currentTime = rep.bottom; setTime(rep.bottom) } }} aria-label={`Jump to repetition ${rep.index} bottom at ${rep.bottom.toFixed(1)} seconds`}>
            <span>R{String(rep.index).padStart(2, '0')}</span><small>{rep.bottom.toFixed(1)}s</small>
          </button>
        ))}
      </div>
      <div className="legend"><span><i className="legend-joint" />Tracked body landmarks</span><span><i className="legend-foot" />Estimated midfoot proxy</span><span><i className="legend-bar" />Candidate bar track, if detected</span></div>
    </section>
  )
}
