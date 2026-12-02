/** 타이틀과 프롤로그 대사는 동화 원고와 분리해 교체한다. */
export const openingScript = {
  title: '이야기 탐험대',
  subtitle: '마법의 동화 극장',
  invitation: '오늘의 특별한 손님에게',
  letter: '마법의 동화 극장에 놀러 오세요. 이곳에선 종이 인형이 살아 움직여요. 오늘의 공연을 함께 만들어 줄 감독님으로 당신을 초대해요!',
  welcome: '어서 오세요, 기다리고 있었어요! 저는 이 극장의 지배인이에요. 어떤 이야기가 펼쳐질지 함께 보러 갈까요?',
  appointment: '축하해요! 오늘부터 이 극장의 어린이 감독님이에요.',
  lobbyHelp: '가운데 막을 열면 동화를 고를 수 있어요. 읽던 이야기가 있다면 이어 읽을 수도 있어요.',
} as const

/** 배경 원본의 비율 좌표로 버튼과 카메라의 초점을 함께 관리한다. */
export const lobbyDestinations = [
  { id: 'practice', title: '감독님의 연습실', art: 'lobby.practice', position: [.212, .54], target: [.22, .52], size: [.19, .49], description: '대본을 살펴보고 이야기 연습을 하는 곳이에요. 연습실은 아직 준비 중이에요.' },
  { id: 'stage', title: '동화 극장', art: 'lobby.entrance', position: [.50, .53], target: [.50, .51], size: [.25, .6], description: '' },
  { id: 'archive', title: '공연 기록실', art: 'lobby.archive', position: [.787, .54], target: [.78, .52], size: [.19, .49], description: '공연 포스터와 발견한 결말을 살펴볼 곳이에요. 기록실은 아직 준비 중이에요.' },
  { id: 'notebook', title: '감독 수첩', art: 'lobby.notebook', position: [.86, .89], target: [.85, .85], size: [.17, .18], description: '공연을 준비하며 살펴볼 나만의 수첩이에요. 수첩 속 기능은 아직 준비 중이에요.' },
] as const

export type LobbyDestination = typeof lobbyDestinations[number]['id']
