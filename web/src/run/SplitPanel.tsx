import { useState } from 'react'
import type { FormEvent } from 'react'
import type { ReadingLetter, Split } from '../types'
import { Answer } from './parts'
import type { Action } from './sample'
import { openEdit, splitStatus } from './state'
import type { Edit, RunState } from './state'

const KIND = {
  unclear: 'The text allows more than one reading.',
  silent: 'The text does not cover this case.',
  mistake: 'The text is clear. A program simply got it wrong, so this is not counted against the spec.',
}

interface SplitPanelProps {
  run: RunState
  split: Split
  onAction?: (action: Action) => void
}

export function SplitPanel({ run, split, onAction }: SplitPanelProps) {
  const status = splitStatus(run, split)
  const choice = run.choices[split.id]
  const edits = run.edits.filter(({ splitId }) => splitId === split.id)
  const pending = openEdit(run)
  const edit = pending?.splitId === split.id ? pending : edits.findLast(({ decision }) => decision === 'approved')
  const tried = edits.filter(({ decision }) => decision === 'rejected').length
  const choosing = onAction && run.step === 'choosing' && status === 'open'

  return (
    <div className="split-panel">
      {edit ? <EditView edit={edit} tried={tried} onAction={onAction} /> : null}

      <div className="split-panel__case">
        <p>{split.input}</p>
        <p className="split-panel__note">
          The simplest of {split.inputsAffected} inputs that show this. {KIND[split.kind]}
        </p>
      </div>

      {split.quote ? (
        <blockquote>
          <p>“{split.quote}”</p>
        </blockquote>
      ) : null}

      {choosing ? (
        <ChoiceForm split={split} onAction={onAction} />
      ) : (
        <>
          <h3>{split.question}</h3>
          <div className="split-panel__answers">
            {split.groups.map((group) => (
              <Answer key={group.letter} group={group} />
            ))}
          </div>
          <p className="split-panel__note">{explain()}</p>
        </>
      )}
    </div>
  )

  function explain() {
    const chosen = choice?.reading ? `You chose reading ${choice.reading}.` : choice ? 'You wrote your own sentence.' : ''
    switch (status) {
      case 'held':
        return `${chosen} The new programs all gave that answer, so the fix held.`
      case 'not_held':
        return `${chosen} The new programs still disagreed, so the fix did not hold.`
      case 'not_checked':
        return `${chosen} This sample cannot check wording it has never seen. A real run would.`
      case 'left_open':
        return split.round === 2
          ? 'This one first showed up in round 2. It is still open, and the report says so.'
          : 'No new wording was approved, so this split is still open.'
      case 'open':
        return 'You can answer this when every split has been explained.'
      default:
        return chosen
    }
  }
}

const OWN = 'own'

function ChoiceForm({ split, onAction }: { split: Split; onAction: (action: Action) => void }) {
  const [picked, setPicked] = useState<ReadingLetter | typeof OWN | null>(null)
  const [words, setWords] = useState('')
  const [problem, setProblem] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!picked) return setProblem('Pick the reading you meant, then continue.')
    if (picked === OWN && !words.trim()) return setProblem('Write the sentence you want in the spec, then continue.')
    onAction({
      type: 'choose',
      splitId: split.id,
      reading: picked === OWN ? null : picked,
      words: picked === OWN ? words.trim() : null,
    })
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset aria-describedby={problem ? 'choice-problem' : undefined}>
        <legend>{split.question}</legend>
        {split.groups.map((group) => (
          <label key={group.letter} className="split-option">
            <input
              type="radio"
              name="reading"
              checked={picked === group.letter}
              onChange={() => {
                setPicked(group.letter)
                setProblem(null)
              }}
            />
            <Answer group={group} />
          </label>
        ))}
        <label className="split-option split-option--own">
          <input type="radio" name="reading" checked={picked === OWN} onChange={() => {
              setPicked(OWN)
              setProblem(null)
            }} />
          <span>Neither. I will write it myself.</span>
        </label>
      </fieldset>
      {picked === OWN ? (
        <div className="field">
          <label htmlFor="own-words">The full sentence to use instead</label>
          <textarea
            id="own-words"
            rows={3}
            maxLength={400}
            value={words}
            aria-invalid={problem !== null && picked === OWN && !words.trim()}
            aria-describedby={problem ? 'choice-problem' : undefined}
            onChange={(event) => {
              setWords(event.target.value)
              setProblem(null)
            }}
          />
        </div>
      ) : null}
      {problem ? (
        <p id="choice-problem" className="field__problem" role="alert">
          {problem}
        </p>
      ) : null}
      <button type="submit" className="button button--filled">
        {picked === OWN ? 'Use my sentence' : 'Use this reading'}
      </button>
    </form>
  )
}

function EditView({ edit, tried, onAction }: { edit: Edit; tried: number; onAction?: (action: Action) => void }) {
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const open = edit.decision === 'open'

  return (
    <div className="edit">
      <h3>{open ? (tried > 0 ? 'Second try at new wording' : 'Suggested wording') : 'Approved wording'}</h3>
      <p className="edit__text edit__text--before">
        <span>Before</span>
        <del>{edit.before}</del>
      </p>
      <p className="edit__text">
        <span>After</span>
        <ins>{edit.after}</ins>
      </p>
      {open && onAction ? (
        <>
          {rejecting ? (
            <div className="field">
              <label htmlFor="edit-note">What is wrong with it? (optional)</label>
              <textarea id="edit-note" rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} autoFocus />
            </div>
          ) : null}
          <div className="edit__actions">
            <button
              type="button"
              className="button button--outline"
              onClick={() =>
                rejecting ? onAction({ type: 'decide', approved: false, note: note.trim() || null }) : setRejecting(true)
              }
            >
              {rejecting ? 'Confirm rejection' : 'Reject wording'}
            </button>
            {rejecting ? (
              <button type="button" className="button button--outline" onClick={() => setRejecting(false)}>
                Go back
              </button>
            ) : (
              <button
                type="button"
                className="button button--filled"
                onClick={() => onAction({ type: 'decide', approved: true, note: null })}
              >
                Approve wording
              </button>
            )}
          </div>
          <p className="split-panel__note">
            {tried > 0
              ? 'If you reject this one too, your spec stays as it is and the split stays open.'
              : 'Your spec does not change unless you approve.'}
          </p>
        </>
      ) : null}
    </div>
  )
}
