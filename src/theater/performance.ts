import type { StoryScene } from '../types'

export type StageDepth = 'sky' | 'far' | 'middle' | 'prop' | 'cast' | 'foreground'
export type PuppetPose = 'stand' | 'run' | 'walk' | 'rest'
export interface StagePiece {
  assetId: string
  depth: StageDepth
  position?: readonly [x: number, y: number]
  height?: number
  actor?: string
  pose?: PuppetPose
  face?: 'left' | 'right'
  label?: string
}
export interface BranchPreview { backdrop: string; cast: StagePiece[] }
interface Direction {
  pieces: StagePiece[]
  cues?: Readonly<Record<number, StagePiece[]>>
  speakers?: Readonly<Record<number, { actor: string; label: string; portraitId?: string }>>
  light?: 'sun' | 'shade' | 'finale'
}

const forest: StagePiece = { assetId: 'rabbit-turtle.forest', depth: 'middle' }
const meadow: StagePiece = { assetId: 'rabbit-turtle.meadow', depth: 'middle' }
const rabbitLine = { actor: 'rabbit', label: '토끼', portraitId: 'rabbit-turtle.rabbit' }
const turtleLine = { actor: 'turtle', label: '거북이', portraitId: 'rabbit-turtle.turtle' }

function rabbit(x: number, pose: PuppetPose = 'stand', face: StagePiece['face'] = 'right'): StagePiece {
  return { assetId: pose === 'rest' ? 'rabbit-turtle.rabbit.sleep' : 'rabbit-turtle.rabbit', depth: 'cast', position: [x, .90], height: pose === 'rest' ? .32 : .66, actor: 'rabbit', label: '토끼', pose, face }
}

function turtle(x: number, pose: PuppetPose = 'stand', face: StagePiece['face'] = 'right'): StagePiece {
  return { assetId: 'rabbit-turtle.turtle', depth: 'cast', position: [x, .92], height: .42, actor: 'turtle', label: '거북이', pose, face }
}

// 동화 원고와 별도로 장면의 소품·인물·발화자만 지시한다. 숫자 키는 원고의 문단 순서다.
const directions: Readonly<Record<string, Readonly<Record<string, Direction>>>> = {
  'rabbit-and-turtle@2.0.0': {
    S01: { pieces: [forest, rabbit(.39), turtle(.62, 'stand', 'left')], light: 'sun' },
    S02: { pieces: [forest, rabbit(.49), turtle(.35)], speakers: { 1: rabbitLine }, light: 'sun' },
    S03: { pieces: [forest, rabbit(.71, 'run'), turtle(.34, 'walk')], light: 'sun' },
    S04: { pieces: [forest, rabbit(.77, 'rest')], cues: { 0: [forest, rabbit(.76, 'stand', 'left')], 3: [forest, rabbit(.77, 'rest')] }, speakers: { 1: rabbitLine }, light: 'shade' },
    S05: { pieces: [forest, rabbit(.76, 'rest'), turtle(.55)], speakers: { 3: turtleLine }, light: 'shade' },
    'S06-A': { pieces: [meadow, turtle(.68, 'walk')], light: 'sun' },
    'S06-B': { pieces: [forest, rabbit(.62, 'stand', 'left'), turtle(.43)], speakers: { 1: turtleLine }, light: 'shade' },
    'S07-A': { pieces: [meadow, rabbit(.39), turtle(.63, 'stand', 'left')], light: 'finale' },
    'S07-B': { pieces: [meadow, rabbit(.53), turtle(.69)], light: 'finale' },
  },
}

// 갈림길의 행동 자체만 그린다. 이후 장면의 결승선과 결말 삽화는 카드에 연결하지 않는다.
const branchPreviews: Readonly<Record<string, Readonly<Record<string, BranchPreview>>>> = {
  'rabbit-and-turtle@2.0.0/S05': {
    'keep-going': { backdrop: forest.assetId, cast: [rabbit(.28, 'rest'), turtle(.67, 'walk')] },
    'wake-friend': { backdrop: forest.assetId, cast: [rabbit(.65, 'rest'), turtle(.41)] },
  },
}

const company: Readonly<Record<string, StagePiece[]>> = {
  'rabbit-and-turtle@2.0.0': [rabbit(.39), turtle(.63, 'stand', 'left')],
}

export function getBranchPreview(storyId: string, version: string, sceneId: string, choiceId: string) {
  return branchPreviews[storyId + '@' + version + '/' + sceneId]?.[choiceId]
}

export function getCurtainCast(storyId: string, version: string) {
  return company[storyId + '@' + version]
}

export const performanceTiming = { lineMs: 48, shiftMs: 520, arriveMs: 550, bowMs: 1050, closeMs: 640, repeatMs: .67 } as const

export function getStageDirection(storyId: string, version: string, sceneId: string) {
  return directions[storyId + '@' + version]?.[sceneId]
}

export function getScriptLines(scene: StoryScene, direction?: Direction) {
  return scene.paragraphs.map((text, index) => ({
    id: scene.id + '-' + index,
    text,
    speaker: direction?.speakers?.[index],
  }))
}

