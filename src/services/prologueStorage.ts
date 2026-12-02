/** 최초 방문, 배지, 완료·건너뛰기 상태를 학습 세션과 분리해 보관한다. */
export const PROLOGUE_STORAGE_KEY = 't-sum-theater-prologue-v1'

export type PrologueOutcome = 'completed' | 'skipped'

export interface PrologueRecord {
  resolved: boolean
  outcome: PrologueOutcome | null
  badgeEarned: boolean
  resolvedAt?: string
}

const EMPTY_RECORD: PrologueRecord = { resolved: false, outcome: null, badgeEarned: false }

export function readPrologueRecord(): PrologueRecord {
  try {
    const raw = window.localStorage.getItem(PROLOGUE_STORAGE_KEY)
    if (!raw) return { ...EMPTY_RECORD }
    const value = JSON.parse(raw) as Partial<PrologueRecord>
    return {
      resolved: value.resolved === true,
      outcome: value.outcome === 'completed' || value.outcome === 'skipped' ? value.outcome : null,
      badgeEarned: value.badgeEarned === true,
      resolvedAt: typeof value.resolvedAt === 'string' ? value.resolvedAt : undefined,
    }
  } catch {
    return { ...EMPTY_RECORD }
  }
}

function savePrologueRecord(record: PrologueRecord): PrologueRecord {
  try { window.localStorage.setItem(PROLOGUE_STORAGE_KEY, JSON.stringify(record)) } catch { /* 저장소를 쓸 수 없어도 현재 화면은 계속 진행한다. */ }
  return record
}

export function earnDirectorBadge(): PrologueRecord {
  const previous = readPrologueRecord()
  return previous.badgeEarned ? previous : savePrologueRecord({ ...previous, badgeEarned: true })
}

export function resolvePrologue(outcome: PrologueOutcome): PrologueRecord {
  const previous = readPrologueRecord()
  // 다시 보기나 반복 건너뛰기는 최초 입장 결과를 덮어쓰지 않는다.
  return previous.resolved ? previous : savePrologueRecord({ ...previous, resolved: true, outcome, resolvedAt: new Date().toISOString() })
}
