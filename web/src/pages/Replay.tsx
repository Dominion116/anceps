import { useMemo } from 'react'
import '../components/Button.css'
import { Page } from '../components/Page'
import { SampleNote } from '../run/parts'
import { REPLAY_ACTIONS, sampleEvents } from '../run/sample'
import { readRun } from '../run/state'
import { useReplay } from '../run/useReplay'
import { Workbench } from '../run/Workbench'
import './Replay.css'

const EVENTS = sampleEvents(REPLAY_ACTIONS)

export function Replay() {
  const replay = useReplay(EVENTS)
  const run = useMemo(() => readRun(replay.events), [replay.events])

  return (
    <Page>
      <div className="app-page">
        <SampleNote>
          No real run has been recorded yet. This plays a run we wrote by hand, so you can see how it goes.
        </SampleNote>
        <div className="replay-controls" role="group" aria-label="Replay controls">
          {replay.finished ? (
            <button type="button" className="button button--filled button--small" onClick={replay.restart}>
              Play again
            </button>
          ) : (
            <>
              <button
                type="button"
                className="button button--filled button--small"
                onClick={() => replay.setPlaying(!replay.playing)}
              >
                {replay.playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="button button--outline button--small" onClick={replay.nextStep}>
                Next step
              </button>
            </>
          )}
          <label className="select">
            Speed
            <select value={replay.speed} onChange={(event) => replay.setSpeed(Number(event.target.value))}>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
              <option value={4}>4×</option>
            </select>
          </label>
          <progress max={EVENTS.length} value={replay.events.length} aria-label="How far through the replay" />
        </div>
        <Workbench run={run} title="Sample replay" />
      </div>
    </Page>
  )
}
