import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isStepCount, Output, tool, ToolLoopAgent } from 'ai'
import { z } from 'zod'
import { SKILL_RULE_IDS } from './assessment'
import { AssessmentAgentOutputSchema } from './squat-assessment-contract'

function extractRule(skill: string, ruleIndex: number) {
  const expression = new RegExp(`^### R${ruleIndex + 1} — [^\\n]*[\\s\\S]*?(?=^### R\\d+ —|^## |$)`, 'm')
  return skill.match(expression)?.[0]?.trim() ?? 'The current skill has no matching rule section. Do not invent it.'
}

export async function createSquatAssessmentAgent() {
  const [prompt, skill] = await Promise.all([
    readFile(join(process.cwd(), 'lib', 'squat-assessment-agent-prompt.md'), 'utf8'),
    readFile(join(process.cwd(), 'skills', 'squat_analysis_skill.md'), 'utf8'),
  ])

  const readRule = tool({
    description: 'Read one exact rule from the current, user-editable squat assessment skill. Use it to verify source wording before summarizing.',
    inputSchema: z.object({ criterion: z.enum(SKILL_RULE_IDS) }),
    execute: async ({ criterion }) => extractRule(skill, SKILL_RULE_IDS.indexOf(criterion)),
  })

  return new ToolLoopAgent({
    model: 'openai/gpt-4.1-mini',
    instructions: `${prompt}\n\n## Current assessment skill (loaded from disk for this request)\n\n${skill}`,
    tools: { read_squat_assessment_rule: readRule },
    output: Output.object({ schema: AssessmentAgentOutputSchema }),
    stopWhen: isStepCount(3),
  })
}
