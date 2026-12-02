import type { ExplorerProfile, LearningSession, QuestionBankQuestion, QuestionLevel, QuestionReviewAuditRecord, ReadingMode, StoryCatalogEntry, StoryProgress, StoryDefinition, StoryQuestion } from '../types'

export const SESSION_STORAGE_KEY = 'story-explorers-session-v2'
export const PROFILE_STORAGE_KEY = 'story-explorers-profile-v2'
export const QUESTION_BANK_STORAGE_KEY = 'story-explorers-question-bank-v1'
export const QUESTION_REVIEW_AUDIT_STORAGE_KEY = 'story-explorers-question-review-audit-v1'
const LEGACY_SESSION_KEY = 'story-explorers-session-v1'
const DEFAULT_LEVEL: QuestionLevel = '새싹길'

interface LegacySession {
  sessionId?: string
  storyId?: string
  phase?: string
  sceneId?: string
  questionIndex?: number
  branchChoice?: 'A' | 'B' | null
  answers?: LearningSession['answers']
  visitedSceneIds?: string[]
  readingMode?: string
  speechRate?: number
  isDemo?: boolean
  completed?: boolean
  startedAt?: string
  completedAt?: string
}

export function defaultStoryProgress(): StoryProgress {
  return { completed: false, keyAwarded: false, foundEndingIds: [], paths: [] }
}

export function defaultProfile(catalog: StoryCatalogEntry[]): ExplorerProfile {
  const firstPublished = catalog.find((item) => item.contentStatus === 'published')
  return { schemaVersion: 3, keys: 0, unlockedStoryIds: firstPublished ? [firstPublished.id] : [], stories: {}, questionLearning: {}, migratedLegacy: false }
}

function safelyRead(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}

// 사용자가 초기화를 확인한 현재 origin의 학습 기록만 지운다.
export function clearStoredProgress(): boolean {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
    window.localStorage.removeItem(PROFILE_STORAGE_KEY)
    window.localStorage.removeItem(LEGACY_SESSION_KEY)
    return true
  } catch {
    return false
  }
}

function legacyEnding(branchChoice?: 'A' | 'B' | null): string {
  return branchChoice === 'B' ? 'S07-B' : 'S07-A'
}

// 기존 v1 화면 상태와 전역 문제 인덱스를 장면별 질문 목록으로 변환한다.
function migrateLegacySession(legacy: LegacySession, questions: StoryQuestion[], story: StoryDefinition): LearningSession {
  const endingId = legacyEnding(legacy.branchChoice)
  let sceneId = legacy.sceneId ?? story.startSceneId
  if (sceneId === 'S07') sceneId = endingId
  const visitedSceneIds = (legacy.visitedSceneIds ?? []).map((id) => id === 'S07' ? endingId : id)
  if (!visitedSceneIds.includes(story.startSceneId)) visitedSceneIds.unshift(story.startSceneId)
  const oldPhase = legacy.phase
  const phase: LearningSession['phase'] = oldPhase === 'result' ? 'result' : oldPhase === 'branch' ? 'branch' : oldPhase === 'quiz' ? 'quiz' : 'story'
  const currentLegacyQuestionId = `Q${String((legacy.questionIndex ?? 0) + 1).padStart(3, '0')}`
  const currentQuestion = questions.find((item) => item.id === currentLegacyQuestionId)
  const currentSceneId = phase === 'quiz' && currentQuestion ? currentQuestion.sceneId : sceneId
  const questionIds = phase === 'quiz'
    ? questions.filter((item) => item.sceneId === currentSceneId && item.responseType === 'multiple_choice').map((item) => item.id)
    : []
  const questionIndex = Math.max(0, questionIds.indexOf(currentLegacyQuestionId))
  const oldQuestionLimit = (legacy.questionIndex ?? -1) + 1
  const presentedQuestionIds = questions
    .filter((item) => item.id.startsWith('Q') && Number(item.id.slice(1)) <= oldQuestionLimit)
    .map((item) => item.id)
  for (const answeredId of Object.keys(legacy.answers ?? {})) {
    if (!presentedQuestionIds.includes(answeredId)) presentedQuestionIds.push(answeredId)
  }
  const mode: ReadingMode = legacy.readingMode === 'listen' ? 'listen' : 'read'
  return {
    schemaVersion: 2,
    sessionId: legacy.sessionId ?? `migrated-${Date.now()}`,
    storyId: story.id,
    storyVersion: story.version,
    phase,
    sceneId: currentSceneId,
    questionLevel: DEFAULT_LEVEL,
    readingMode: mode,
    speechRate: legacy.speechRate ?? 1,
    questionIds,
    questionIndex,
    presentedQuestionIds,
    branchHistory: legacy.branchChoice ? [{ branchSceneId: 'S05', choiceId: legacy.branchChoice === 'A' ? 'keep-going' : 'wake-friend', selectedAt: legacy.completedAt ?? legacy.startedAt ?? new Date().toISOString() }] : [],
    visitedSceneIds: [...new Set(visitedSceneIds)],
    answers: legacy.answers ?? {},
    openResponses: {},
    isDemo: legacy.isDemo ?? false,
    isReexploration: false,
    completed: legacy.completed ?? false,
    startedAt: legacy.startedAt ?? new Date().toISOString(),
    completedAt: legacy.completedAt,
    reachedEndingId: legacy.completed ? endingId : undefined,
  }
}

export function readStoredSession(questions: StoryQuestion[], stories: StoryDefinition[]): LearningSession | null {
  const current = safelyRead(SESSION_STORAGE_KEY)
  try {
    if (current) return JSON.parse(current) as LearningSession
    const oldText = safelyRead(LEGACY_SESSION_KEY)
    if (!oldText) return null
    const legacy = JSON.parse(oldText) as LegacySession
    const story = stories.find((item) => item.id === (legacy.storyId ?? 'rabbit-and-turtle')) ?? stories[0]
    if (!story) return null
    const migrated = migrateLegacySession(legacy, questions, story)
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(migrated))
    // v1 키는 보존해 복구 전 원본을 덮어쓰지 않는다.
    return migrated
  } catch {
    return null
  }
}

// 첫 완독 전 세션은 유지하고, 이미 완독한 레거시 세션은 보상 중복을 막으며 옮긴다.
export function readStoredProfile(catalog: StoryCatalogEntry[]): ExplorerProfile {
  const saved = safelyRead(PROFILE_STORAGE_KEY)
  try {
    if (saved) {
      const previous = JSON.parse(saved) as Partial<ExplorerProfile>
      return {
        ...defaultProfile(catalog),
        ...previous,
        schemaVersion: 3,
        unlockedStoryIds: previous.unlockedStoryIds ?? defaultProfile(catalog).unlockedStoryIds,
        stories: previous.stories ?? {},
        questionLearning: previous.questionLearning ?? {},
      }
    }
  } catch {
    // 손상된 프로필은 아래 기본값 또는 이전 기록 변환으로 복구한다.
  }
  const profile = defaultProfile(catalog)
  const legacyText = safelyRead(LEGACY_SESSION_KEY)
  if (!legacyText) return profile
  try {
    const legacy = JSON.parse(legacyText) as LegacySession
    profile.migratedLegacy = true
    if (legacy.completed && !legacy.isDemo && legacy.branchChoice) {
      const endingId = legacyEnding(legacy.branchChoice)
      profile.keys = 1
      profile.unlockedStoryIds = [...new Set([...profile.unlockedStoryIds, 'rabbit-and-turtle'])]
      profile.stories['rabbit-and-turtle'] = {
        completed: true,
        keyAwarded: true,
        foundEndingIds: [endingId],
        paths: [`${legacy.branchChoice === 'A' ? 'keep-going' : 'wake-friend'}>${endingId}`],
      }
    }
  } catch {
    profile.migratedLegacy = true
  }
  try { window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile)) } catch { /* 저장소 사용 불가 시 현재 화면에서 기본값으로 진행한다. */ }
  return profile
}

export function saveSession(session: LearningSession): void {
  try { window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session)) } catch { /* 필기 원본은 IndexedDB에 별도로 보존한다. */ }
}

export function saveProfile(profile: ExplorerProfile): void {
  try { window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile)) } catch { /* 다음 실행에서 기본 프로필을 다시 읽는다. */ }
}

// 검수 화면에서 바꾼 문항과 새 후보만 저장해 정적 원본 JSON은 건드리지 않는다.
export function readQuestionBankOverrides(): QuestionBankQuestion[] {
  const saved = safelyRead(QUESTION_BANK_STORAGE_KEY)
  try {
    const parsed = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed as QuestionBankQuestion[] : []
  } catch {
    return []
  }
}

export function saveQuestionBankOverrides(questions: QuestionBankQuestion[]): void {
  try { window.localStorage.setItem(QUESTION_BANK_STORAGE_KEY, JSON.stringify(questions)) } catch { /* 저장소가 가득 찬 경우 현재 실행은 계속한다. */ }
}

export function readQuestionReviewHistory(): QuestionReviewAuditRecord[] {
  const saved = safelyRead(QUESTION_REVIEW_AUDIT_STORAGE_KEY)
  try {
    const parsed = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed as QuestionReviewAuditRecord[] : []
  } catch {
    return []
  }
}

export function saveQuestionReviewHistory(records: QuestionReviewAuditRecord[]): void {
  try { window.localStorage.setItem(QUESTION_REVIEW_AUDIT_STORAGE_KEY, JSON.stringify(records.slice(-500))) } catch { /* 검수 이력 저장 실패가 문항 실행을 막지 않는다. */ }
}
