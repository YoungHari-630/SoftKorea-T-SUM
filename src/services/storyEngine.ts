import type { QuestionLevel, StoryAsset, StoryDefinition, StoryQuestion, StoryScene } from '../types'

const LEVEL_ORDER: QuestionLevel[] = ['새싹길', '꽃잎길', '별빛길']

// 동화가 정한 순서와 장면 유형을 읽어 어떤 질문과 다음 장면을 보여줄지 결정한다.
export function questionsForScene(
  story: StoryDefinition,
  questions: StoryQuestion[],
  sceneId: string,
  level: QuestionLevel,
  knownSceneIds?: string[],
  branchHistory: Array<{ branchSceneId: string; choiceId: string }> = [],
): StoryQuestion[] {
  const allowedLevel = LEVEL_ORDER.indexOf(level)
  const knownScenes = knownSceneIds ? new Set(knownSceneIds) : undefined
  const chosenBranches = new Map(branchHistory.map((choice) => [choice.branchSceneId, choice.choiceId]))
  return questions.filter((question) => (
    question.storyId === story.id &&
    (!question.storyVersion || question.storyVersion === story.version) &&
    (!question.reviewStatus || question.reviewStatus === 'approved' || question.reviewStatus === 'published') &&
    (question.presentAtSceneIds ?? [question.sceneId]).includes(sceneId) &&
    LEVEL_ORDER.indexOf(question.difficulty) <= allowedLevel &&
    (!knownScenes || (question.evidenceSceneIds ?? []).every((evidenceId) => knownScenes.has(evidenceId))) &&
    (question.requiresEndingIds ?? []).every((endingId) => knownScenes?.has(endingId) ?? false) &&
    (question.branchConditions ?? []).every((condition) => condition.choiceIds.includes(chosenBranches.get(condition.branchSceneId) ?? ''))
  ))
}

export function findScene(story: StoryDefinition, sceneId: string): StoryScene | undefined {
  return story.scenes.find((scene) => scene.id === sceneId)
}

// 결말 수는 중복된 숫자 필드가 아니라 실제 ending 장면에서 계산한다.
export function endingSceneIds(story: StoryDefinition): string[] {
  return story.scenes.filter((scene) => scene.type === 'ending').map((scene) => scene.id)
}

export function findAsset(assets: StoryAsset[], sceneId: string): StoryAsset | undefined {
  return assets.find((asset) => asset.sceneId === sceneId)
}

// 이야기 장면의 데이터 연결을 따라가므로 특정 동화 ID에 실행 로직이 묶이지 않는다.
export function nextSceneIds(scene: StoryScene): string[] {
  if (scene.type === 'branch') return scene.branch?.choices.map((choice) => choice.targetSceneId) ?? []
  return scene.nextSceneId ? [scene.nextSceneId] : []
}

export function reachableSceneIds(story: StoryDefinition): string[] {
  const byId = new Map(story.scenes.map((scene) => [scene.id, scene]))
  const seen = new Set<string>()
  const queue = [story.startSceneId]
  while (queue.length) {
    const id = queue.shift()!
    if (seen.has(id)) continue
    seen.add(id)
    const scene = byId.get(id)
    if (scene) queue.push(...nextSceneIds(scene))
  }
  return [...seen]
}

// 승인되었고, 장면과 이미지 정의가 모두 들어 있는 동화만 실행할 수 있다.
export function isPlayableStory(story?: StoryDefinition, catalogStatus?: string): story is StoryDefinition {
  return Boolean(story && story.contentStatus === 'published' && catalogStatus === 'published' && story.scenes.length > 0)
}
