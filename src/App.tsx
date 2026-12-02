import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PerformanceFrame } from './components/PerformanceFrame'
import LibraryPage from './pages/LibraryPage'
import StoryPage from './pages/StoryPage'
import QuizPage from './pages/QuizPage'
import OpenResponsePage from './pages/OpenResponsePage'
import BranchPage from './pages/BranchPage'
import ResultPage from './pages/ResultPage'
import { PerformanceComplete } from './pages/PerformanceComplete'
import ProloguePage from './pages/ProloguePage'
import LobbyPage from './pages/LobbyPage'
import { startOpeningSound } from './components/OpeningControls'
import { useTheaterAudio } from './theater/audioReact'
import { resolveTheaterAsset, theaterAssetUrl } from './theater/assets'
import QuestionReviewPage from './pages/QuestionReviewPage'
import catalogJson from '../content/stories/catalog.json'
import { clearStoredProgress, defaultProfile, defaultStoryProgress, readQuestionBankOverrides, readQuestionReviewHistory, readStoredProfile, readStoredSession, saveProfile, saveQuestionBankOverrides, saveQuestionReviewHistory, saveSession } from './services/persistence'
import { findAsset, findScene, isPlayableStory } from './services/storyEngine'
import { combineQuestionBankSources, eligibleQuestionsForScene, knownQuestionSceneIds, markQuestionRunCompleted, mergeQuestionBank, normalizeCandidateQuestion, normalizeLegacyQuestion, recordFirstQuestionAnswer, recordQuestionPresentation, selectQuestionsForScene } from './services/questionBank'
import { clearHandwritingDocuments } from './services/handwritingStorage'
import { readTTSPreferences, saveTTSPreferences, type TTSPreferences } from './services/ttsPreferences'
import { earnDirectorBadge, readPrologueRecord, resolvePrologue, type PrologueOutcome } from './services/prologueStorage'
import type { AnswerRecord, ExplorerProfile, LearningSession, OpenResponseRecord, QuestionBankQuestion, QuestionLevel, QuestionReviewAction, QuestionReviewAuditRecord, QuestionReviewImportPayload, ReadingMode, ScreenName, StoryAsset, StoryCatalogEntry, StoryDefinition, StoryQuestion, StoryScene } from './types'

// import.meta.glob을 사용해 다음에 등록하는 이야기 JSON도 같은 엔진에서 불러온다.
const storyFiles = import.meta.glob('../content/stories/*/story.json', { eager: true, import: 'default' }) as Record<string, StoryDefinition>
const questionFiles = import.meta.glob('../content/stories/*/questions.json', { eager: true, import: 'default' }) as Record<string, StoryQuestion[]>
const candidateFiles = import.meta.glob('../content/stories/*/question-bank.json', { eager: true, import: 'default' }) as Record<string, QuestionBankQuestion[]>
const assetFiles = import.meta.glob('../content/stories/*/assets.json', { eager: true, import: 'default' }) as Record<string, StoryAsset[]>
const stories = Object.values(storyFiles)
const catalog = (catalogJson as { stories: StoryCatalogEntry[] }).stories
const storyById = new Map(stories.map((story) => [story.id, story]))
const legacyQuestions = Object.entries(questionFiles).flatMap(([path, questionList]) => {
  const pathParts = path.split('/')
  const storyId = pathParts[pathParts.length - 2]
  const story = storyById.get(storyId ?? '')
  return story ? questionList.map((question) => normalizeLegacyQuestion({ ...question, storyId: question.storyId || story.id }, story)) : []
})
const importedCandidates = Object.values(candidateFiles).flat().map((question) => normalizeCandidateQuestion(question))
const baseQuestionBank = combineQuestionBankSources(legacyQuestions, importedCandidates)
const assetsByStory = new Map<string, StoryAsset[]>()
for (const [path, assetList] of Object.entries(assetFiles)) {
  const pathParts = path.split('/')
  const storyId = pathParts[pathParts.length - 2]
  if (storyId) assetsByStory.set(storyId, assetList)
}
const initialStoryId = catalog.find((item) => item.contentStatus === 'published')?.id ?? ''

// 모든 세션 화면은 JSON 그래프를 따르며 이 함수는 다음 장면 또는 완독만 결정한다.
function routeFromBranchHistory(story: StoryDefinition, branchHistory: LearningSession['branchHistory']): string[] {
  const route: string[] = []
  const history = new Map(branchHistory.map((choice) => [choice.branchSceneId, choice.choiceId]))
  let currentId: string | undefined = story.startSceneId
  const visited = new Set<string>()
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId)
    route.push(currentId)
    const scene = findScene(story, currentId)
    if (!scene) break
    if (scene.type === 'branch') {
      const choiceId = history.get(scene.id)
      currentId = scene.branch?.choices.find((choice) => choice.id === choiceId)?.targetSceneId
    } else currentId = scene.nextSceneId
  }
  return route
}

function createSession(story: StoryDefinition, readingMode: ReadingMode, questionLevel: QuestionLevel, isDemo = false, speechRate = 1): LearningSession {
  return {
    schemaVersion: 2,
    sessionId: globalThis.crypto?.randomUUID?.() ?? `session-${Date.now()}`,
    storyId: story.id,
    storyVersion: story.version,
    phase: 'story',
    sceneId: story.startSceneId,
    questionLevel,
    readingMode,
    speechRate,
    questionIds: [],
    questionIndex: 0,
    presentedQuestionIds: [],
    branchHistory: [],
    visitedSceneIds: [story.startSceneId],
    answers: {},
    openResponses: {},
    isDemo,
    isReexploration: false,
    completed: false,
    startedAt: new Date().toISOString(),
  }
}

// 앱 화면과 익명 세션, 열쇠·결말 메타 기록을 함께 관리한다.
export default function App() {
  const [profile, setProfile] = useState<ExplorerProfile>(() => readStoredProfile(catalog))
  const [questionBank, setQuestionBank] = useState<QuestionBankQuestion[]>(() => mergeQuestionBank(baseQuestionBank, readQuestionBankOverrides()))
  const [questionReviewHistory, setQuestionReviewHistory] = useState<QuestionReviewAuditRecord[]>(() => readQuestionReviewHistory())
  const [session, setSession] = useState<LearningSession | null>(() => readStoredSession(questionBank, stories))
  const [ttsPreferences, setTtsPreferences] = useState<TTSPreferences>(() => readTTSPreferences())
  const [prologueRecord, setPrologueRecord] = useState(() => readPrologueRecord())
  const [screen, setScreen] = useState<ScreenName>(() => !prologueRecord.resolved ? 'prologue' : 'lobby')
  const [firstLobbyEntry, setFirstLobbyEntry] = useState(false)
  const openingSound = useTheaterAudio()
  const [selectedStoryId, setSelectedStoryId] = useState(() => session?.storyId ?? initialStoryId)
  const [curtain, setCurtain] = useState<{ sessionId: string; short: boolean } | null>(null)
  const [readingReview, setReadingReview] = useState<string | null>(null)
  const finishCurtain = useCallback(() => setCurtain(null), [])
  const answering = useRef(false)
  const latestSession = useRef(session)
  useLayoutEffect(() => { latestSession.current = session; answering.current = false }, [session])
  const setRecording = useCallback((recording: boolean) => openingSound.audio?.setRecording(recording), [openingSound.audio])

  useEffect(() => { saveProfile(profile) }, [profile])
  useEffect(() => { saveQuestionBankOverrides(questionBank) }, [questionBank])
  useEffect(() => { saveQuestionReviewHistory(questionReviewHistory) }, [questionReviewHistory])
  useEffect(() => { if (session) saveSession(session) }, [session])
  useEffect(() => { saveTTSPreferences(ttsPreferences) }, [ttsPreferences])
  useEffect(() => {
    if (screen !== 'prologue') return
    const backdrop = resolveTheaterAsset('lobby.backdrop')
    if (backdrop) new Image().src = theaterAssetUrl(backdrop.path)
  }, [screen])
  useEffect(() => {
    if (screen === 'question-review' || screen === 'learning-record') void openingSound.audio?.setBgm(undefined, .2)
  }, [screen, openingSound.audio])

  const selectedStory = stories.find((story) => story.id === selectedStoryId)
  const activeStory = session ? stories.find((story) => story.id === session.storyId) : selectedStory
  const currentScene = session && activeStory ? findScene(activeStory, session.sceneId) : undefined
  const currentQuestionId = session?.questionIds[session.questionIndex]
  const currentQuestion = currentQuestionId ? questionBank.find((question) => question.id === currentQuestionId) : undefined
  const currentAssets = session ? assetsByStory.get(session.storyId) ?? [] : []
  const currentAsset = currentScene ? findAsset(currentAssets, currentScene.id) : undefined
  const knownQuestionScenes = session && activeStory ? knownQuestionSceneIds(session.visitedSceneIds, profile.stories[session.storyId]?.foundEndingIds ?? []) : []
  const availableQuestionCount = session && activeStory
    ? selectQuestionsForScene(eligibleQuestionsForScene(activeStory, questionBank, session.sceneId, session.questionLevel, knownQuestionScenes, session.branchHistory), profile.questionLearning[session.storyId], session.presentedQuestionIds).length
    : 0
  // 장면 번호는 전체 배열 위치가 아니라 선택한 분기의 실제 경로 순서로 계산한다.
  const activeRoute = activeStory && session ? routeFromBranchHistory(activeStory, session.branchHistory) : []
  const sceneNumber = session ? Math.max(1, activeRoute.indexOf(session.sceneId) + 1) : 1
  const currentStoryStatus = session ? catalog.find((item) => item.id === session.storyId)?.contentStatus : undefined

  function beginStory(story: StoryDefinition, mode: ReadingMode, level: QuestionLevel, isDemo = false) {
    if (!isPlayableStory(story, catalog.find((item) => item.id === story.id)?.contentStatus)) return
    if (!isDemo && !profile.unlockedStoryIds.includes(story.id)) return
    startOpeningSound(openingSound.audio, 'stage')
    setReadingReview(null)
    setCurtain(null)
    setSession(createSession(story, mode, level, isDemo, ttsPreferences.rate))
    setSelectedStoryId(story.id)
    setScreen('session')
  }

  function openBooking() {
    setReadingReview(null)
    startOpeningSound(openingSound.audio, 'booking')
    setScreen('library')
  }

  function resumeSession() {
    if (!session || !isPlayableStory(activeStory, currentStoryStatus)) return
    startOpeningSound(openingSound.audio, 'stage')
    setSelectedStoryId(session.storyId)
    setScreen('session')
  }

  function startDemo() {
    const demoStory = stories.find((story) => story.id === initialStoryId)
    if (demoStory) beginStory(demoStory, 'read', '새싹길', true)
  }

  function replayPrologue() {
    startOpeningSound(openingSound.audio, 'prologue')
    setScreen('prologue')
  }

  function openLobby() {
    setReadingReview(null)
    setFirstLobbyEntry(false)
    startOpeningSound(openingSound.audio, 'lobby')
    setScreen('lobby')
  }

  function saveDirectorBadge() {
    setPrologueRecord(earnDirectorBadge())
  }

  function leavePrologue(outcome: PrologueOutcome) {
    setFirstLobbyEntry(!prologueRecord.resolved)
    setPrologueRecord(resolvePrologue(outcome))
    setScreen('lobby')
  }

  async function resetLocalProgress() {
    const confirmed = window.confirm('이 브라우저의 현재 주소에 저장된 이야기 진행, 열쇠, 결말 기록과 필기를 모두 초기화할까요? 다른 브라우저나 기기의 기록은 바뀌지 않습니다.')
    if (!confirmed) return

    const progressCleared = clearStoredProgress()
    let handwritingCleared = true
    try {
      await clearHandwritingDocuments()
    } catch {
      handwritingCleared = false
    }
    setProfile(defaultProfile(catalog))
    setSession(null)
    setSelectedStoryId(initialStoryId)
    setScreen('library')
    if (!progressCleared || !handwritingCleared) {
      window.alert('화면은 초기화했지만 일부 브라우저 저장소를 지우지 못했어요. 새로고침 전에 브라우저 저장 공간을 확인해 주세요.')
    }
  }

  function unlockStory(storyId: string) {
    if (!isPlayableStory(storyById.get(storyId), catalog.find((entry) => entry.id === storyId)?.contentStatus)) return
    setProfile((current) => current.unlockedStoryIds.includes(storyId) || current.keys < 1
      ? current : { ...current, keys: current.keys - 1, unlockedStoryIds: [...current.unlockedStoryIds, storyId] })
  }

  function addVisited(sceneIds: string[], sceneId: string): string[] {
    return sceneIds.includes(sceneId) ? sceneIds : [...sceneIds, sceneId]
  }

  function continueFromStory(current: LearningSession) {
    const story = stories.find((item) => item.id === current.storyId)
    const scene = story ? findScene(story, current.sceneId) : undefined
    if (!story || !scene) return
    const previouslyFoundEndings = profile.stories[current.storyId]?.foundEndingIds ?? []
    const knownScenes = knownQuestionSceneIds(current.visitedSceneIds, previouslyFoundEndings)
    const eligible = eligibleQuestionsForScene(story, questionBank, scene.id, current.questionLevel, knownScenes, current.branchHistory)
    const sceneQuestions = selectQuestionsForScene(eligible, profile.questionLearning[story.id], current.presentedQuestionIds)
    if (sceneQuestions.length) {
      if (!current.isDemo) setProfile((previous) => recordQuestionPresentation(previous, story.id, sceneQuestions))
      setSession({ ...current, phase: 'quiz', questionIds: sceneQuestions.map((question) => question.id), questionIndex: 0, presentedQuestionIds: [...new Set([...current.presentedQuestionIds, ...sceneQuestions.map((question) => question.id)])] })
      return
    }
    advanceFromScene(current, story, scene)
  }

  function completeStory(current: LearningSession, story: StoryDefinition, ending: StoryScene) {
    if (current.completed) return
    const existing = profile.stories[story.id] ?? defaultStoryProgress()
    const newEndingFound = !existing.foundEndingIds.includes(ending.id)
    const firstCompletion = !existing.completed
    const awardKey = !current.isDemo && firstCompletion && !existing.keyAwarded
    const pathToken = `${current.branchHistory.map((choice) => choice.choiceId).join('/') || 'straight'}>${ending.id}`
    const updatedStory = {
      ...existing,
      completed: true,
      keyAwarded: existing.keyAwarded || awardKey,
      foundEndingIds: newEndingFound ? [...existing.foundEndingIds, ending.id] : existing.foundEndingIds,
      paths: existing.paths.includes(pathToken) ? existing.paths : [...existing.paths, pathToken],
    }
    if (!current.isDemo) {
      setProfile((previous) => markQuestionRunCompleted({
        ...previous,
        keys: previous.keys + (awardKey ? 1 : 0),
        unlockedStoryIds: [...new Set([...previous.unlockedStoryIds, story.id])],
        stories: { ...previous.stories, [story.id]: updatedStory },
      }, story.id))
    }
    setSession({ ...current, phase: 'result', completed: true, completedAt: new Date().toISOString(), reachedEndingId: ending.id, newEndingFound: !current.isDemo && newEndingFound, keyAwardedThisRun: awardKey })
    // 공연 기록과 보상은 기존 완료 경로에서만 저장한다. 커튼콜의 재생·건너뛰기는 화면 상태다.
    setCurtain({ sessionId: current.sessionId, short: !firstCompletion || current.isReexploration })
  }

  function advanceFromScene(current: LearningSession, story: StoryDefinition, scene: StoryScene) {
    if (scene.type === 'branch') {
      setSession({ ...current, phase: 'branch', questionIds: [], questionIndex: 0 })
      return
    }
    if (scene.type === 'ending') {
      completeStory(current, story, scene)
      return
    }
    if (scene.nextSceneId) {
      setSession({ ...current, phase: 'story', sceneId: scene.nextSceneId, questionIds: [], questionIndex: 0, visitedSceneIds: addVisited(current.visitedSceneIds, scene.nextSceneId) })
    }
  }

  function continueCurrentStory() {
    if (session) continueFromStory(session)
  }

  function chooseAnswer(index: number) {
    if (!session || !currentQuestion || currentQuestion.responseType !== 'multiple_choice' || answering.current) return
    answering.current = true
    const previous = session.answers[currentQuestion.id]
    const firstAttempt = !previous || previous.attemptCount === 0
    if (firstAttempt && !session.isDemo) {
      setProfile((current) => recordFirstQuestionAnswer(current, session.storyId, currentQuestion as QuestionBankQuestion, index === currentQuestion.correctAnswerIndex))
    }
    const answer: AnswerRecord = {
      selectedAnswer: firstAttempt ? index : previous.selectedAnswer,
      isCorrect: firstAttempt ? index === currentQuestion.correctAnswerIndex : previous.isCorrect,
      attemptCount: (previous?.attemptCount ?? 0) + 1,
      hintUsed: previous?.hintUsed ?? false,
      lastSelectedAnswer: index,
    }
    setSession({ ...session, answers: { ...session.answers, [currentQuestion.id]: answer } })
  }

  function markObjectiveHint() {
    if (!session || !currentQuestion) return
    const previous = session.answers[currentQuestion.id] ?? { selectedAnswer: null, isCorrect: null, attemptCount: 0, hintUsed: false }
    setSession({ ...session, answers: { ...session.answers, [currentQuestion.id]: { ...previous, hintUsed: true } } })
  }

  function updateOpenResponse(questionId: string, response: OpenResponseRecord) {
    setSession((current) => {
      if (!current || current.sessionId !== session?.sessionId || current.phase !== 'quiz' || current.questionIds[current.questionIndex] !== questionId) return current
      const previous = current.openResponses[questionId]
      return { ...current, openResponses: { ...current.openResponses, [questionId]: { ...response, hintUsed: response.hintUsed || previous?.hintUsed === true } } }
    })
  }

  function markOpenHint() {
    if (!session || !currentQuestion) return
    const previous = session.openResponses[currentQuestion.id]
    const base: OpenResponseRecord = previous ?? { responseType: 'handwriting', completed: false, editCount: 0, hintUsed: false, updatedAt: new Date().toISOString() }
    updateOpenResponse(currentQuestion.id, { ...base, hintUsed: true, updatedAt: new Date().toISOString() })
  }

  function advanceQuestion(skip: boolean, openResponse?: OpenResponseRecord) {
    const live = latestSession.current
    if (!live || !activeStory || !currentQuestion || live.sessionId !== session?.sessionId || live.phase !== 'quiz' || live.questionIds[live.questionIndex] !== currentQuestion.id) return
    let answers = live.answers
    let openResponses = live.openResponses
    if (currentQuestion.responseType === 'multiple_choice' && skip) {
      const previous = answers[currentQuestion.id]
      if (!previous || previous.attemptCount === 0) answers = { ...answers, [currentQuestion.id]: { selectedAnswer: null, isCorrect: null, attemptCount: 0, hintUsed: previous?.hintUsed ?? false } }
    }
    if (currentQuestion.responseType === 'open_ended') {
      const previous = openResponses[currentQuestion.id]
      const response = openResponse ?? previous ?? { responseType: 'handwriting' as const, completed: false, editCount: 0, hintUsed: false, updatedAt: new Date().toISOString() }
      // 무대 전환 중 시작된 필기 저장도 반영하고, 제출 여부는 요청한 행동을 따른다.
      openResponses = { ...openResponses, [currentQuestion.id]: {
        ...response,
        ...(previous && { handwritingRef: previous.handwritingRef, handwritingSaved: previous.handwritingSaved }),
        completed: !skip && response.completed,
        hintUsed: response.hintUsed || previous?.hintUsed === true,
        updatedAt: new Date().toISOString(),
      } }
    }
    const current = { ...live, answers, openResponses }
    const nextIndex = current.questionIndex + 1
    if (nextIndex < current.questionIds.length) {
      setSession({ ...current, questionIndex: nextIndex })
      return
    }
    const scene = findScene(activeStory, current.sceneId)
    if (scene) advanceFromScene({ ...current, questionIds: [], questionIndex: 0 }, activeStory, scene)
  }

  function chooseBranch(choiceId: string) {
    if (!session || !activeStory) return
    const scene = findScene(activeStory, session.sceneId)
    const choice = scene?.branch?.choices.find((item) => item.id === choiceId)
    if (!scene || !choice) return
    const oldIndex = session.branchHistory.findIndex((item) => item.branchSceneId === scene.id)
    const retained = oldIndex >= 0 ? session.branchHistory.slice(0, oldIndex) : session.branchHistory
    const branchHistory = [...retained, { branchSceneId: scene.id, choiceId, selectedAt: new Date().toISOString() }]
    setSession({ ...session, phase: 'story', sceneId: choice.targetSceneId, branchHistory, visitedSceneIds: addVisited(session.visitedSceneIds, choice.targetSceneId), completed: false, completedAt: undefined, reachedEndingId: undefined, keyAwardedThisRun: false, newEndingFound: false, questionIds: [], questionIndex: 0 })
  }

  function revisitBranch(branchSceneId: string) {
    if (!session || !activeStory) return
    const scene = findScene(activeStory, branchSceneId)
    if (!scene || scene.type !== 'branch') return
    setSession({ ...session, phase: 'branch', sceneId: branchSceneId, questionIds: [], questionIndex: 0, completed: false, completedAt: undefined, reachedEndingId: undefined, isReexploration: true, keyAwardedThisRun: false, newEndingFound: false })
    setScreen('session')
  }

  function goToPreviousScene() {
    if (!session || !activeStory) return
    const route = routeFromBranchHistory(activeStory, session.branchHistory)
    const index = route.indexOf(session.sceneId)
    if (index > 0) setSession({ ...session, phase: 'story', sceneId: route[index - 1], questionIds: [], questionIndex: 0 })
    else openBooking()
  }

  function updateSpeechRate(rate: number) {
    setTtsPreferences((current) => ({ ...current, rate }))
    setSession((current) => current ? { ...current, speechRate: rate } : current)
  }

  function updateBrowserVoice(voiceURI: string | null) {
    setTtsPreferences((current) => ({ ...current, browserVoiceURI: voiceURI }))
  }

  function updateAudioVoice(voiceId: string | null) {
    setTtsPreferences((current) => ({ ...current, audioVoiceId: voiceId }))
  }

  function commitQuestion(question: QuestionBankQuestion, action: QuestionReviewAction = 'saved') {
    const previous = questionBank.find((item) => item.questionId === question.questionId)
    const fields = new Set([...Object.keys(previous ?? {}), ...Object.keys(question)])
    const changedFields = [...fields].filter((field) => JSON.stringify((previous as unknown as Record<string, unknown> | undefined)?.[field]) !== JSON.stringify((question as unknown as Record<string, unknown>)[field]))
    setQuestionBank((current) => {
      const index = current.findIndex((item) => item.questionId === question.questionId)
      if (index < 0) return [...current, question]
      return current.map((item, itemIndex) => itemIndex === index ? question : item)
    })
    setQuestionReviewHistory((current) => [...current, {
      auditId: globalThis.crypto?.randomUUID?.() ?? `review-${Date.now()}`,
      questionId: question.questionId,
      action,
      changedAt: new Date().toISOString(),
      beforeStatus: previous?.reviewStatus,
      afterStatus: question.reviewStatus,
      changedFields,
    }].slice(-500))
  }

  function importQuestionReview(payload: QuestionReviewImportPayload) {
    if (payload.mode === 'backup') {
      setQuestionBank(mergeQuestionBank(baseQuestionBank, payload.questions))
      setQuestionReviewHistory(payload.auditHistory ?? [])
      return
    }
    payload.questions.forEach((question) => commitQuestion(question, 'imported'))
  }

  function exportSession() {
    if (!session || !activeStory) return
    const payload = {
      exportedAt: new Date().toISOString(),
      privacy: '익명 세션. 학습자 이름은 포함하지 않습니다. 원본 손글씨 획은 IndexedDB에만 남고 내보내기에는 참조만 포함됩니다.',
      scoreRule: '객관식 첫 응답만 점수에 반영합니다. 미응답은 분모에 포함하며 개방형 질문과 분기 선택은 채점하지 않습니다.',
      story: { id: activeStory.id, version: activeStory.version },
      session,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `story-session-${session.isDemo ? 'demo-' : ''}${session.sessionId}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (screen === 'prologue') return <ProloguePage badgeEarned={prologueRecord.badgeEarned} replaying={prologueRecord.resolved} ttsPreferences={ttsPreferences} sound={openingSound} onEarnBadge={saveDirectorBadge} onExit={leavePrologue} />
  if (screen === 'lobby') return <LobbyPage sound={openingSound} firstEntry={firstLobbyEntry} resumeLabel={session && isPlayableStory(activeStory, currentStoryStatus) ? session.completed ? '지난 결과 보기' : '이어 읽기' : undefined} onEnterStage={openBooking} onResume={resumeSession} onReplay={replayPrologue} />
  if (screen === 'question-review') return <QuestionReviewPage stories={stories} questions={questionBank} auditHistory={questionReviewHistory} onCommit={commitQuestion} onImport={importQuestionReview} onClose={openBooking} />
  if (screen === 'learning-record' && session?.completed && !session.isDemo && isPlayableStory(activeStory, currentStoryStatus)) return <ResultPage session={session} story={activeStory} questions={questionBank.filter((item) => item.storyId === activeStory.id)} profile={profile} onBack={openBooking} onExport={exportSession} />
  if (screen !== 'session' || !session || !currentScene || !isPlayableStory(activeStory, currentStoryStatus)) return <LibraryPage catalog={catalog} stories={stories} profile={profile} session={session} selectedId={selectedStoryId} sound={openingSound} onLobby={openLobby} onBook={beginStory} onUnlock={unlockStory} onResume={resumeSession} onStartDemo={startDemo} onReset={resetLocalProgress} onReplayPrologue={replayPrologue} onReviewQuestions={() => setScreen('question-review')} onLearningRecord={() => setScreen('learning-record')} />

  const progressTotal = Math.max(1, activeRoute.length)
  const reviewing = session.phase === 'quiz' && !!currentQuestion && readingReview === currentQuestion.id
  const view = session.phase === 'result' && curtain?.sessionId === session.sessionId ? 'curtain' : reviewing ? 'story' : session.phase
  const step = [view, currentScene.id, session.phase === 'quiz' ? currentQuestion?.id : ''].join(':')
  return <PerformanceFrame sound={openingSound} session={session} story={activeStory} scene={currentScene} asset={currentAsset} step={step} view={view} shortCall={curtain?.short ?? false} onCurtainDone={finishCurtain} onExit={openLobby}>
    {(advance, pending, setPart) => view === 'story'
      ? <StoryPage key={step} session={session} story={activeStory} scene={currentScene} asset={currentAsset} storyAssets={currentAssets} sound={openingSound} browserVoiceURI={ttsPreferences.browserVoiceURI} audioVoiceId={ttsPreferences.audioVoiceId} sceneNumber={sceneNumber} sceneTotal={progressTotal} questionCount={availableQuestionCount} reviewing={reviewing} onPart={setPart} pending={pending}
          onPrevious={() => advance(goToPreviousScene)} onContinue={() => reviewing ? advance(() => setReadingReview(null), 'quiz') : advance(continueCurrentStory, availableQuestionCount ? 'quiz' : undefined)}
          onRateChange={updateSpeechRate} onBrowserVoiceChange={updateBrowserVoice} onAudioVoiceChange={updateAudioVoice} />
      : view === 'branch' && currentScene.type === 'branch'
        ? <BranchPage key={step} story={activeStory} scene={currentScene} previousChoiceId={session.branchHistory.find((item) => item.branchSceneId === currentScene.id)?.choiceId} pending={pending} onChoose={(id) => advance(() => chooseBranch(id))} />
        : view === 'result'
          ? <PerformanceComplete session={session} story={activeStory} onRestart={openBooking} onHome={openLobby} onRevisit={(id) => advance(() => revisitBranch(id))} />
          : <div className="performance-paper-panel" key={step} data-task={currentQuestion?.responseType}>
            {currentQuestion?.responseType === 'multiple_choice' && <QuizPage question={currentQuestion} questionNumber={session.questionIndex + 1} questionTotal={session.questionIds.length} answer={session.answers[currentQuestion.id]} onChoose={chooseAnswer} onHint={markObjectiveHint} onNext={(skip) => advance(() => advanceQuestion(skip))} onBackToStory={() => advance(() => setReadingReview(currentQuestion.id))} />}
            {currentQuestion?.responseType === 'open_ended' && <OpenResponsePage question={currentQuestion} questionNumber={session.questionIndex + 1} questionTotal={session.questionIds.length} sessionId={session.sessionId} response={session.openResponses[currentQuestion.id]} onUpdate={(response) => updateOpenResponse(currentQuestion.id, response)} onHint={markOpenHint} onSave={(response) => updateOpenResponse(currentQuestion.id, response)} onNext={(completed, response) => advance(() => advanceQuestion(!completed, response))} onRecordingChange={setRecording} />}
          </div>}
  </PerformanceFrame>
}
