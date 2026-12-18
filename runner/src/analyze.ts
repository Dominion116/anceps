import { answerKey, canonicalJson, fieldKey } from './compare.ts'
import { validate, validateOutput, type Contract, type Example } from './contract.ts'
import { DEFAULT_LIMITS, runProgram, type Limits, type Outcome } from './sandbox.ts'
import { shrink } from './shrink.ts'
import { specNumbers, variations } from './variations.ts'

export interface ProgramIn {
  id: string
  code: string
}

export interface InputIn {
  value: unknown
  source: 'prober' | 'code' | 'carried'
}

export interface AnalyzeRequest {
  contract: Contract
  examples: Example[]
  programs: ProgramIn[]
  inputs: InputIn[]
  spec: string
  /** How many edge variations code may add. */
  addVariations?: number
  seed?: number
  /** How many splits to keep and shrink. */
  keepSplits?: number
  limits?: Limits
}

export interface Answer {
  programs: string[]
  outcome: Outcome
}

export interface SplitInfo {
  signature: string
  /** The output field in which the programs disagree most. */
  field: string
  blocks: string[][]
  affected: number
  /** The simplest input found that still shows the split. */
  input: unknown
  answers: Answer[]
}

export interface AnalyzeResult {
  inputs: InputIn[]
  rejectedInputs: { value: unknown; reason: string }[]
  broken: { id: string; reason: string }[]
  working: string[]
  splitsFound: number
  splits: SplitInfo[]
}

/** Runs one program and checks that the answer has the shape the contract promises. */
export async function runChecked(code: string, input: unknown, contract: Contract, limits: Limits): Promise<Outcome> {
  const outcome = await runProgram(code, input, limits)
  if (outcome.ok && validateOutput(contract, outcome.value) !== null) return { ok: false, error: 'invalid' }
  return outcome
}

const WHY: Record<string, string> = {
  crash: 'It crashed on your worked example.',
  timeout: 'It took too long on your worked example.',
  memory: 'It used too much memory on your worked example.',
  invalid: 'It gave an answer in the wrong shape for your worked example.',
}

function blocksFor(ids: string[], outcomes: Outcome[], field: string): string[][] {
  const groups = new Map<string, string[]>()
  for (const [index, outcome] of outcomes.entries()) {
    const key = fieldKey(outcome, field)
    const list = groups.get(key)
    if (list) list.push(ids[index]!)
    else groups.set(key, [ids[index]!])
  }
  return [...groups.values()].sort((a, b) => (a[0]! < b[0]! ? -1 : 1))
}

export function signatureOf(blocks: string[][]): string {
  return blocks.map((block) => block.join('+')).join(' | ')
}

function evenness(blocks: string[][]): number {
  const total = blocks.reduce((sum, block) => sum + block.length, 0)
  return 1 - blocks.reduce((sum, block) => sum + (block.length / total) ** 2, 0)
}

export async function analyze(request: AnalyzeRequest): Promise<AnalyzeResult> {
  const { contract, programs, spec } = request
  const limits = request.limits ?? DEFAULT_LIMITS
  const fields = Object.keys(contract.output)

  /* 1. Keep only inputs that fit the contract. */
  const rejectedInputs: AnalyzeResult['rejectedInputs'] = []
  const inputs: InputIn[] = []
  const taken = new Set<string>()
  for (const item of request.inputs) {
    const reason = validate(contract.input, item.value)
    const key = canonicalJson(item.value)
    if (reason !== null) rejectedInputs.push({ value: item.value, reason })
    else if (!taken.has(key)) {
      taken.add(key)
      inputs.push(item)
    }
  }

  /* 2. Code adds edge variations. */
  const extra = request.addVariations ?? 0
  if (extra > 0) {
    const added = variations(
      inputs.map((item) => item.value),
      contract.input,
      specNumbers(spec),
      taken,
      extra,
      request.seed ?? 1,
    )
    for (const value of added) inputs.push({ value, source: 'code' })
  }

  /* 3. A program that fails a worked example is set aside. */
  const broken: AnalyzeResult['broken'] = []
  const working: ProgramIn[] = []
  for (const program of programs) {
    let reason: string | null = null
    for (const example of request.examples) {
      const outcome = await runChecked(program.code, example.input, contract, limits)
      if (!outcome.ok) reason = WHY[outcome.error] ?? WHY.crash!
      else if (answerKey(outcome) !== canonicalJson(example.output)) reason = 'It gave the wrong answer for your worked example.'
      if (reason) break
    }
    if (reason) broken.push({ id: program.id, reason })
    else working.push(program)
  }
  const ids = working.map((program) => program.id)

  const result: AnalyzeResult = { inputs, rejectedInputs, broken, working: ids, splitsFound: 0, splits: [] }
  if (working.length < 2) return result

  /* 4. Run every working program on every input, and group inputs by who agrees with whom. */
  const groups = new Map<string, { field: string; blocks: string[][]; inputs: number[] }>()
  for (const [index, item] of inputs.entries()) {
    const outcomes: Outcome[] = []
    for (const program of working) outcomes.push(await runChecked(program.code, item.value, contract, limits))
    for (const field of fields) {
      const blocks = blocksFor(ids, outcomes, field)
      if (blocks.length < 2) continue
      const signature = signatureOf(blocks)
      const key = `${field}::${signature}`
      const group = groups.get(key)
      if (group) group.inputs.push(index)
      else groups.set(key, { field, blocks, inputs: [index] })
    }
  }

  /* The same disagreement can show in more than one field. Keep the field with the most inputs. */
  const bySignature = new Map<string, { field: string; blocks: string[][]; inputs: number[] }>()
  for (const group of groups.values()) {
    const signature = signatureOf(group.blocks)
    const known = bySignature.get(signature)
    if (!known || group.inputs.length > known.inputs.length) bySignature.set(signature, group)
  }

  /* 5. Rank: most inputs first, then the most even split between programs. */
  const ranked = [...bySignature.entries()]
    .map(([signature, group]) => ({ signature, ...group }))
    .sort(
      (a, b) =>
        b.inputs.length - a.inputs.length ||
        evenness(b.blocks) - evenness(a.blocks) ||
        (a.signature < b.signature ? -1 : 1),
    )
  result.splitsFound = ranked.length

  /* 6. Shrink the top few to their simplest input. */
  for (const group of ranked.slice(0, request.keepSplits ?? 3)) {
    const candidates = group.inputs.map((index) => inputs[index]!.value)
    candidates.sort((a, b) => canonicalJson(a).length - canonicalJson(b).length)
    const stillSplits = async (candidate: unknown): Promise<boolean> => {
      const outcomes: Outcome[] = []
      for (const program of working) outcomes.push(await runChecked(program.code, candidate, contract, limits))
      return signatureOf(blocksFor(ids, outcomes, group.field)) === signatureOf(group.blocks)
    }
    const simplest = await shrink(candidates[0], contract.input, stillSplits)
    const outcomes: Outcome[] = []
    for (const program of working) outcomes.push(await runChecked(program.code, simplest, contract, limits))
    const answers: Answer[] = group.blocks.map((block) => ({
      programs: block,
      outcome: outcomes[ids.indexOf(block[0]!)]!,
    }))
    result.splits.push({
      signature: group.signature,
      field: group.field,
      blocks: group.blocks,
      affected: group.inputs.length,
      input: simplest,
      answers,
    })
  }
  return result
}

export interface EvaluateRequest {
  contract: Contract
  programs: ProgramIn[]
  inputs: unknown[]
  limits?: Limits
}

export async function evaluate(request: EvaluateRequest): Promise<Record<string, Outcome[]>> {
  const limits = request.limits ?? DEFAULT_LIMITS
  const out: Record<string, Outcome[]> = {}
  for (const program of request.programs) {
    out[program.id] = []
    for (const input of request.inputs) out[program.id]!.push(await runChecked(program.code, input, request.contract, limits))
  }
  return out
}
