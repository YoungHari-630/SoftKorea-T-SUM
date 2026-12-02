import type {
  BranchCondition,
  ExplorerProfile,
  LearningSession,
  LiteracyDomain,
  QuestionBankQuestion,
  QuestionReviewAuditRecord,
  QuestionReviewImportPayload,
  QuestionReviewStatus,
  StoryDefinition,
  StoryQuestion,
  StoryQuestionLearning,
} from '../types'

export const LITERACY_DOMAINS: LiteracyDomain[] = ['사실 확인', '어휘·표현', '사건 연결', '추론·예측', '평가·적용']
const LEVEL_ORDER = ['새싹길', '꽃잎길', '별빛길'] as const

export interface QuestionValidationResult {
  errors: string[]
  warnings: string[]
}

// 기존 공개 문항의 문장·정답은 그대로 두고, 새 분류는 검수 대기로 표시한다.
export function normalizeLegacyQuestion(question: StoryQuestion, story: StoryDefinition): QuestionBankQuestion {
  const acceptedAnswers = question.responseType === 'multiple_choice' && question.correctAnswerIndex !== undefined
    ? [question.choices?.[question.correctAnswerIndex] ?? '']
    : []
  return {
    ...question,
    questionId: question.questionId ?? question.id,
    conceptId: question.conceptId ?? `legacy:${story.id}:${question.id}`,
    variantGroupId: question.variantGroupId ?? `legacy:${story.id}:${question.id}`,
    storyVersion: story.version,
    primaryAssessmentArea: question.primaryAssessmentArea ?? null,
    supplementaryAssessmentAreas: question.supplementaryAssessmentAreas ?? [],
    storyComponents: question.storyComponents ?? [],
    evidenceType: question.evidenceType ?? null,
    acceptedAnswers: question.acceptedAnswers ?? acceptedAnswers,
    branchConditions: question.branchConditions ?? [],
    generationSource: question.generationSource ?? '기존 공개 문항',
    // 이미 공개된 운영 동화의 질문은 호환 출제를 유지하고 새 분류만 별도 검수한다.
    reviewStatus: question.reviewStatus ?? (story.contentStatus === 'published' ? 'published' : 'review'),
    metadataReviewStatus: question.metadataReviewStatus ?? 'review',
  }
}

export function normalizeCandidateQuestion(value: unknown): QuestionBankQuestion {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('문항은 JSON 객체여야 합니다.')
  const source = value as Partial<QuestionBankQuestion> & { id?: string }
  for (const field of ['supplementaryAssessmentAreas', 'storyComponents', 'acceptedAnswers', 'branchConditions', 'evidenceSceneIds', 'presentAtSceneIds', 'requiresEndingIds', 'choices'] as const) {
    const fieldValue = source[field]
    if (fieldValue !== undefined && !Array.isArray(fieldValue)) throw new Error(`${field}는 배열이어야 합니다.`)
  }
  if (source.branchConditions?.some((condition) => !condition || typeof condition !== 'object' || !Array.isArray(condition.choiceIds))) throw new Error('branchConditions 항목에는 choiceIds 배열이 필요합니다.')
  const questionId = source.questionId ?? source.id
  if (!questionId) throw new Error('questionId 또는 id가 필요합니다.')
  const responseType = source.responseType ?? 'multiple_choice'
  const choices = source.choices ?? []
  const correctAnswer = responseType === 'multiple_choice' && source.correctAnswerIndex !== undefined
    ? choices[source.correctAnswerIndex]
    : undefined
  if (typeof questionId !== 'string') throw new Error('questionId는 문자열이어야 합니다.')
  return {
    ...source,
    id: typeof source.id === 'string' ? source.id : questionId,
    questionId,
    questionVersion: typeof source.questionVersion === 'string' ? source.questionVersion : '',
    conceptId: typeof source.conceptId === 'string' ? source.conceptId : `candidate:${questionId}`,
    variantGroupId: typeof source.variantGroupId === 'string' ? source.variantGroupId : typeof source.conceptId === 'string' ? source.conceptId : `candidate:${questionId}`,
    storyVersion: typeof source.storyVersion === 'string' ? source.storyVersion : '',
    primaryAssessmentArea: source.primaryAssessmentArea ?? null,
    supplementaryAssessmentAreas: source.supplementaryAssessmentAreas ?? [],
    storyComponents: source.storyComponents ?? [],
    evidenceType: source.evidenceType ?? null,
    acceptedAnswers: source.acceptedAnswers ?? (correctAnswer ? [correctAnswer] : []),
    branchConditions: source.branchConditions ?? [],
    generationSource: typeof source.generationSource === 'string' ? source.generationSource : '로컬 가져오기',
    reviewStatus: source.reviewStatus ?? 'review',
    metadataReviewStatus: source.metadataReviewStatus ?? 'review',
    evidenceSceneIds: source.evidenceSceneIds ?? [],
    skillType: source.skillType ?? '검수 전',
    skillSubtype: source.skillSubtype ?? '검수 전',
    difficulty: source.difficulty ?? '새싹길',
    responseType,
    prompt: typeof source.prompt === 'string' ? source.prompt : '',
  } as QuestionBankQuestion
}

// 운영 questions.json을 우선 기준으로 두고 같은 ID의 정적 후보는 출제 목록에서 중복 제거한다.
export function combineQuestionBankSources(
  operatingQuestions: QuestionBankQuestion[],
  staticCandidates: QuestionBankQuestion[],
): QuestionBankQuestion[] {
  const combined = new Map(operatingQuestions.map((question) => [question.questionId, question]))
  for (const question of staticCandidates) {
    if (!combined.has(question.questionId)) combined.set(question.questionId, question)
  }
  return [...combined.values()]
}

// 브라우저에 저장한 편집본을 적용하며 새 후보는 검수 대기 상태로만 추가한다.
export function mergeQuestionBank(
  baseQuestions: QuestionBankQuestion[],
  savedQuestions: QuestionBankQuestion[],
): QuestionBankQuestion[] {
  const merged = new Map(baseQuestions.map((question) => [question.questionId, question]))
  for (const saved of savedQuestions) {
    const savedQuestion = normalizeCandidateQuestion(saved)
    const sourceQuestion = merged.get(savedQuestion.questionId)
    // 기존 원본/정적 문항 ID가 겹치면 story.json 버전을 기준으로 삼고 questionVersion은 보존한다.
    merged.set(savedQuestion.questionId, { ...savedQuestion, storyVersion: sourceQuestion?.storyVersion ?? savedQuestion.storyVersion })
  }
  return [...merged.values()]
}

// Q013처럼 이전 탐험 결말과 이번 진행에서 방문한 장면을 합쳐 출제 근거로 사용한다.
export function knownQuestionSceneIds(currentVisitedSceneIds: string[], previouslyFoundEndingIds: string[]): string[] {
  return [...new Set([...currentVisitedSceneIds, ...previouslyFoundEndingIds])]
}

function branchChoiceMap(history: LearningSession['branchHistory']): Map<string, string> {
  return new Map(history.map((choice) => [choice.branchSceneId, choice.choiceId]))
}

function branchConditionsMatch(conditions: BranchCondition[] | undefined, history: LearningSession['branchHistory']): boolean {
  const chosen = branchChoiceMap(history)
  return (conditions ?? []).every((condition) => {
    const choice = chosen.get(condition.branchSceneId)
    return Boolean(choice && condition.choiceIds.includes(choice))
  })
}

// 실제로 읽은 근거, 발견한 결말과 현재 고른 분기에서 쓸 수 있는 문항만 남긴다.
export function eligibleQuestionsForScene(
  story: StoryDefinition,
  questions: QuestionBankQuestion[],
  sceneId: string,
  level: string,
  knownSceneIds: string[],
  branchHistory: LearningSession['branchHistory'] = [],
): QuestionBankQuestion[] {
  const levelIndex = LEVEL_ORDER.indexOf(level as (typeof LEVEL_ORDER)[number])
  const known = new Set(knownSceneIds)
  if (levelIndex < 0) return []
  return questions.filter((question) => (
    question.storyId === story.id &&
    question.storyVersion === story.version &&
    (question.reviewStatus === 'approved' || question.reviewStatus === 'published') &&
    (question.presentAtSceneIds ?? [question.sceneId]).includes(sceneId) &&
    LEVEL_ORDER.indexOf(question.difficulty as (typeof LEVEL_ORDER)[number]) >= 0 &&
    LEVEL_ORDER.indexOf(question.difficulty as (typeof LEVEL_ORDER)[number]) <= levelIndex &&
    (question.evidenceSceneIds ?? []).every((evidenceId) => known.has(evidenceId)) &&
    (question.requiresEndingIds ?? []).every((endingId) => known.has(endingId)) &&
    branchConditionsMatch(question.branchConditions, branchHistory)
  ))
}

function emptyLearning(): StoryQuestionLearning {
  return {
    presentedQuestionIds: [],
    presentedConceptIds: [],
    presentedVariantGroupIds: [],
    conceptRecords: {},
    recentAssessmentAreas: [],
    completedRunCount: 0,
  }
}

// 처음에는 개념을 넓게 다루고, 같은 영역이 이어지지 않게 하며, 변형과 복습을 뒤에 배치한다.
export function selectQuestionsForScene(
  candidates: QuestionBankQuestion[],
  progress: StoryQuestionLearning | undefined,
  sessionPresentedIds: string[] = [],
): QuestionBankQuestion[] {
  if (!candidates.length) return []
  const learning = progress ?? emptyLearning()
  const seenQuestions = new Set([...learning.presentedQuestionIds, ...sessionPresentedIds])
  const seenConcepts = new Set(learning.presentedConceptIds)
  const recentlyUsedDomains = new Set(learning.recentAssessmentAreas.slice(-2))
  const ranked = [...candidates].sort((left, right) => {
    const leftDomain = left.primaryAssessmentArea
    const rightDomain = right.primaryAssessmentArea
    const leftRecord = learning.conceptRecords[left.conceptId]
    const rightRecord = learning.conceptRecords[right.conceptId]
    const leftScore = [
      seenConcepts.has(left.conceptId) ? 1 : 0,
      leftDomain && recentlyUsedDomains.has(leftDomain) ? 1 : 0,
      seenQuestions.has(left.questionId) ? 1 : 0,
      left.reviewStatus === 'published' && left.generationSource === '기존 공개 문항' ? 0 : 1,
      leftRecord?.needsReview ? 0 : 1,
      leftRecord?.presentedCount ?? 0,
    ]
    const rightScore = [
      seenConcepts.has(right.conceptId) ? 1 : 0,
      rightDomain && recentlyUsedDomains.has(rightDomain) ? 1 : 0,
      seenQuestions.has(right.questionId) ? 1 : 0,
      right.reviewStatus === 'published' && right.generationSource === '기존 공개 문항' ? 0 : 1,
      rightRecord?.needsReview ? 0 : 1,
      rightRecord?.presentedCount ?? 0,
    ]
    for (let index = 0; index < leftScore.length; index += 1) {
      if (leftScore[index] !== rightScore[index]) return leftScore[index] - rightScore[index]
    }
    return left.questionId.localeCompare(right.questionId, 'ko')
  })
  // 한 장면의 문제 수를 늘리지 않으면서 객관식 한 문항과 열린 질문 한 문항까지 연결한다.
  const responseTypes = new Set<string>()
  return ranked.filter((question) => {
    if (responseTypes.has(question.responseType)) return false
    responseTypes.add(question.responseType)
    return true
  })
}

// 출제 시점에 익명 프로필에 개념과 변형을 남겨 다음 탐험의 우선순위를 계산한다.
export function recordQuestionPresentation(
  profile: ExplorerProfile,
  storyId: string,
  questions: QuestionBankQuestion[],
): ExplorerProfile {
  const learning = profile.questionLearning[storyId] ?? emptyLearning()
  const questionIds = new Set(learning.presentedQuestionIds)
  const concepts = new Set(learning.presentedConceptIds)
  const variants = new Set(learning.presentedVariantGroupIds)
  const records = { ...learning.conceptRecords }
  let domains = [...learning.recentAssessmentAreas]
  for (const question of questions) {
    const isNewQuestion = !questionIds.has(question.questionId)
    questionIds.add(question.questionId)
    concepts.add(question.conceptId)
    variants.add(question.variantGroupId)
    const previous = records[question.conceptId] ?? { presentedCount: 0, firstCorrectCount: 0, firstIncorrectCount: 0, lastPresentedAt: '', needsReview: false }
    records[question.conceptId] = { ...previous, presentedCount: previous.presentedCount + (isNewQuestion ? 1 : 0), lastPresentedAt: new Date().toISOString() }
    if (question.primaryAssessmentArea) domains = [...domains, question.primaryAssessmentArea].slice(-5)
  }
  return {
    ...profile,
    questionLearning: {
      ...profile.questionLearning,
      [storyId]: { ...learning, presentedQuestionIds: [...questionIds], presentedConceptIds: [...concepts], presentedVariantGroupIds: [...variants], conceptRecords: records, recentAssessmentAreas: domains },
    },
  }
}

// 첫 답의 결과만 복습 우선순위에 반영하고 재시도 응답은 기존 점수와 분리한다.
export function recordFirstQuestionAnswer(
  profile: ExplorerProfile,
  storyId: string,
  question: QuestionBankQuestion,
  isCorrect: boolean,
): ExplorerProfile {
  const learning = profile.questionLearning[storyId] ?? emptyLearning()
  const previous = learning.conceptRecords[question.conceptId] ?? { presentedCount: 1, firstCorrectCount: 0, firstIncorrectCount: 0, lastPresentedAt: new Date().toISOString(), needsReview: false }
  const record = {
    ...previous,
    firstCorrectCount: previous.firstCorrectCount + (isCorrect ? 1 : 0),
    firstIncorrectCount: previous.firstIncorrectCount + (isCorrect ? 0 : 1),
    needsReview: !isCorrect,
  }
  return { ...profile, questionLearning: { ...profile.questionLearning, [storyId]: { ...learning, conceptRecords: { ...learning.conceptRecords, [question.conceptId]: record } } } }
}

export function markQuestionRunCompleted(profile: ExplorerProfile, storyId: string): ExplorerProfile {
  const learning = profile.questionLearning[storyId] ?? emptyLearning()
  return { ...profile, questionLearning: { ...profile.questionLearning, [storyId]: { ...learning, completedRunCount: learning.completedRunCount + 1 } } }
}

function promptSimilarity(left: string, right: string): number {
  const normalize = (value: string) => value.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '')
  const grams = (value: string) => {
    const normalized = normalize(value)
    if (normalized.length < 2) return new Set([normalized])
    return new Set(Array.from({ length: normalized.length - 1 }, (_, index) => normalized.slice(index, index + 2)))
  }
  const a = grams(left)
  const b = grams(right)
  const intersection = [...a].filter((gram) => b.has(gram)).length
  const union = new Set([...a, ...b]).size
  const characterScore = union ? intersection / union : 0
  const stopWords = new Set(['무엇', '왜', '어떤', '어떻게', '누구', '무엇을', '했', '된', '까요', '인가요', '하나요'])
  const tokens = (value: string) => new Set((value.match(/[가-힣]{2,}/gu) ?? []).map((token) => (
    token
      .replace(/(인가요|일까요|했나요|했어요|나요|까요|어요|아요)$/u, '')
      .replace(/(에서|으로|에게|한테|까지|부터|은|는|이|가|을|를|에|와|과|도|만|로|의|랑)$/u, '')
  )).filter((token) => token.length >= 2 && !stopWords.has(token)))
  const leftTokens = tokens(left)
  const rightTokens = tokens(right)
  const tokenUnion = new Set([...leftTokens, ...rightTokens]).size
  const tokenIntersection = [...leftTokens].filter((token) => rightTokens.has(token)).length
  const keywordScore = tokenUnion ? (tokenIntersection / tokenUnion) * 1.15 : 0
  return Math.max(characterScore, keywordScore)
}

// 문장 중복은 막고, 표현이 비슷한 문항은 검토자가 확인하도록 경고한다.
export function findSimilarQuestions(question: QuestionBankQuestion, questions: QuestionBankQuestion[]): Array<{ questionId: string; similarity: number }> {
  return questions
    .filter((item) => item.questionId !== question.questionId)
    .map((item) => ({ questionId: item.questionId, similarity: promptSimilarity(question.prompt, item.prompt) }))
    .filter((match) => match.similarity >= 0.45)
    .sort((left, right) => right.similarity - left.similarity)
}

function hasCompatibleRoute(story: StoryDefinition, targetSceneId: string, conditions: BranchCondition[]): boolean {
  const conditionMap = new Map<string, Set<string>>()
  for (const condition of conditions) {
    const existing = conditionMap.get(condition.branchSceneId)
    conditionMap.set(condition.branchSceneId, existing ? new Set([...existing].filter((choiceId) => condition.choiceIds.includes(choiceId))) : new Set(condition.choiceIds))
  }
  const sceneMap = new Map(story.scenes.map((scene) => [scene.id, scene]))
  const visit = (sceneId: string, path: Set<string>): boolean => {
    if (sceneId === targetSceneId) return [...conditionMap.keys()].every((conditionSceneId) => path.has(conditionSceneId))
    if (path.has(sceneId)) return false
    const scene = sceneMap.get(sceneId)
    if (!scene) return false
    const nextPath = new Set(path).add(sceneId)
    if (scene.type === 'branch') {
      const allowed = conditionMap.get(scene.id)
      return (scene.branch?.choices ?? []).some((choice) => (!allowed || allowed.has(choice.id)) && visit(choice.targetSceneId, nextPath))
    }
    return Boolean(scene.nextSceneId && visit(scene.nextSceneId, nextPath))
  }
  return visit(story.startSceneId, new Set())
}

// 가져온 문항의 필수 필드·분기 도달성·검수 상태를 로컬에서 검사한다.
export function validateQuestionCandidate(
  question: QuestionBankQuestion,
  story: StoryDefinition | undefined,
  existing: QuestionBankQuestion[],
): QuestionValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const status: QuestionReviewStatus = question.reviewStatus
  if (!question.questionId || question.id !== question.questionId) errors.push('questionId와 id가 같아야 합니다.')
  if (typeof question.questionVersion !== 'string' || !question.questionVersion.trim()) errors.push('questionVersion이 필요합니다.')
  if (typeof question.conceptId !== 'string' || !question.conceptId.trim()) errors.push('conceptId가 필요합니다.')
  if (typeof question.variantGroupId !== 'string' || !question.variantGroupId.trim()) errors.push('variantGroupId가 필요합니다.')
  if (typeof question.storyId !== 'string' || !question.storyId || !story) errors.push(`등록된 storyId가 아닙니다: ${question.storyId || '(비어 있음)'}`)
  if (story && question.storyVersion !== story.version) errors.push(`storyVersion은 현재 동화 버전 ${story.version}과 같아야 합니다.`)
  if (typeof question.prompt !== 'string' || !question.prompt.trim()) errors.push('질문 문장이 필요합니다.')
  if (typeof question.generationSource !== 'string' || !question.generationSource.trim()) errors.push('generationSource가 필요합니다.')
  if (!['draft', 'review', 'approved', 'published', 'rejected'].includes(status)) errors.push('reviewStatus 값이 올바르지 않습니다.')
  if (question.primaryAssessmentArea && !LITERACY_DOMAINS.includes(question.primaryAssessmentArea)) errors.push('주 평가 영역 값이 올바르지 않습니다.')
  if (question.supplementaryAssessmentAreas.some((area) => !LITERACY_DOMAINS.includes(area))) errors.push('보조 평가 영역 값이 올바르지 않습니다.')
  if (question.storyComponents.some((item) => !['인물', '배경', '행동', '감정', '인과관계', '결과·해결', '예측'].includes(item))) errors.push('이야기 구성 요소 값이 올바르지 않습니다.')
  if (question.evidenceType && !['명시적', '함축적'].includes(question.evidenceType)) errors.push('정답 근거 유형 값이 올바르지 않습니다.')
  if (!LEVEL_ORDER.includes(question.difficulty as (typeof LEVEL_ORDER)[number])) errors.push('난이도 값이 올바르지 않습니다.')
  if (!['multiple_choice', 'open_ended'].includes(question.responseType)) errors.push('답변 방식 값이 올바르지 않습니다.')
  const alreadyPublishedLegacy = status === 'published' && question.generationSource === '기존 공개 문항' && question.metadataReviewStatus === 'review'
  if ((status === 'approved' || status === 'published') && !alreadyPublishedLegacy) {
    if (!question.primaryAssessmentArea) errors.push('승인하려면 주 평가 영역을 지정해야 합니다.')
    if (!question.evidenceType) errors.push('승인하려면 정답 근거 유형을 지정해야 합니다.')
    if (!question.storyComponents.length) errors.push('승인하려면 이야기 구성 요소를 하나 이상 지정해야 합니다.')
    if (question.metadataReviewStatus !== 'approved') errors.push('분류 검수 상태를 approved로 바꿔야 합니다.')
  }
  const duplicate = existing.find((item) => item.questionId === question.questionId && item.id !== question.id)
  if (duplicate) errors.push(`questionId가 이미 사용 중입니다: ${question.questionId}`)
  if (!story) return { errors, warnings }
  const sceneIds = new Set(story.scenes.map((scene) => scene.id))
  const sceneMap = new Map(story.scenes.map((scene) => [scene.id, scene]))
  if (!sceneIds.has(question.sceneId)) errors.push(`문항 장면이 없습니다: ${question.sceneId}`)
  if (!question.evidenceSceneIds.length) errors.push('정답 근거 장면을 하나 이상 지정해야 합니다.')
  for (const evidenceId of question.evidenceSceneIds) if (!sceneIds.has(evidenceId)) errors.push(`정답 근거 장면이 없습니다: ${evidenceId}`)
  const placements = question.presentAtSceneIds?.length ? question.presentAtSceneIds : [question.sceneId]
  for (const placement of placements) {
    if (!sceneIds.has(placement)) errors.push(`출제 장면이 없습니다: ${placement}`)
    if (question.branchConditions.length && !hasCompatibleRoute(story, placement, question.branchConditions)) errors.push(`분기 조건과 출제 장면 ${placement}에 함께 도달할 수 없습니다.`)
  }
  for (const condition of question.branchConditions) {
    const branch = sceneMap.get(condition.branchSceneId)
    const choiceIds = new Set(branch?.branch?.choices.map((choice) => choice.id) ?? [])
    if (!branch || branch.type !== 'branch') errors.push(`분기 조건 장면이 분기 장면이 아닙니다: ${condition.branchSceneId}`)
    if (!condition.choiceIds.length || condition.choiceIds.some((choiceId) => !choiceIds.has(choiceId))) errors.push(`존재하지 않는 분기 선택지를 사용합니다: ${condition.branchSceneId}`)
  }
  const duplicatePrompt = existing.find((item) => item.questionId !== question.questionId && promptSimilarity(item.prompt, question.prompt) === 1)
  if (duplicatePrompt) errors.push(`동일한 질문 문장이 있습니다: ${duplicatePrompt.questionId}`)
  const nearMatches = findSimilarQuestions(question, existing)
  if (nearMatches.length) warnings.push(`비슷한 문항을 확인하세요: ${nearMatches.map((match) => `${match.questionId} (${Math.round(match.similarity * 100)}%)`).join(', ')}`)
  if (question.responseType === 'multiple_choice') {
    if (!question.choices || question.choices.length < 2 || question.choices.some((choice) => typeof choice !== 'string' || !choice.trim())) errors.push('객관식 선택지는 빈 항목 없이 두 개 이상 필요합니다.')
    if (!Number.isInteger(question.correctAnswerIndex) || question.correctAnswerIndex === undefined || question.correctAnswerIndex < 0 || question.correctAnswerIndex >= (question.choices?.length ?? 0)) errors.push('정답 인덱스가 선택지 범위에 없습니다.')
    const correctAnswer = question.choices?.[question.correctAnswerIndex ?? -1]
    if (!question.acceptedAnswers.length || question.acceptedAnswers.some((answer) => typeof answer !== 'string') || (correctAnswer && !question.acceptedAnswers.includes(correctAnswer))) errors.push('허용 답안에 객관식 정답 선택지를 포함해야 합니다.')
  } else if (question.responseType === 'open_ended' && (question.correctAnswerIndex !== undefined || (question.choices?.length ?? 0) > 0)) {
    errors.push('개방형 문항에는 객관식 선택지나 정답 인덱스를 두지 않습니다.')
  }
  return { errors, warnings }
}

export interface QuestionCandidateProvider {
  generate(request: { story: StoryDefinition; sceneIds: string[]; requestedDomains: LiteracyDomain[] }): Promise<unknown[]>
}

// 호출 가능한 LLM이 없으므로 공급자를 주입하는 경계만 제공하고 인증 연결은 만들지 않는다.
export async function generateQuestionCandidates(
  provider: QuestionCandidateProvider,
  request: { story: StoryDefinition; sceneIds: string[]; requestedDomains: LiteracyDomain[] },
): Promise<QuestionBankQuestion[]> {
  const generated = await provider.generate(request)
  return generated.map((candidate) => normalizeCandidateQuestion(candidate))
}

export function questionHistoryForStory(profile: ExplorerProfile, storyId: string): StoryQuestionLearning {
  return profile.questionLearning[storyId] ?? emptyLearning()
}

export const QUESTION_REVIEW_BACKUP_KIND = 'tsum-question-review-backup-v1'
export const APPROVED_QUESTION_EXPORT_KIND = 'tsum-approved-questions-v1'

export function createQuestionReviewBackup(questions: QuestionBankQuestion[], auditHistory: QuestionReviewAuditRecord[]) {
  return { kind: QUESTION_REVIEW_BACKUP_KIND, schemaVersion: 1, exportedAt: new Date().toISOString(), questions, auditHistory }
}

export function createApprovedQuestionExport(questions: QuestionBankQuestion[]) {
  const approved = questions.filter((question) => (
    (question.reviewStatus === 'approved' || question.reviewStatus === 'published') && question.metadataReviewStatus === 'approved'
  ))
  return { kind: APPROVED_QUESTION_EXPORT_KIND, schemaVersion: 1, exportedAt: new Date().toISOString(), questions: approved }
}

// 파일 가져오기는 후보 추가, 승인본 병합, 전체 백업 복구를 구분하고 ID·스키마를 먼저 검사한다.
export function parseQuestionReviewImport(
  rawText: string,
  existingQuestions: QuestionBankQuestion[],
  stories: StoryDefinition[],
): QuestionReviewImportPayload {
  let parsed: unknown
  try { parsed = JSON.parse(rawText) } catch { throw new Error('JSON 파일 형식이 올바르지 않습니다.') }
  const envelope = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : undefined
  const isBackup = envelope?.kind === QUESTION_REVIEW_BACKUP_KIND
  const isApprovedExport = envelope?.kind === APPROVED_QUESTION_EXPORT_KIND
  if ((isBackup || isApprovedExport) && envelope?.schemaVersion !== 1) throw new Error('지원하지 않는 문제은행 파일 버전입니다.')
  const rawQuestions = Array.isArray(parsed) ? parsed : Array.isArray(envelope?.questions) ? envelope.questions : envelope ? [envelope] : undefined
  if (!Array.isArray(rawQuestions)) throw new Error('문항 배열 또는 문제은행 내보내기 파일이 필요합니다.')
  const questions = rawQuestions.map((record) => normalizeCandidateQuestion(record))
  const ids = questions.map((question) => question.questionId)
  if (new Set(ids).size !== ids.length) throw new Error('가져오기 파일 안에서 questionId가 중복됩니다.')
  const mode: QuestionReviewImportPayload['mode'] = isBackup ? 'backup' : isApprovedExport ? 'approved' : 'candidates'
  const storiesById = new Map(stories.map((story) => [story.id, story]))
  const existingById = new Map(existingQuestions.map((question) => [question.questionId, question]))
  for (let index = 0; index < questions.length; index += 1) {
    const original = questions[index]
    const existing = existingById.get(original.questionId)
    if (mode === 'candidates' && existing) throw new Error(`이미 등록된 ID입니다: ${original.questionId}`)
    if (existing && existing.storyId !== original.storyId) throw new Error(`다른 이야기에서 사용 중인 ID입니다: ${original.questionId}`)
    const versionCorrected = existing ? { ...original, storyVersion: existing.storyVersion } : original
    const question = mode === 'candidates'
      ? { ...versionCorrected, reviewStatus: 'review' as const, metadataReviewStatus: 'review' as const }
      : versionCorrected
    if (mode === 'approved' && !((question.reviewStatus === 'approved' || question.reviewStatus === 'published') && question.metadataReviewStatus === 'approved')) {
      throw new Error(`${question.questionId}: 승인 문항 내보내기에 검수 완료 문항이 아닌 항목이 있습니다.`)
    }
    const result = validateQuestionCandidate(question, storiesById.get(question.storyId), existingQuestions)
    if (result.errors.length) throw new Error(`${question.questionId}: ${result.errors.join(' ')}`)
    questions[index] = question
  }
  if (mode === 'backup') {
    const history = envelope?.auditHistory
    if (history !== undefined && !Array.isArray(history)) throw new Error('백업의 검수 이력 형식이 올바르지 않습니다.')
    const validActions = new Set<QuestionReviewAuditRecord['action']>(['saved', 'approved', 'rejected', 'imported', 'restored'])
    const validStatuses = new Set<QuestionReviewStatus>(['draft', 'review', 'approved', 'published', 'rejected'])
    if ((history as unknown[] | undefined)?.some((record) => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) return true
      const item = record as Partial<QuestionReviewAuditRecord>
      return typeof item.auditId !== 'string' || typeof item.questionId !== 'string' || !validActions.has(item.action as QuestionReviewAuditRecord['action']) || typeof item.changedAt !== 'string' || !Array.isArray(item.changedFields) || item.changedFields.some((field) => typeof field !== 'string') || !validStatuses.has(item.afterStatus as QuestionReviewStatus) || (item.beforeStatus !== undefined && !validStatuses.has(item.beforeStatus))
    })) throw new Error('백업의 검수 이력 항목을 확인해 주세요.')
    return { mode, questions, auditHistory: (history ?? []) as QuestionReviewAuditRecord[] }
  }
  return { mode, questions }
}
