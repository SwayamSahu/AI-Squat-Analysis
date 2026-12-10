'use client'

import { useRef, useState } from 'react'

const MAX_BYTES = 150 * 1024 * 1024
const MAX_SECONDS = 60
const ACCEPTED = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v']

export default function UploadPanel({ onVideo, onAnalyze, fileName, isProcessing, progress, status, error }: {
  onVideo: (file: File) => void
  onAnalyze: () => void
  fileName: string
  isProcessing: boolean
  progress: number
  status: string
  error: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [validation, setValidation] = useState('')

  function acceptFile(file?: File) {
    if (!file) return
    setValidation('')
    const extensionOk = /\.(mp4|mov|webm|m4v)$/i.test(file.name)
    if (!(ACCEPTED.includes(file.type) || extensionOk)) return setValidation('Choose an MP4, MOV, WebM or M4V video.')
    if (file.size > MAX_BYTES) return setValidation('This file is over the 150 MB limit. Choose a shorter or smaller video.')
    if (file.size === 0) return setValidation('This video file is empty. Choose another file.')
    onVideo(file)
  }

  return (
    <section className="upload-card" aria-labelledby="upload-title">
      <div className="section-heading">
        <div><span className="eyebrow">01 / YOUR SET</span><h2 id="upload-title">Bring the evidence.</h2></div>
        <span className="privacy-pill"><span /> LOCAL PROCESSING</span>
      </div>
      <p className="upload-intro">A side view. Your own video. Pose estimation stays in this browser.</p>
      <div className={`drop-zone ${dragging ? 'is-dragging' : ''} ${fileName ? 'has-file' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files[0]) }}>
        <input ref={inputRef} className="sr-only" type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v" onChange={(event) => acceptFile(event.target.files?.[0])} aria-label="Choose a squat video" />
        <div className="drop-icon" aria-hidden="true"><span>↑</span></div>
        <div className="drop-copy"><strong>{fileName || 'Drop your video here'}</strong><span>{fileName ? 'Video loaded — preview and run analysis' : 'or choose a file from your device'}</span></div>
        <button type="button" className="button button-secondary" onClick={() => inputRef.current?.click()} disabled={isProcessing}>{fileName ? 'Replace video' : 'Choose video'}</button>
      </div>
      <div className="file-specs"><span>MP4 · MOV · WebM · M4V</span><span>Up to 60 sec</span><span>150 MB max</span></div>
      {(validation || error) && <p className="error-message" role="alert">{validation || error}</p>}
      {fileName && !isProcessing && <div className="loaded-file"><span className="loaded-dot" /> Video ready to inspect <span className="filename-truncate">{fileName}</span></div>}
      {isProcessing && <div className="processing-block" role="status" aria-live="polite"><div className="processing-copy"><span>{status}</span><span>{progress}%</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><small>Frames sampled locally · larger videos take longer</small></div>}
      <button type="button" className="button button-primary analyze-button" onClick={onAnalyze} disabled={!fileName || isProcessing}>
        {isProcessing ? 'Tracking your movement…' : 'Analyze my squat'}<span aria-hidden="true">↗</span>
      </button>
      <details className="recording-guide"><summary>Get a useful side view</summary><ul><li>Set the phone still, near hip height, perpendicular to your side.</li><li>Keep your full body, both feet and the complete bar in frame.</li><li>Use bright, even light; avoid people crossing behind you.</li><li>Record one set with several repetitions, under 60 seconds.</li></ul></details>
      <p className="privacy-note">Your video is not uploaded or saved. Pose frames run on your device; only compact measurements are sent for a written summary.</p>
    </section>
  )
}
