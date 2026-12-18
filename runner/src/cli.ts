import { analyze, evaluate, type AnalyzeRequest, type EvaluateRequest } from './analyze.ts'
import { checkContract, validate, type Contract } from './contract.ts'

/**
 * Reads one JSON request on standard input and writes one JSON answer on standard output.
 * The server uses it to run programs, so the command line and the browser give the same answers.
 */

async function readAll(): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}

async function main(): Promise<void> {
  const request = JSON.parse(await readAll()) as { command: string }
  let answer: unknown
  if (request.command === 'analyze') answer = await analyze(request as unknown as AnalyzeRequest)
  else if (request.command === 'evaluate') answer = await evaluate(request as unknown as EvaluateRequest)
  else if (request.command === 'check_contract') answer = { problem: checkContract((request as unknown as { contract: unknown }).contract) }
  else if (request.command === 'check_inputs') {
    const { contract, inputs } = request as unknown as { contract: Contract; inputs: unknown[] }
    answer = { problems: inputs.map((input) => validate(contract.input, input)) }
  } else throw new Error(`unknown command ${request.command}`)
  process.stdout.write(JSON.stringify(answer))
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exit(1)
})
