/** 프롤로그 대사와 장면 순서를 화면·애니메이션 코드와 분리한다. */
export type PrologueStep = 'welcome' | 'curie' | 'appointment' | 'tutorial' | 'performance'
export type CurieMood = 'waiting' | 'welcoming' | 'surprised' | 'explaining' | 'excited'
export type CuriePlacement = 'peek' | 'center' | 'side'

export interface PrologueSceneScript {
  step: PrologueStep
  sceneNumber: number
  title: string
  lines: string[]
  curieMood?: CurieMood
  curiePlacement?: CuriePlacement
}

export const PROLOGUE_STEPS: PrologueStep[] = ['welcome', 'curie', 'appointment', 'tutorial', 'performance']

export const PROLOGUE_SCRIPT: Record<PrologueStep, PrologueSceneScript> = {
  welcome: {
    step: 'welcome', sceneNumber: 1, title: '동화극장에 오신 걸 환영해요', lines: [],
  },
  curie: {
    step: 'curie', sceneNumber: 2, title: '조력자 큐리의 등장',
    lines: ['어라? 누가 오셨나 봐요!', '와! 드디어 오셨군요! 새로운 감독님을 기다리고 있었어요!'],
    curieMood: 'surprised', curiePlacement: 'peek',
  },
  appointment: {
    step: 'appointment', sceneNumber: 3, title: '감독 임명식',
    lines: ['이곳은 신기한 동화들이 살아 움직이는 극장이에요.', '오늘부터 감독님이 이곳의 공연을 이끌어 주실 거예요!'],
    curieMood: 'explaining', curiePlacement: 'side',
  },
  tutorial: {
    step: 'tutorial', sceneNumber: 4, title: '큐리와 함께 연습해요',
    lines: ['저는 감독님의 조수, 큐리예요!', '배우들이 도움이 필요할 때는 제가 알려드릴게요!', '어려운 문제가 나오면 저를 눌러 주세요. 함께 대본을 살펴봐요!'],
    curieMood: 'explaining', curiePlacement: 'center',
  },
  performance: {
    step: 'performance', sceneNumber: 5, title: '첫 번째 공연',
    lines: ['앗! 벌써 첫 번째 공연 시간이네요!', '오늘은 빠른 토끼와 느리지만 성실한 거북이의 이야기예요!', '감독님, 멋진 공연을 함께 만들어 봐요!'],
    curieMood: 'excited', curiePlacement: 'side',
  },
}

/** 장면별 인물 배치와 기분은 에셋을 바꿔도 재사용할 수 있는 설정값이다. */
export const PROLOGUE_CHARACTER_LAYOUT: Record<PrologueStep, { placement: CuriePlacement; mood: CurieMood }> = {
  welcome: { placement: 'peek', mood: 'welcoming' },
  curie: { placement: 'peek', mood: 'surprised' },
  appointment: { placement: 'side', mood: 'explaining' },
  tutorial: { placement: 'center', mood: 'explaining' },
  performance: { placement: 'side', mood: 'excited' },
}
