import { z } from 'zod'

export const AssessmentAgentOutputSchema = z.object({
  summary: z.string().trim().min(20).max(420),
}).strict()
