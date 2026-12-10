'use client'

import { useMemo } from 'react'
import type { AnalysisReport, Finding, SquatRep } from '@/lib/assessment'

function Status({ result }: { result: Finding['result'] }) {
  const cls = result === 'MEETS_STANDARD' ? 'status-meets' : result === 'DOES_NOT_MEET_STANDARD' ? 'status-review' : 'status-unknown'
  const label = result === 'MEETS_STANDARD' ? 'Meets standard' : result === 'DOES_NOT_MEET_STANDARD' ? 'Needs review' : 'Cannot assess'
  return <span className={`status-pill ${cls}`}><i />{label}</span>
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="metric-cell"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}

export default function AnalysisReportView({ report, onJump, selectedRep, onReset, agent }: {
  report: AnalysisReport
  onJump: (rep: SquatRep) => void
  selectedRep: number
  onReset: () => void
  agent: string
}) {
  const rep = report.reps.find((item) => item.index === selectedRep) ?? report.reps[0]
  const findings = useMemo(() => report.findings.filter((finding) => finding.rep === rep?.index), [report.findings, rep])
  const counts = useMemo(() => report.findings.reduce((out, item) => {
    out[item.result]++
    return out
  }, { MEETS_STANDARD: 0, DOES_NOT_MEET_STANDARD: 0, CANNOT_ASSESS: 0 }), [report.findings])

  function downloadReport() {
    const blob = new Blob([JSON.stringify({ ...report, frames: undefined, generatedAt: new Date().toISOString(), analysisNote: 'Computer-vision estimates; not medical advice.' }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${report.fileName.replace(/\.[^.]+$/, '')}-formcheck-report.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="report-section" aria-labelledby="report-title">
      <div className="report-header">
        <div><span className="eyebrow">02 / MOVEMENT REPORT</span><h2 id="report-title">Your set, in evidence.</h2><p>Every result links back to a moment in the video and a section in the reference.</p></div>
        <div className="report-actions"><button type="button" className="button button-secondary" onClick={downloadReport}>Export JSON <span aria-hidden="true">↓</span></button><button type="button" className="button button-secondary" onClick={onReset}>New video</button></div>
      </div>
      <div className="report-overview">
        <div className="overall-lead"><span className="eyebrow">OVERALL READ</span><strong>{report.reps.length} <span>{report.reps.length === 1 ? 'rep' : 'reps'} detected</span></strong><p>{report.summary}</p><small>{agent}</small></div>
        <Metric label="Meets" value={String(counts.MEETS_STANDARD)} note="Evidence supports rule" />
        <Metric label="Review" value={String(counts.DOES_NOT_MEET_STANDARD)} note="Coach review suggested" />
        <Metric label="Unassessable" value={String(counts.CANNOT_ASSESS)} note="View or landmark limits" />
      </div>
      <div className="rep-select-row"><div><span className="eyebrow">REP-BY-REP</span><h3>Findings at the bottom.</h3></div><div className="rep-tabs" role="tablist" aria-label="Select repetition">
        {report.reps.map((item) => <button key={item.index} type="button" role="tab" aria-selected={rep?.index === item.index} className={rep?.index === item.index ? 'active' : ''} onClick={() => onJump(item)}>REP {String(item.index).padStart(2, '0')}<small>{item.bottom.toFixed(1)}s</small></button>)}
      </div></div>
      {rep && <div className="measurement-strip">
        <Metric label="Hip angle · est." value={rep.hipAngle == null ? '—' : `${rep.hipAngle}°`} note="Bottom frame · 2D" />
        <Metric label="Knee angle · est." value={rep.kneeAngle == null ? '—' : `${rep.kneeAngle}°`} note="Bottom frame · 2D" />
        <Metric label="Torso inclination · est." value={rep.backAngle == null ? '—' : `${rep.backAngle}°`} note="Image-plane estimate" />
        <Metric label="Landmark visibility" value={`${Math.round(rep.confidence * 100)}%`} note="Not safety confidence" />
      </div>}
      <div className="finding-list">
        {findings.map((item) => <article key={`${item.rep}-${item.criterion}`} className="finding-card">
          <div className="finding-top"><div><span className="finding-kicker">REP {String(item.rep).padStart(2, '0')} · {item.timestamp?.toFixed(1)}s</span><h4>{item.criterion}</h4></div><Status result={item.result} /></div>
          <p className="finding-measurement">{item.measurement}</p>
          <p className="finding-explanation">{item.explanation}</p>
          <div className="finding-recommendation"><span>WHAT TO DO</span><p>{item.recommendation}</p></div>
          <details className="evidence-details"><summary>Evidence & uncertainty <span>↗</span></summary><div><p><strong>Source reference:</strong> {item.source_reference}</p><p><strong>Assessment method:</strong> {item.assessment_method}</p>{item.cannot_assess_reason && <p><strong>Cannot assess because:</strong> {item.cannot_assess_reason}</p>}<p><strong>Evidence:</strong> frame {item.frame ?? '—'} at {item.timestamp_seconds?.toFixed(1) ?? '—'} seconds.</p><p>{item.uncertainty}</p><p>Landmark visibility confidence: {Math.round(item.confidence * 100)}% — this describes tracking quality, not safety.</p></div></details>
          <button type="button" className="evidence-jump" onClick={() => rep && onJump({ ...rep, bottom: item.timestamp_seconds ?? rep.bottom })}>VIEW EVIDENCE <span>↗</span></button>
        </article>)}
      </div>
      <aside className="report-disclaimer"><span aria-hidden="true">i</span><p><strong>Video review, not a safety verdict.</strong> Pose landmarks are 2D estimates. Use the cited frame as evidence, and consult a qualified coach for interpretation. This tool does not diagnose or certify technique.</p></aside>
    </section>
  )
}
