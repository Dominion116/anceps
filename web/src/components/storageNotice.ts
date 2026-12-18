/** Remembers that the notice about browser storage was seen. Storage can be blocked, so every step is guarded. */
export const NOTICE_KEY = 'anceps-notice'

export function noticeSeen(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): boolean {
  try {
    return storage?.getItem(NOTICE_KEY) === 'seen'
  } catch {
    return false
  }
}

export function rememberNotice(storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(NOTICE_KEY, 'seen')
  } catch {
    /* The notice just shows again next time. */
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}
