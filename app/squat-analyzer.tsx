'use client'

import { useEffect, useRef, useState } from 'react'
import type { AnalysisReport, Landmark, PoseFrame } from '@/lib/assessment'
import { assess, buildReps, measureAngles } from '@/lib/assessment'
import { selectTrackedPose, type PoseCandidateLandmark } from '@/lib/pose-tracking'
import UploadPanel from './upload-panel'
import AnnotatedPlayer from './annotated-player'
import AnalysisReportView from './analysis-report'

const SAMPLE_STEP = 0.1
const MAX_DURATION = 60
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'

const LANDMARK_MAP: Record<string, number[]> = {
  left_shoulder: [11], right_shoulder: [12], left_elbow: [13], right_elbow: [14], left_wrist: [15], right_wrist: [16],
  left_hip: [23], right_hip: [24], left_knee: [25], right_knee: [26], left_ankle: [27], right_ankle: [28],
  left_heel: [29], right_heel: [30], left_foot: [31], right_foot: [32],
}

function closestFrame(frames: PoseFrame[], time: number) {
  return frames.reduce((best, current) => Math.abs(current.time - time) < Math.abs(best.time - time) ? current : best, frames[0])
}

function seek(video: HTMLVideoElement, time: number) {
  return new Promise<void>((resolve, reject) => {
    const onSeeked = () => { cleanup(); resolve() }
    const onError = () => { cleanup(); reject(new Error('The video could not be decoded. Try another MP4 or WebM file.')) }
    const cleanup = () => { video.removeEventListener('seeked', onSeeked); video.removeEventListener('error', onError) }
    video.addEventListener('seeked', onSeeked, { once: true })
    video.addEventListener('error', onError, { once: true })
    if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) { cleanup(); resolve(); return }
    video.currentTime = time
  })
}

function scanBar(frameCanvas: HTMLCanvasElement): PoseFrame['bar'] {
  const ctx = frameCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const w = frameCanvas.width
  const h = frameCanvas.height
  const data = ctx.getImageData(0, 0, w, h).data
  const x0 = Math.floor(w * 0.14)
  const x1 = Math.floor(w * 0.88)
  const y0 = Math.floor(h * 0.12)
  const y1 = Math.floor(h * 0.58)
  let best = { run: 0, x: 0, y: 0 }
  for (let y = y0; y < y1; y += 2) {
    let runStart = -1
    for (let x = x0; x < x1; x += 2) {
      const offset = (y * w + x) * 4
      const r = data[offset], g = data[offset + 1], b = data[offset + 2]
      const gray = (r + g + b) / 3
      const lowChroma = Math.max(r, g, b) - Math.min(r, g, b) < 55
      const barPixel = gray > 78 && gray < 220 && lowChroma
      if (barPixel && runStart < 0) runStart = x
      if ((!barPixel || x + 2 >= x1) && runStart >= 0) {
        const run = x - runStart
        if (run > best.run) best = { run, x: runStart + run / 2, y }
        runStart = -1
      }
    }
  }
  const confidence = Math.min(0.72, best.run / (w * 0.62))
  return confidence > 0.32 ? { x: best.x / w, y: best.y / h, confidence } : null
}

export default function SquatAnalyzer() {
  const [file, setFile] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState('')
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('Loading video')
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState<AnalysisReport | null>(null)
  const [summary, setSummary] = useState('')
  const [agent, setAgent] = useState('')
  const [selectedRep, setSelectedRep] = useState(1)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (!file) { setVideoUrl(''); return }
    const url = URL.createObjectURL(file)
    setVideoUrl(url)
    setReport(null)
    setError('')
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function analyze() {
    if (!file || !videoRef.current) return
    setProcessing(true)
    setProgress(0)
    setError('')
    setReport(null)
    setStatus('Checking video duration')
    let landmarker: { detectForVideo: (source: HTMLCanvasElement, timestamp: number) => { landmarks: PoseCandidateLandmark[][] }; close: () => void } | null = null
    try {
      const video = videoRef.current
      if (video.readyState < 1) await new Promise<void>((resolve, reject) => { video.addEventListener('loadedmetadata', () => resolve(), { once: true }); video.addEventListener('error', () => reject(new Error('Video metadata could not be read.')), { once: true }) })
      if (video.readyState < 2) await new Promise<void>((resolve, reject) => { video.addEventListener('loadeddata', () => resolve(), { once: true }); video.addEventListener('error', () => reject(new Error('The first video frame could not be decoded.')), { once: true }) })
      if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error('This video has no readable duration. Try another file.')
      if (video.duration > MAX_DURATION) throw new Error('This video is longer than the 60-second limit. Trim it and try again.')
      if (video.videoWidth < 240 || video.videoHeight < 180) throw new Error('This video resolution is too small to track pose landmarks. Try a larger recording.')
      setStatus('Loading the pose model')
      const vision = await import('@mediapipe/tasks-vision')
      const visionFiles = await vision.FilesetResolver.forVisionTasks(WASM_URL)
      landmarker = await vision.PoseLandmarker.createFromOptions(visionFiles, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'VIDEO', numPoses: 2,
        minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45, minTrackingConfidence: 0.45,
      })
      const sampleCanvas = document.createElement('canvas')
      const ratio = Math.min(1, 640 / video.videoWidth, 640 / video.videoHeight)
      sampleCanvas.width = Math.round(video.videoWidth * ratio)
      sampleCanvas.height = Math.round(video.videoHeight * ratio)
      const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error('The browser could not prepare the video frames.')
      const total = Math.max(1, Math.ceil(video.duration / SAMPLE_STEP))
      const samples: PoseFrame[] = []
      let trackedPose: PoseCandidateLandmark[] | null = null
      setStatus('Tracking body landmarks')
      for (let i = 0; i < total; i++) {
        const seconds = Math.min(i * SAMPLE_STEP, Math.max(0, video.duration - 0.001))
        await seek(video, seconds)
        ctx.drawImage(video, 0, 0, sampleCanvas.width, sampleCanvas.height)
        const result = landmarker.detectForVideo(sampleCanvas, Math.round(seconds * 1000))
        const raw: PoseCandidateLandmark[] | null = selectTrackedPose<PoseCandidateLandmark[]>(result.landmarks, trackedPose)
        if (raw) trackedPose = raw
        if (raw) {
          const landmarks: Record<string, Landmark> = {}
          for (const [name, indices] of Object.entries(LANDMARK_MAP)) {
            const p = raw[indices[0]]
            if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) landmarks[name] = { x: p.x, y: p.y, visibility: p.visibility ?? 0 }
          }
          const sideScore = (side: 'left' | 'right') => ['shoulder', 'hip', 'knee', 'ankle'].reduce((sum, part) => sum + (landmarks[`${side}_${part}`]?.visibility ?? 0), 0)
          const visibleSide = sideScore('left') >= sideScore('right') ? 'left' : 'right'
          const frameClipped = ['shoulder', 'hip', 'knee', 'ankle', 'heel', 'foot'].some((part) => {
            const point = landmarks[`${visibleSide}_${part}`]
            return point && (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1)
          })
          samples.push({ time: seconds, landmarks, bar: scanBar(sampleCanvas), frameClipped, angles: measureAngles(landmarks) })
        }
        if (i % 3 === 0 || i === total - 1) {
          setProgress(Math.round(((i + 1) / total) * 88))
          setStatus(`Tracking frames · ${i + 1} of ${total}`)
        }
      }
      if (samples.length < 8) throw new Error('A person could not be tracked consistently. Check lighting, framing and occlusion, then try again.')
      const reps = buildReps(samples)
      if (!reps.length) throw new Error('No complete squat repetitions were detected. Keep the full body in a stable side view and include the standing start and finish.')
      setStatus('Loading the current assessment skill')
      const skillResponse = await fetch('/api/assessment/skill', { cache: 'no-store' })
      if (!skillResponse.ok) throw new Error('The assessment skill could not be loaded. Try again once the connection is restored.')
      const skill = await skillResponse.text()
      const findings = assess(reps, samples, skill)
      if (!findings.length) throw new Error('The current assessment skill rules are invalid or incomplete. Review the skill document before retrying.')
      const nextReport: AnalysisReport = { reps, frames: samples, findings, summary: '', fileName: file.name, duration: video.duration }
      setProgress(92)
      setStatus('Summarizing evidence against the skill')
      let output: { summary?: string; agent?: string } = {}
      try {
        const response = await fetch('/api/assessment', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reps: reps.map(({ index, bottom, depth, kneeAngle, hipAngle, backAngle, hipDrive, confidence }) => ({ index, bottom, depth, kneeAngle, hipAngle, backAngle, hipDrive, confidence })), findings: findings.map(({ rep, criterion, result, source, timestamp_seconds }) => ({ rep, criterion, result, source, timestamp: timestamp_seconds })) }) })
        output = await response.json().catch(() => ({}))
      } catch {
        output = {}
      }
      setSummary(typeof output.summary === 'string' ? output.summary : 'Review each criterion and its cited evidence frame. The video is a coaching aid, not a safety certification.')
      setAgent(typeof output.agent === 'string' ? output.agent : 'Document-derived assessment')
      setReport(nextReport)
      setSelectedRep(1)
      setProgress(100)
      setStatus('Analysis complete')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Analysis could not be completed. Try a different video.')
    } finally {
      landmarker?.close()
      setProcessing(false)
    }
  }

  const finalReport = report ? { ...report, summary } : null
  const activeRep = report?.reps.find((rep) => rep.index === selectedRep) ?? report?.reps[0]

  function jumpToRep(rep: { bottom: number; index: number }) {
    setSelectedRep(rep.index)
    const video = document.querySelector('.video-stage video') as HTMLVideoElement | null
    if (video) video.currentTime = rep.bottom
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Formcheck home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>FORMCHECK<span className="brand-dot">.</span></span></a>
        <nav className="top-nav" aria-label="Main navigation"><a href="#workflow">How it works</a><a href="#standards">Assessment standards</a></nav>
        <span className="version-tag">BROWSER-BASED REVIEW</span>
      </header>
      <section className="hero" id="top">
        <div className="hero-copy"><span className="eyebrow"><i /> MOVEMENT, MEASURED</span><h1>See your squat<br /><em className="font-serif">in a new light.</em></h1><p>Upload a side-view set. Get rep-by-rep movement evidence, annotated playback, and feedback checked against the supplied strength-training reference.</p><a href="#analyzer" className="button button-primary hero-button">Analyze a set <span aria-hidden="true">↓</span></a><span className="hero-meta font-mono">LOCAL POSE ESTIMATION <b>·</b> SOURCE-CITED FEEDBACK</span></div>
        <div className="hero-graphic" aria-label="Illustration of a squat pose skeleton"><div className="graphic-grid" /><div className="graphic-label label-top">PROFILE / 02</div><div className="graphic-label label-bottom">MOVEMENT TRACE <span>— LIVE</span></div><svg className="figure-line" viewBox="0 0 390 410" role="img" aria-label="Stylized line drawing of a person in a barbell squat"><g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M73 109h246" strokeWidth="3"/><path d="M130 196l43 15 50 45 42 91" strokeWidth="5"/><path d="M183 211l52 4 41 31 24 82" strokeWidth="5"/><path d="M174 211l14-44 29-17 17 30 1 30" strokeWidth="5"/><path d="M235 215l-42 20-44-1-40 70" strokeWidth="5"/><path d="M279 241l-45 7-26 39-48 17" strokeWidth="5"/><path d="M265 346l45 4 25-9" strokeWidth="5"/><path d="M154 345l35 5 27-9" strokeWidth="5"/><path d="M76 104v16m238-16v16" strokeWidth="3"/><circle cx="219" cy="134" r="17" strokeWidth="4"/></g><g fill="var(--primary)"><circle cx="173" cy="211" r="5"/><circle cx="235" cy="215" r="5"/><circle cx="230" cy="260" r="5"/><circle cx="276" cy="246" r="5"/><circle cx="275" cy="336" r="5"/><circle cx="156" cy="300" r="5"/></g><path d="M313 117v190m-8-9 8 9 8-9" fill="none" stroke="var(--primary)" strokeWidth="2" strokeDasharray="5 6"/></svg><span className="hero-graphic-caption">A side view shows some things.<br />A good coach knows what it cannot.</span></div>
      </section>
      <section id="analyzer" className="workspace-grid">
        <UploadPanel onVideo={setFile} onAnalyze={analyze} fileName={file?.name ?? ''} isProcessing={processing} progress={progress} status={status} error={error} />
        <div className="video-column">
          {videoUrl && !report && <div className="preview-card"><div className="preview-header"><span className="eyebrow">VIDEO PREVIEW</span><span>YOUR FILE · LOCAL</span></div><video src={videoUrl} className="preview-video" controls playsInline preload="metadata" aria-label="Preview of the selected squat video" /><p>Review framing before analysis. Keep your full body, bar and feet visible.</p></div>}
          {videoUrl && report && <div className="annotated-wrap" id="annotated-video"><AnnotatedPlayer key={report.fileName} src={videoUrl} frames={report.frames} reps={report.reps} selectedRep={selectedRep} onSelectRep={setSelectedRep} /></div>}
          {!videoUrl && <div className="empty-video"><div className="empty-crosshair"><i /><i /><i /><i /><span /></div><span className="eyebrow">YOUR EVIDENCE, NOT A DEMO</span><p>Choose a new video to begin.<br />No precomputed result is shown.</p><span className="empty-file-types">MP4 / MOV / WEBM</span></div>}
          {activeRep && report && <div className="active-frame-card"><span className="eyebrow">BOTTOM POSITION · REP {String(activeRep.index).padStart(2, '0')}</span><strong>{activeRep.bottom.toFixed(1)}<small> sec</small></strong><span className="frame-confidence">LANDMARK VISIBILITY {Math.round(activeRep.confidence * 100)}%</span></div>}
        </div>
      </section>
      {finalReport && <AnalysisReportView report={finalReport} onJump={jumpToRep} selectedRep={selectedRep} onReset={() => { setFile(null); setReport(null); setSummary(''); setAgent(''); setError(''); setProgress(0); setSelectedRep(1) }} agent={agent} />}
      {!report && <section id="workflow" className="workflow-section"><div className="section-heading"><div><span className="eyebrow">FROM CLIP TO CUE</span><h2>A little more than a score.</h2></div><p>Track what can be seen. Cite what the reference actually says. Leave the rest open.</p></div><div className="workflow-steps"><article><span>01</span><h3>Upload locally</h3><p>Select a fresh side-view clip. Your video stays in the browser and is not sent to a server.</p></article><article><span>02</span><h3>Track the movement</h3><p>MediaPipe estimates pose landmarks at 10 frames per second. Reps and joint geometry are computed from the sampled track.</p></article><article><span>03</span><h3>Review with context</h3><p>Each result cites a page and timestamp. Unknowns stay unknown when the camera cannot show the evidence.</p></article></div></section>}
      <section className="standards-section" id="standards"><div><span className="eyebrow">THE RULEBOOK</span><h2>Source first.<br /><em>Always.</em></h2><p>The separate assessment skill turns the supplied reference into inspectable criteria, with a source citation and “cannot assess” reason for each. It deliberately does not let a language model invent technical cutoffs.</p><a className="skill-link" href="/api/assessment/skill" target="_blank" rel="noreferrer">Read the assessment skill <span aria-hidden="true">↗</span></a></div><div className="standard-notes"><article><span>VISIBLE IN PROFILE</span><p>Depth proxy · movement phases · estimated 2D joint geometry</p></article><article><span>NEEDS ANOTHER VIEW</span><p>Stance width · toe angle · knee-to-foot alignment</p></article><article><span>NOT INFERABLE FROM VIDEO</span><p>Pain · load · internal forces · muscle activation · injury risk</p></article></div></section>
      <footer className="footer"><a className="brand" href="#top"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>FORMCHECK<span className="brand-dot">.</span></span></a><span>Built for thoughtful review, not automatic judgment.</span><span>LOCAL-FIRST · 2026</span></footer>
      <video className="analysis-video" ref={videoRef} src={videoUrl || undefined} preload="metadata" muted aria-hidden="true" />
    </main>
  )
}
