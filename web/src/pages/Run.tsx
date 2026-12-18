import '../components/Button.css'
import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { ButtonLink } from '../components/ButtonLink'
import { Page } from '../components/Page'
import { SampleNote } from '../run/parts'
import { readRun } from '../run/state'
import { useSampleRun } from '../run/useSampleRun'
import { Workbench } from '../run/Workbench'
import type { NewEvent } from '../types'
import { Notice } from './Notice'

/** Things that can interrupt a real run, so each screen can be seen before real runs exist. */
const INTERRUPTIONS: { name: string; event: NewEvent }[] = [
  {
    name: 'Server waking up',
    event: {
      type: 'wait_started',
      data: { reason: 'waking', seconds: 60, detail: 'The free server sleeps when nobody uses it. It can take about a minute to start.' },
    },
  },
  {
    name: 'In the queue',
    event: {
      type: 'wait_started',
      data: { reason: 'queue', seconds: null, detail: 'One run goes at a time. There are 2 ahead of you. Keep this page open and yours will start by itself.' },
    },
  },
  {
    name: 'Rate limit',
    event: {
      type: 'wait_started',
      data: { reason: 'limit', seconds: 42, detail: 'Anthropic allows a set number of tokens each minute. Everything so far is saved, and the run goes on by itself.' },
    },
  },
  {
    name: 'Paused',
    event: {
      type: 'run_paused',
      data: { reason: 'Nobody answered for 15 minutes, so the run gave up its place. Everything so far is saved.' },
    },
  },
  {
    name: 'Failed',
    event: {
      type: 'run_failed',
      data: {
        what: 'Builder C could not finish its program',
        next: 'The model refused the reply twice. Nothing is lost. Try this step again, or come back later.',
      },
    },
  },
]

export function Run() {
  const { id } = useParams()
  if (id !== 'sample') {
    return (
      <Notice title="We cannot find that run">
        Runs on real models are not open yet, so there is nothing at this address. You can try the sample run instead.
      </Notice>
    )
  }
  return <SampleRun />
}

function SampleRun() {
  const [interruption, setInterruption] = useState('')
  const { events, act, restart } = useSampleRun(interruption !== '')
  const run = useMemo(() => {
    const extra = INTERRUPTIONS.find(({ name }) => name === interruption)
    return readRun(extra ? [...events, extra.event] : events)
  }, [events, interruption])

  return (
    <Page>
      <div className="app-page">
        <SampleNote
          controls={
            <label className="select">
              Show a problem
              <select value={interruption} onChange={(event) => setInterruption(event.target.value)}>
                <option value="">None</option>
                {INTERRUPTIONS.map(({ name }) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          }
        >
          We wrote this run by hand so you can try the screens. No agent produced it.
        </SampleNote>
        <Workbench
          run={run}
          title="Checkout and refunds"
          onAction={act}
          onContinue={() => setInterruption('')}
          actions={
            run.step === 'done' ? (
              <ButtonLink to="/run/sample/report" kind="filled">
                Read the report
              </ButtonLink>
            ) : (
              <button
                type="button"
                className="button button--outline button--small"
                onClick={() => {
                  setInterruption('')
                  restart()
                }}
              >
                Start again
              </button>
            )
          }
        />
      </div>
    </Page>
  )
}
