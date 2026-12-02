import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { combineQuestionBankSources, createApprovedQuestionExport, createQuestionReviewBackup, eligibleQuestionsForScene, findSimilarQuestions, knownQuestionSceneIds, mergeQuestionBank, normalizeLegacyQuestion, parseQuestionReviewImport, recordFirstQuestionAnswer, recordQuestionPresentation, selectQuestionsForScene, validateQuestionCandidate } from '../src/services/questionBank.ts'
import { defaultProfile, defaultStoryProgress, readQuestionReviewHistory, readStoredProfile, saveProfile, saveQuestionReviewHistory } from '../src/services/persistence.ts'

const story = {
  id: 'small-fable', version: '1.0.0', title: '작은 이야기', contentStatus: 'published', startSceneId: 'start',
  scenes: [
    { id: 'start', type: 'narration', title: '시작', paragraphs: ['시작'], assetId: 'a', nextSceneId: 'fork' },
    { id: 'fork', type: 'branch', title: '갈림길', paragraphs: ['선택'], assetId: 'b', branch: { prompt: '어느 길?', choices: [{ id: 'left', label: '왼쪽', targetSceneId: 'left-end' }, { id: 'right', label: '오른쪽', targetSceneId: 'right-end' }] } },
    { id: 'left-end', type: 'ending', title: '왼쪽 끝', paragraphs: ['끝'], assetId: 'c' },
    { id: 'right-end', type: 'ending', title: '오른쪽 끝', paragraphs: ['끝'], assetId: 'd' },
  ],
}

function question(id, overrides = {}) {
  return {
    id, questionId: id, questionVersion: '1.0.0', storyId: story.id, storyVersion: story.version,
    conceptId: `${story.id}:${id}`, variantGroupId: `${story.id}:${id}`, sceneId: 'fork', evidenceSceneIds: ['start'],
    skillType: '내용 이해', skillSubtype: '질문 목표', difficulty: '새싹길', responseType: 'multiple_choice',
    prompt: `${id} 질문`, choices: ['가', '나'], correctAnswerIndex: 0, explanation: '근거 설명',
    primaryAssessmentArea: null, supplementaryAssessmentAreas: [], storyComponents: [], evidenceType: null,
    acceptedAnswers: ['가'], branchConditions: [], generationSource: '테스트', reviewStatus: 'published', metadataReviewStatus: 'review',
    ...overrides,
  }
}

function emptyProfile() {
  return defaultProfile([{ id: story.id, contentStatus: 'published' }])
}

test('세 차례 진행에서 아직 만나지 않은 목표와 변형을 우선한다', () => {
  const pool = [
    question('q-a1', { conceptId: 'goal-a', variantGroupId: 'goal-a-v1' }),
    question('q-b', { conceptId: 'goal-b', variantGroupId: 'goal-b-v1' }),
    question('q-a2', { conceptId: 'goal-a', variantGroupId: 'goal-a-v2' }),
    question('q-c', { conceptId: 'goal-c', variantGroupId: 'goal-c-v1' }),
  ]
  let learning
  const chosen = []
  for (let run = 0; run < 4; run += 1) {
    const selected = selectQuestionsForScene(pool, learning)
    assert.equal(selected.length, 1)
    chosen.push(selected[0].questionId)
    const next = recordQuestionPresentation({ ...emptyProfile(), questionLearning: learning ? { [story.id]: learning } : {} }, story.id, selected)
    learning = next.questionLearning[story.id]
  }
  assert.deepEqual(new Set(chosen.slice(0, 3)).size, 3)
  assert.deepEqual(new Set(chosen.slice(0, 3).map((id) => pool.find((item) => item.questionId === id).conceptId)).size, 3)
  assert.equal(chosen[3], 'q-a2')
})

test('현재 분기와 맞지 않는 문항과 검수 대기 문항은 제외한다', () => {
  const rightOnly = question('right-only', { branchConditions: [{ branchSceneId: 'fork', choiceIds: ['right'] }] })
  const pending = question('pending', { reviewStatus: 'review' })
  const pool = [rightOnly, pending]
  assert.deepEqual(eligibleQuestionsForScene(story, pool, 'fork', '새싹길', ['start', 'fork'], [{ branchSceneId: 'fork', choiceId: 'left', selectedAt: '' }]), [])
  assert.deepEqual(eligibleQuestionsForScene(story, pool, 'fork', '새싹길', ['start', 'fork'], [{ branchSceneId: 'fork', choiceId: 'right', selectedAt: '' }]).map((item) => item.id), ['right-only'])
})

test('문항을 모두 만나면 첫 오답 개념을 복습 우선으로 선택한다', () => {
  const pool = [question('q1'), question('q2'), question('q3')]
  let profile = emptyProfile()
  profile = recordQuestionPresentation(profile, story.id, pool)
  profile = recordFirstQuestionAnswer(profile, story.id, pool[1], false)
  assert.equal(selectQuestionsForScene(pool, profile.questionLearning[story.id])[0].id, 'q2')
})

test('기존 문항 JSON은 변경하지 않고 새 데이터가 없어도 레거시 공개 문항을 쓴다', async () => {
  const source = await readFile(new URL('../content/stories/rabbit-and-turtle/questions.json', import.meta.url), 'utf8')
  const firstPrototypeSource = await readFile(new URL('../src/data/questions.json', import.meta.url), 'utf8')
  const legacy = JSON.parse(source)
  const firstPrototype = JSON.parse(firstPrototypeSource)
  const snapshot = structuredClone(legacy)
  const firstPrototypeSnapshot = structuredClone(firstPrototype)
  const normalized = normalizeLegacyQuestion(legacy[0], story)
  assert.deepEqual(legacy, snapshot)
  assert.deepEqual(firstPrototype, firstPrototypeSnapshot)
  assert.equal(normalized.reviewStatus, 'published')
  assert.equal(normalized.primaryAssessmentArea, null)
  const selected = selectQuestionsForScene([normalized], undefined)
  assert.equal(selected[0].id, legacy[0].id)
})

test('문항 데이터가 없는 동화는 빈 출제 목록으로 기존 장면 진행을 이어간다', () => {
  const available = eligibleQuestionsForScene(story, [], 'start', '새싹길', ['start'], [])
  assert.deepEqual(available, [])
  assert.deepEqual(selectQuestionsForScene(available, undefined), [])
  assert.equal(story.scenes.find((scene) => scene.id === 'start').nextSceneId, 'fork')
})

test('표현이 달라져도 핵심 어휘가 겹치는 후보를 유사 문항으로 알린다', () => {
  const candidate = question('similar-new', { prompt: '토끼는 왜 나무 그늘에서 쉬기로 했나요?' })
  const existing = question('similar-old', { prompt: '토끼가 나무 그늘에서 쉬게 된 까닭은 무엇인가요?' })
  assert.equal(findSimilarQuestions(candidate, [existing])[0]?.questionId, existing.questionId)
})

test('새로고침 뒤에도 익명 문항 학습 이력을 복구한다', () => {
  const values = new Map()
  globalThis.window = { localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) } }
  const profile = recordQuestionPresentation(emptyProfile(), story.id, [question('persisted')])
  saveProfile(profile)
  const restored = readStoredProfile([{ id: story.id, contentStatus: 'published' }])
  assert.deepEqual(restored.questionLearning[story.id].presentedQuestionIds, ['persisted'])
  assert.deepEqual(restored.questionLearning[story.id].presentedConceptIds, [`${story.id}:persisted`])
  delete globalThis.window
})

async function rabbitData() {
  const [storyText, questionText] = await Promise.all([
    readFile(new URL('../content/stories/rabbit-and-turtle/story.json', import.meta.url), 'utf8'),
    readFile(new URL('../content/stories/rabbit-and-turtle/questions.json', import.meta.url), 'utf8'),
  ])
  return { story: JSON.parse(storyText), questions: JSON.parse(questionText) }
}

test('Q012의 questionVersion은 유지하고 storyVersion은 현행 동화 버전으로 정규화한다', async () => {
  const { story: rabbit, questions } = await rabbitData()
  const original = questions.find((item) => item.id === 'Q012')
  const normalized = normalizeLegacyQuestion(original, rabbit)
  assert.equal(rabbit.version, '2.0.0')
  assert.equal(normalized.questionVersion, '1.0.0')
  assert.equal(normalized.storyVersion, '2.0.0')
  const staleSavedOverride = { ...normalized, questionVersion: '1.0.0', storyVersion: '1.0.0', prompt: 'local override' }
  const merged = mergeQuestionBank([normalized], [staleSavedOverride])
  assert.equal(merged[0].questionVersion, '1.0.0')
  assert.equal(merged[0].storyVersion, '2.0.0')
  assert.equal(merged[0].prompt, 'local override')
})

test('Q013은 A 결말을 본 뒤 B 결말에서 열리고 반대 순서도 같다', async () => {
  const { story: rabbit, questions } = await rabbitData()
  const compare = normalizeLegacyQuestion(questions.find((item) => item.id === 'Q013'), rabbit)
  const canAsk = (currentEnding, previousEndings) => eligibleQuestionsForScene(
    rabbit, [compare], currentEnding, '별빛길', knownQuestionSceneIds([currentEnding], previousEndings), [],
  ).some((item) => item.id === 'Q013')
  assert.equal(canAsk('S07-A', []), false)
  assert.equal(canAsk('S07-B', ['S07-A']), true)
  assert.equal(canAsk('S07-B', []), false)
  assert.equal(canAsk('S07-A', ['S07-B']), true)
})

test('같은 결말만 반복해서는 Q013이 열리지 않는다', async () => {
  const { story: rabbit, questions } = await rabbitData()
  const compare = normalizeLegacyQuestion(questions.find((item) => item.id === 'Q013'), rabbit)
  for (const ending of ['S07-A', 'S07-B']) {
    const known = knownQuestionSceneIds([ending], [ending])
    assert.equal(eligibleQuestionsForScene(rabbit, [compare], ending, '별빛길', known, []).length, 0)
  }
})

test('새로고침 뒤 누적 결말 기록을 복원해 Q013을 출제한다', async () => {
  const { story: rabbit, questions } = await rabbitData()
  const compare = normalizeLegacyQuestion(questions.find((item) => item.id === 'Q013'), rabbit)
  const values = new Map()
  globalThis.window = { localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) } }
  try {
    const profile = defaultProfile([{ id: rabbit.id, contentStatus: 'published' }])
    profile.stories[rabbit.id] = { ...defaultStoryProgress(), foundEndingIds: ['S07-A'] }
    saveProfile(profile)
    const restored = readStoredProfile([{ id: rabbit.id, contentStatus: 'published' }])
    const known = knownQuestionSceneIds(['S07-B'], restored.stories[rabbit.id].foundEndingIds)
    assert.deepEqual(restored.stories[rabbit.id].foundEndingIds, ['S07-A'])
    assert.deepEqual(eligibleQuestionsForScene(rabbit, [compare], 'S07-B', '별빛길', known, []).map((item) => item.id), ['Q013'])
  } finally {
    delete globalThis.window
  }
})

test('승인 전 검수 분류가 비어 있으면 오류이고 검수 데이터는 내보내기와 복원된다', () => {
  const approvedQuestion = question('approved-export', {
    reviewStatus: 'approved', metadataReviewStatus: 'approved', primaryAssessmentArea: '사실 확인',
    storyComponents: ['행동'], evidenceType: '명시적',
  })
  const unclassified = { ...approvedQuestion, primaryAssessmentArea: null, storyComponents: [], evidenceType: null, metadataReviewStatus: 'review' }
  assert.ok(validateQuestionCandidate(unclassified, story, []).errors.some((error) => error.includes('주 평가 영역')))
  const approvedFile = createApprovedQuestionExport([approvedQuestion])
  assert.equal(approvedFile.questions.length, 1)
  const importedApproved = parseQuestionReviewImport(JSON.stringify(approvedFile), [], [story])
  assert.equal(importedApproved.mode, 'approved')
  assert.equal(importedApproved.questions[0].questionId, 'approved-export')
  const auditHistory = [{ auditId: 'audit-1', questionId: 'approved-export', action: 'approved', changedAt: '2026-11-24T00:00:00.000Z', afterStatus: 'approved', changedFields: ['reviewStatus'] }]
  const backup = createQuestionReviewBackup([approvedQuestion], auditHistory)
  const restored = parseQuestionReviewImport(JSON.stringify(backup), [approvedQuestion], [story])
  assert.equal(restored.mode, 'backup')
  assert.deepEqual(restored.auditHistory, auditHistory)
  assert.deepEqual(restored.questions, [approvedQuestion])
})

test('후보 가져오기는 단일 객체를 지원하고 중복 ID는 거부한다', () => {
  const candidate = question('new-candidate', { reviewStatus: 'approved', metadataReviewStatus: 'approved' })
  const imported = parseQuestionReviewImport(JSON.stringify(candidate), [], [story])
  assert.equal(imported.mode, 'candidates')
  assert.equal(imported.questions[0].reviewStatus, 'review')
  assert.equal(imported.questions[0].metadataReviewStatus, 'review')
  assert.throws(() => parseQuestionReviewImport(JSON.stringify([candidate, candidate]), [], [story]), /중복/)
  assert.throws(() => parseQuestionReviewImport(JSON.stringify(candidate), [candidate], [story]), /이미 등록된 ID/)
})

test('동일 우선순위에서는 기존 운영 문항을 신규 승인 문항보다 먼저 제시한다', () => {
  const existing = question('existing-live', { generationSource: '기존 공개 문항', reviewStatus: 'published' })
  const approved = question('new-approved', { reviewStatus: 'approved', metadataReviewStatus: 'approved', primaryAssessmentArea: '사실 확인', storyComponents: ['행동'], evidenceType: '명시적' })
  assert.equal(selectQuestionsForScene([approved, existing], undefined)[0].questionId, existing.questionId)
  const learnedExisting = recordQuestionPresentation(emptyProfile(), story.id, [existing])
  assert.equal(selectQuestionsForScene([approved, existing], learnedExisting.questionLearning[story.id])[0].questionId, approved.questionId)
})

test('정적 데이터에 ID가 겹치면 운영 문항이 새 후보보다 우선하고 한 번만 등록된다', () => {
  const operating = question('same-id', { prompt: '운영 원문', generationSource: '기존 공개 문항', reviewStatus: 'published' })
  const staticCandidate = question('same-id', { prompt: '새 후보 원문', reviewStatus: 'review' })
  const combined = combineQuestionBankSources([operating], [staticCandidate, question('new-id')])
  assert.equal(combined.length, 2)
  assert.equal(combined.find((item) => item.questionId === 'same-id').prompt, '운영 원문')
})

test('문항 검수 이력은 새로고침 후 복원되고 최근 500개를 유지한다', () => {
  const values = new Map()
  globalThis.window = { localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) } }
  try {
    const history = Array.from({ length: 503 }, (_, index) => ({
      auditId: `audit-${index}`, questionId: `Q${index}`, action: 'saved', changedAt: '2026-11-24T00:00:00.000Z', afterStatus: 'review', changedFields: [],
    }))
    saveQuestionReviewHistory(history)
    const restored = readQuestionReviewHistory()
    assert.equal(restored.length, 500)
    assert.equal(restored[0].auditId, 'audit-3')
    assert.equal(restored.at(-1).auditId, 'audit-502')
  } finally {
    delete globalThis.window
  }
})
