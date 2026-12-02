export const theaterSpaces = {
  prologue: '프롤로그',
  lobby: '극장 로비',
  booking: '공연 예매소',
  stage: '동화 극장',
  practice: '연습실',
  archive: '기록실',
  notebook: '감독 수첩',
} as const

export type TheaterSpace = keyof typeof theaterSpaces
export type AssetLayer = 'background' | 'cast' | 'foreground' | 'light' | 'curtain'
export type AssetKind = 'background' | 'foreground' | 'character' | 'part' | 'expression' | 'curtain' | 'light' | 'poster' | 'frame' | 'prop' | 'icon' | 'font' | 'bgm' | 'effect' | 'voice'
export type AssetPoint = readonly [x: number, y: number]

export interface TheaterAsset {
  kind: AssetKind
  path?: string
  space?: TheaterSpace
  storyId?: string
  sceneId?: string
  characterId?: string
  state?: string
  alt?: string
  size?: readonly [width: number, height: number]
  position?: AssetPoint
  pivot?: AssetPoint
  layer?: AssetLayer
  fallbackId?: string
  status: 'temporary' | 'registered' | 'unregistered'
}

/** 화면 에셋의 안정 ID와 교체 정보. 원고·장면 그래프·문항과 별도로 관리한다. */
export const theaterAssets: Readonly<Record<string, TheaterAsset>> = {
  'booking.backdrop': { kind: 'background', path: 'images/theater/phase04/booking-v1.webp', space: 'booking', status: 'temporary' },
  'story.rabbit-and-turtle.poster': { kind: 'poster', path: 'images/stories/rabbit-and-turtle/stage/poster-v1.webp', storyId: 'rabbit-and-turtle', fallbackId: 'story.rabbit-turtle.poster', status: 'temporary' },
  'rabbit-turtle.forest': { kind: 'background', path: 'images/stories/rabbit-and-turtle/stage/forest-v1.webp', storyId: 'rabbit-and-turtle', status: 'temporary' },
  'rabbit-turtle.meadow': { kind: 'background', path: 'images/stories/rabbit-and-turtle/stage/meadow-v1.webp', storyId: 'rabbit-and-turtle', status: 'temporary' },
  'rabbit-turtle.rabbit': { kind: 'character', path: 'images/stories/rabbit-and-turtle/stage/rabbit-v1.webp', storyId: 'rabbit-and-turtle', status: 'temporary' },
  'rabbit-turtle.rabbit.sleep': { kind: 'expression', path: 'images/stories/rabbit-and-turtle/stage/rabbit-sleep-v1.webp', storyId: 'rabbit-and-turtle', status: 'temporary' },
  'rabbit-turtle.turtle': { kind: 'character', path: 'images/stories/rabbit-and-turtle/stage/turtle-v1.webp', storyId: 'rabbit-and-turtle', status: 'temporary' },
  'audio.booking': { kind: 'bgm', space: 'booking', status: 'unregistered' },
  'audio.booking.ticket': { kind: 'effect', status: 'unregistered' },
  'lobby.backdrop': { kind: 'background', path: 'images/theater/opening/lobby-v1.webp', size: [1672, 941], space: 'lobby', layer: 'background', status: 'temporary' },
  'opening.stage': { kind: 'background', path: 'images/theater/opening/stage-v1.webp', size: [1672, 941], space: 'prologue', layer: 'background', status: 'temporary' },
  'opening.rabbit': { kind: 'character', path: 'images/theater/opening/manager-v1.webp', size: [592, 720], characterId: 'guide.rabbit', pivot: [.5, .93], layer: 'cast', status: 'temporary' },
  'opening.logo': { kind: 'prop', space: 'prologue', status: 'unregistered' },
  'opening.envelope': { kind: 'prop', path: 'images/theater/opening/invitation-envelope.svg', size: [640, 390], space: 'prologue', status: 'temporary' },
  'opening.letter': { kind: 'prop', space: 'prologue', status: 'unregistered' },
  'opening.curtain.left': { kind: 'curtain', layer: 'curtain', status: 'unregistered' },
  'opening.curtain.right': { kind: 'curtain', layer: 'curtain', status: 'unregistered' },
  'opening.light': { kind: 'light', layer: 'light', space: 'prologue', status: 'unregistered' },
  'opening.ornament': { kind: 'foreground', layer: 'foreground', space: 'prologue', status: 'unregistered' },
  'lobby.practice': { kind: 'prop', space: 'practice', status: 'unregistered' },
  'lobby.entrance': { kind: 'prop', space: 'stage', status: 'unregistered' },
  'lobby.archive': { kind: 'prop', space: 'archive', status: 'unregistered' },
  'lobby.notebook': { kind: 'prop', space: 'notebook', status: 'unregistered' },
  'lobby.sign.practice': { kind: 'prop', space: 'practice', status: 'unregistered' },
  'lobby.sign.stage': { kind: 'prop', space: 'stage', status: 'unregistered' },
  'lobby.sign.archive': { kind: 'prop', space: 'archive', status: 'unregistered' },
  'lobby.sign.notebook': { kind: 'prop', space: 'notebook', status: 'unregistered' },
  'stage.backdrop': { kind: 'background', path: 'images/theater/stage-backdrop.svg', size: [1440, 1000], space: 'stage', layer: 'background', status: 'temporary' },
  'stage.curtain.left': { kind: 'curtain', path: 'images/theater/curtain-left.svg', layer: 'curtain', status: 'temporary' },
  'stage.curtain.right': { kind: 'curtain', path: 'images/theater/curtain-right.svg', layer: 'curtain', status: 'temporary' },
  'stage.daylight.backdrop': { kind: 'background', space: 'stage', layer: 'background', status: 'unregistered' },
  'stage.daylight.curtain.left': { kind: 'curtain', layer: 'curtain', status: 'unregistered' },
  'stage.daylight.curtain.right': { kind: 'curtain', layer: 'curtain', status: 'unregistered' },
  'stage.light': { kind: 'light', layer: 'light', position: [.5, .24], status: 'unregistered' },
  'guide.rabbit': { kind: 'character', characterId: 'guide.rabbit', pivot: [.5, .93], layer: 'cast', status: 'unregistered' },
  'prologue.curie': { kind: 'character', path: 'images/theater/curie-script.svg', space: 'prologue', layer: 'cast', status: 'temporary' },
  'guide.rabbit.ear-left': { kind: 'part', characterId: 'guide.rabbit', state: 'ear-left', layer: 'cast', status: 'unregistered' },
  'guide.rabbit.ear-right': { kind: 'part', characterId: 'guide.rabbit', state: 'ear-right', layer: 'cast', status: 'unregistered' },
  'guide.rabbit.blink': { kind: 'expression', characterId: 'guide.rabbit', state: 'blink', layer: 'cast', status: 'unregistered' },
  'guide.rabbit.welcome': { kind: 'expression', characterId: 'guide.rabbit', state: 'welcoming', fallbackId: 'opening.rabbit', status: 'unregistered' },
  'stage.foreground': { kind: 'foreground', space: 'stage', layer: 'foreground', status: 'unregistered' },
  'archive.frame': { kind: 'frame', space: 'archive', status: 'unregistered' },
  'icon.notebook': { kind: 'icon', space: 'notebook', status: 'unregistered' },
  'story.rabbit-turtle.poster': { kind: 'poster', path: 'images/theater/rabbit-turtle-poster.svg', storyId: 'rabbit-and-turtle', alt: '토끼와 거북이의 공연 포스터', status: 'temporary' },
  'story.rabbit-turtle.opening': { kind: 'background', path: 'images/stories/rabbit-and-turtle/s01.svg', storyId: 'rabbit-and-turtle', sceneId: 's01', layer: 'background', fallbackId: 'stage.backdrop', status: 'temporary' },
  'prologue.director-badge': { kind: 'prop', path: 'images/theater/director-badge.svg', space: 'prologue', status: 'temporary' },
  'font.korean': { kind: 'font', status: 'unregistered' },
  'audio.lobby': { kind: 'bgm', space: 'lobby', status: 'unregistered' },
  'audio.opening': { kind: 'bgm', space: 'prologue', status: 'unregistered' },
  'audio.opening.curtain': { kind: 'effect', status: 'unregistered' },
  'audio.opening.door': { kind: 'effect', status: 'unregistered' },
  'audio.opening.badge': { kind: 'effect', status: 'unregistered' },
  'audio.opening.welcome': { kind: 'voice', status: 'unregistered' },
  'audio.opening.appointment': { kind: 'voice', status: 'unregistered' },
  'audio.stage': { kind: 'bgm', space: 'stage', status: 'unregistered' },
  'audio.stage.applause': { kind: 'effect', space: 'stage', status: 'unregistered' },
  'audio.stage.finale': { kind: 'effect', space: 'stage', status: 'unregistered' },
  'audio.paper': { kind: 'effect', status: 'unregistered' },
  'audio.guide': { kind: 'voice', status: 'unregistered' },
}

export function resolveTheaterAsset(id: string, failed: ReadonlySet<string> = new Set(), catalog = theaterAssets) {
  const visited = new Set<string>()
  let key: string | undefined = id
  while (key && !visited.has(key)) {
    visited.add(key)
    const entry: TheaterAsset | undefined = catalog[key]
    if (entry?.path && !failed.has(key) && entry.status !== 'unregistered') return { id: key, ...entry, path: entry.path }
    key = entry?.fallbackId
  }
  return undefined
}

export function theaterAssetUrl(path: string): string {
  return path.startsWith('blob:') ? path : import.meta.env.BASE_URL + path.replace(/^\/+/, '')
}

export function getTheaterAudio(id: string, kind: 'bgm' | 'effect' | 'voice'): string | undefined {
  const asset = resolveTheaterAsset(id)
  return asset?.kind === kind ? theaterAssetUrl(asset.path) : undefined
}

export function getSpaceBgm(space: TheaterSpace): string | undefined {
  const id = Object.keys(theaterAssets).find((key) => theaterAssets[key].kind === 'bgm' && theaterAssets[key].space === space)
  return id ? getTheaterAudio(id, 'bgm') : undefined
}

