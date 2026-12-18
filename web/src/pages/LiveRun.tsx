import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { configured } from '../api/client'
import { answerFor, isWorking } from '../api/events'
import { useLiveRun } from '../api/useLiveRun'
import { ButtonLink } from '../components/ButtonLink'
import { Page } from '../components/Page'
import { SkeletonWorkbench } from '../components/Skeleton'
import { LiveNote } from '../run/parts'
import { readRun } from '../run/state'
import type { RunState } from '../run/state'
import { Workbench } from '../run/Workbench'
import type { NewEvent } from '../types'
import { Notice } from './Notice'
import './LiveRun.css'

const WAKING_TEXT = 'The free server sleeps when nobody uses it. It can take about a minute to start. Keep this page open.'

const WAKING: NewEvent = {
  type: 'wait_started',
  data: { reason: 'waking', seconds: null, detail: WAKING_TEXT },
}

/** A real run on the server. The secret in the address, after the #, is what opens it. */
export function LiveRun({ id }: { id: string }) {
  const token = useLocation().hash.slice(1)
  if (!configured() || !token) {
    return (
      <Notice title="We cannot find that run">
        The address is missing the secret that opens a run, or live runs are not set up here. Use the full link you were given.
      </Notice>
    )
  }
  return <Following id={id} token={token} />
}

function Following({ id, token }: { id: string; token: string }) {
  const navigate = useNavigate()
  const live = useLiveRun(id, token)
  const [asked, setAsked] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const run = useMemo(() => readRun(live.link === 'waking' ? [...live.events, WAKING] : live.events), [live.events, live.link])
  const confirmed = live.events.some((event) => event.type === 'contract_confirmed')

  if (live.link === 'gone') {
    return (
      <Notice title="This run is gone">
        It was deleted, it is more than 30 days old, or the link is not complete. Runs cannot be recovered.
      </Notice>
    )
  }

  if (live.events.length === 0) {
    return (
      <Page>
        <div className="app-page app-page--narrow">
          <LiveNote busy>Real Claude models are working on this run.</LiveNote>
          <div className="framing" role="status" aria-busy="true">
            <h1>{live.link === 'waking' ? 'Waking the server' : 'Connecting to your run'}</h1>
            <p>{live.link === 'waking' ? WAKING_TEXT : 'This should take a moment. Keep this page open.'}</p>
          </div>
          <SkeletonWorkbench />
        </div>
      </Page>
    )
  }

  async function remove() {
    if (!deleting) return setDeleting(true)
    if (await live.remove()) void navigate('/new')
  }

  return (
    <Page>
      <div className="app-page">
        <LiveNote busy={isWorking(run, confirmed, asked)}>
          Real Claude models are working on this run, and the answers you give are yours. Keep the full link private:
          anyone who has it can open the run.
        </LiveNote>
        {live.problem ? (
          <p className="field__problem" role="alert">
            {live.problem}
          </p>
        ) : null}
        {run.step === 'confirm_fields' && run.fields.length > 0 && !confirmed ? (
          <ConfirmFields
            run={run}
            sent={asked}
            onConfirm={() => {
              setAsked(true)
              void live.answer({ kind: 'confirm', ok: true }).then((ok) => !ok && setAsked(false))
            }}
          />
        ) : null}
        <Workbench
          run={run}
          title="Your spec"
          onAction={(action) => {
            const body = answerFor(action, run)
            if (body) void live.answer(body)
          }}
          onContinue={() => void live.resume()}
          actions={
            <div className="live-actions">
              {run.step === 'done' ? (
                <ButtonLink to={`/run/${id}/report#${token}`} kind="filled">
                  Read the report
                </ButtonLink>
              ) : null}
              <button type="button" className="button button--outline button--small" onClick={() => void remove()}>
                {deleting ? 'Really delete this run' : 'Delete this run'}
              </button>
              {deleting ? (
                <button type="button" className="button button--outline button--small" onClick={() => setDeleting(false)}>
                  Keep it
                </button>
              ) : null}
            </div>
          }
        />
      </div>
    </Page>
  )
}

function ConfirmFields({ run, sent, onConfirm }: { run: RunState; sent: boolean; onConfirm: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])

  return (
    <section className="confirm" aria-labelledby="confirm-title">
      <h2 id="confirm-title" ref={title} tabIndex={-1}>
        Check the fields
      </h2>
      <p>
        Every program uses these inputs and outputs, so their answers can be compared. The agent that named them did not settle any unclear rule.
      </p>
      {(['input', 'output'] as const).map((side) => (
        <div key={side}>
          <h3>{side === 'input' ? 'What goes in' : 'What comes out'}</h3>
          <ul>
            {run.fields
              .filter((field) => field.side === side)
              .map((field) => (
                <li key={field.name}>
                  <code>{field.name}</code> <span>{field.type}</span>
                  <p>{field.meaning}</p>
                </li>
              ))}
          </ul>
        </div>
      ))}
      <button type="button" className="button button--filled" disabled={sent} onClick={onConfirm}>
        {sent ? 'Starting the builders' : 'Confirm and build'}
      </button>
    </section>
  )
}
