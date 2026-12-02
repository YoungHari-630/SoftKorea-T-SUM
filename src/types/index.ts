// 이야기와 질문 데이터가 늘어나도 공통 실행기가 사용할 수 있는 형식이다.
export type SceneType = 'narration' | 'branch' | 'ending'
export type ContentStatus = 'draft' | 'review' | 'approved' | 'published'
export type ReadingMode = 'listen' | 'read' | 'together'
export type QuestionLevel = '새싹길' | '꽃잎길' | '별빛길'
export type ResponseType = 'multiple_choice' | 'open_ended'
export type LiteracyDomain = '사실 확인' | '어휘·표현' | '사건 연결' | '추론·예측' | '평가·적용'
export type StoryComponent = '인물' | '배경' | '행동' | '감정' | '인과관계' | '결과·해결' | '예측'
export type EvidenceType = '명시적' | '함축적'
export type QuestionReviewStatus = 'draft' | 'review' | 'approved' | 'published' | 'rejected'
export type QuestionReviewAction = 'saved' | 'approved' | 'rejected' | 'imported' | 'restored'
export type SessionPhase = 'story' | 'quiz' | 'branch' | 'result'
export type ScreenName = 'prologue' | 'lobby' | 'library' | 'detail' | 'setup' | 'session' | 'question-review' | 'learning-record'

export interface BranchCondition {
  branchSceneId: string
  choiceIds: string[]
}

export interface StoryChoice {
  id: string
  label: string
  description?: string
  targetSceneId: string
}

export interface StoryScene {
  id: string
  type: SceneType
  title: string
  paragraphs: string[]
  assetId: string
  nextSceneId?: string
  branch?: { prompt: string; choices: StoryChoice[] }
  endingKind?: 'original' | 'creative'
}

export interface StoryDefinition {
  id: string
  version: string
  title: string
  introduction: string
  originalSource: string
  adaptationNotes: string
  contentStatus: ContentStatus
  targetGrades: number[]
  recommendedLevel: QuestionLevel
  estimatedMinutes: number
  startSceneId: string
  scenes: StoryScene[]
}

export interface StoryAsset {
  assetId: string
  sceneId: string
  imagePath: string
  altText: string
  assetStatus: 'temporary' | 'approved'
  attribution: string
  audioTracks?: StoryAudioTrack[]
}

// 미리 만들어 둔 장면 음성 파일이며, 브라우저 TTS와 구별해 제공자와 원고 버전을 기록한다.
export interface StoryAudioTrack {
  voiceId: string
  voiceName: string
  language: string
  provider: 'python-open-source' | 'azure-speech'
  audioPath: string
  format: 'mp3' | 'wav'
  storyVersion: string
  sceneTextSha256: string
  status: 'draft' | 'approved'
  previewAudioPath?: string
  previewText?: string
}

export interface StoryQuestion {
  id: string
  questionVersion: string
  storyId: string
  sceneId: string
  presentAtSceneIds?: string[]
  requiresEndingIds?: string[]
  evidenceSceneIds: string[]
  skillType: string
  skillSubtype: string
  difficulty: QuestionLevel
  responseType: ResponseType
  prompt: string
  choices?: string[]
  correctAnswerIndex?: number
  explanation?: string
  evidenceText?: string
  passage?: string[]
  feedback?: { acknowledgement: string; evidencePrompt: string; followUpPrompt?: string }
  writingHelp?: { keywords: string[]; sentenceStarter: string; freeWritePrompt: string }
  questionId?: string
  conceptId?: string
  variantGroupId?: string
  storyVersion?: string
  primaryAssessmentArea?: LiteracyDomain | null
  supplementaryAssessmentAreas?: LiteracyDomain[]
  storyComponents?: StoryComponent[]
  evidenceType?: EvidenceType | null
  acceptedAnswers?: string[]
  branchConditions?: BranchCondition[]
  generationSource?: string
  reviewStatus?: QuestionReviewStatus
  metadataReviewStatus?: 'review' | 'approved'
}

// 정규화된 문제은행 문항은 레거시 화면 필드와 새 다차원 메타데이터를 함께 가진다.
export interface QuestionBankQuestion extends StoryQuestion {
  questionId: string
  conceptId: string
  variantGroupId: string
  storyVersion: string
  primaryAssessmentArea: LiteracyDomain | null
  supplementaryAssessmentAreas: LiteracyDomain[]
  storyComponents: StoryComponent[]
  evidenceType: EvidenceType | null
  acceptedAnswers: string[]
  branchConditions: BranchCondition[]
  generationSource: string
  reviewStatus: QuestionReviewStatus
  metadataReviewStatus: 'review' | 'approved'
}

export interface QuestionReviewAuditRecord {
  auditId: string
  questionId: string
  action: QuestionReviewAction
  changedAt: string
  beforeStatus?: QuestionReviewStatus
  afterStatus: QuestionReviewStatus
  changedFields: string[]
}

export interface QuestionReviewImportPayload {
  mode: 'candidates' | 'approved' | 'backup'
  questions: QuestionBankQuestion[]
  auditHistory?: QuestionReviewAuditRecord[]
}

export interface ConceptLearningRecord {
  presentedCount: number
  firstCorrectCount: number
  firstIncorrectCount: number
  lastPresentedAt: string
  needsReview: boolean
}

export interface StoryQuestionLearning {
  presentedQuestionIds: string[]
  presentedConceptIds: string[]
  presentedVariantGroupIds: string[]
  conceptRecords: Record<string, ConceptLearningRecord>
  recentAssessmentAreas: LiteracyDomain[]
  completedRunCount: number
}

export interface StoryCatalogEntry {
  id: string
  title: string
  introduction: string
  contentStatus: ContentStatus
  targetGrades: number[]
  estimatedMinutes: number
  storyPath?: string
  originalSource?: string
}

export interface AnswerRecord {
  selectedAnswer: number | null
  isCorrect: boolean | null
  attemptCount: number
  hintUsed: boolean
  lastSelectedAnswer?: number | null
}

export interface OpenResponseRecord {
  responseType: 'handwriting' | 'speech' | 'assisted'
  text?: string
  handwritingRef?: string
  handwritingSaved?: boolean
  completed: boolean
  editCount: number
  hintUsed: boolean
  hintLevel?: 'keyword' | 'starter' | 'free'
  speechConfirmed?: boolean
  ocrStatus?: 'not-connected' | 'recognized' | 'needs-review'
  ocrText?: string
  ocrConfirmed?: boolean
  updatedAt: string
}

export interface PathChoiceRecord {
  branchSceneId: string
  choiceId: string
  selectedAt: string
}

export interface LearningSession {
  schemaVersion: 2
  sessionId: string
  storyId: string
  storyVersion: string
  phase: SessionPhase
  sceneId: string
  questionLevel: QuestionLevel
  readingMode: ReadingMode
  speechRate: number
  questionIds: string[]
  questionIndex: number
  presentedQuestionIds: string[]
  branchHistory: PathChoiceRecord[]
  visitedSceneIds: string[]
  answers: Record<string, AnswerRecord>
  openResponses: Record<string, OpenResponseRecord>
  isDemo: boolean
  isReexploration: boolean
  completed: boolean
  startedAt: string
  completedAt?: string
  reachedEndingId?: string
  newEndingFound?: boolean
  keyAwardedThisRun?: boolean
}

export interface StoryProgress {
  completed: boolean
  keyAwarded: boolean
  foundEndingIds: string[]
  paths: string[]
}

export interface ExplorerProfile {
  schemaVersion: 3
  keys: number
  unlockedStoryIds: string[]
  stories: Record<string, StoryProgress>
  questionLearning: Record<string, StoryQuestionLearning>
  migratedLegacy: boolean
}
