import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { parseSkill } from '@/lib/assessment'
import { createSquatAssessmentAgent } from '@/lib/squat-assessment-agent'
import { AssessmentAgentOutputSchema } from '@/lib/squat-assessment-contract'

export const runtime = 'nodejs'
export const maxDuration = 30

const RepSchema = z.object({
  index: z.number().int().min(1).max(20),
  bottom: z.number().finite().min(0).max(60),
  depth: z.number().finite().min(-1).max(1).nullable(),
  kneeAngle: z.number().finite().min(0).max(180).nullable(),
  hipAngle: z.number().finite().min(0).max(180).nullable(),
  backAngle: z.number().finite().min(0).max(180).nullable(),
  hipDrive: z.number().finite().min(-1).max(1).nullable(),
  confidence: z.number().finite().min(0).max(1),
}).strict()

const WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 5
const requestWindows = new Map<string, { count: number; resetAt: number }>()

function limitReached(ip: string, now = Date.now()) {
  if (requestWindows.size > 1000) {
    for (const [key, value] of requestWindows) if (value.resetAt <= now) requestWindows.delete(key)
    if (requestWindows.size > 1000) requestWindows.clear()
  }
  const window = requestWindows.get(ip)
  if (!window || window.resetAt <= now) {
    requestWindows.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  window.count += 1
  return window.count > MAX_REQUESTS_PER_WINDOW
}

function fallbackSummary(reps: number, findings: Array<{ result: string }>) {
  const uncertain = findings.filter((finding) => finding.result === 'CANNOT_ASSESS').length
  return `The deterministic review found ${reps} repetitions and ${findings.length} criterion observations, including ${uncertain} that need more evidence. Review each timestamp against the cited source; this is a video estimate, not a coaching or safety certification.`
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? '0')
  if (contentLength > 64 * 1024) return NextResponse.json({ error: 'Assessment payload is too large.' }, { status: 413 })

  const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const clientIp = forwardedFor || request.headers.get('x-real-ip') || 'local'
  if (limitReached(clientIp)) return NextResponse.json({ error: 'Too many summaries from this connection. Wait a few minutes and use the local assessment meanwhile.' }, { status: 429 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  let skill: string
  try {
    skill = await readFile(join(process.cwd(), 'skills', 'squat_analysis_skill.md'), 'utf8')
  } catch {
    return NextResponse.json({ error: 'The assessment skill is unavailable.' }, { status: 503 })
  }
  const parsedSkill = parseSkill(skill)
  if (!parsedSkill) return NextResponse.json({ error: 'The assessment skill has an invalid rule block.' }, { status: 503 })

  const FindingSchema = z.object({
    rep: z.number().int().min(1).max(20),
    criterion: z.enum(parsedSkill.rules.map((rule) => rule.label) as [string, ...string[]]),
    result: z.enum(['MEETS_STANDARD', 'DOES_NOT_MEET_STANDARD', 'CANNOT_ASSESS']),
    source: z.string().max(1200),
    timestamp: z.number().finite().min(0).max(60).nullable(),
  }).strict()
  const RequestSchema = z.object({ reps: z.array(RepSchema).min(1).max(20), findings: z.array(FindingSchema).min(1).max(180) }).strict()
  const parsed = RequestSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Assessment input does not match the expected structured report.' }, { status: 400 })

  const { reps, findings } = parsed.data
  const expectedSources = new Map(parsedSkill.rules.map((rule) => [rule.label, rule.source_reference]))
  if (reps.some((rep, index) => rep.index !== index + 1) || findings.some((finding) => finding.rep > reps.length || expectedSources.get(finding.criterion) !== finding.source)) {
    return NextResponse.json({ error: 'Assessment input has inconsistent repetition or source references.' }, { status: 400 })
  }

  const fallback = fallbackSummary(reps.length, findings)
  try {
    const agent = await createSquatAssessmentAgent()
    const result = await agent.generate({
      prompt: `Summarize these structured vision observations without changing their statuses. The source and skill are already supplied in your instructions.\n${JSON.stringify({ repetitions: reps, findings: findings.map(({ rep, criterion, result, timestamp }) => ({ rep, criterion, result, timestamp })) })}`,
    })
    const checked = AssessmentAgentOutputSchema.safeParse(result.output)
    const summary = checked.success && !/MEETS_STANDARD|DOES_NOT_MEET_STANDARD|\b(?:pass|fail)\b/i.test(checked.data.summary)
      ? checked.data.summary
      : fallback
    return NextResponse.json({ summary, agent: summary === fallback ? 'Document-derived fallback' : 'Skill-backed AI agent' })
  } catch {
    return NextResponse.json({ summary: fallback, agent: 'Document-derived fallback' })
  }
}
