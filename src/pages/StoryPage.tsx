import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { type OpeningSound } from '../components/OpeningControls'
import TTSControls from '../components/TTSControls'
import { Typewriter } from '../theater/motion'
import { getScriptLines, getStageDirection } from '../theater/performance'
import { TheaterButton, TheaterImage } from '../theater/ui'
import type { LearningSession, StoryAsset, StoryDefinition, StoryScene } from '../types'

interface StoryPageProps {
  session: LearningSession
  story: StoryDefinition
  scene: StoryScene
  asset?: StoryAsset
  storyAssets: StoryAsset[]
  sound: OpeningSound
  browserVoiceURI: string | null
  audioVoiceId: string | null
  sceneNumber: number
  sceneTotal: number
  questionCount: number
  pending: boolean
  reviewing?: boolean
  onPart: (index: number) => void
  onPrevious: () => void
  onContinue: () => void
  onRateChange: (rate: number) => void
  onBrowserVoiceChange: (voiceURI: string | null) => void
  onAudioVoiceChange: (voiceId: string | null) => void
}

/** 원고 전체를 황색 대본 위에 펼치고, 현재 대사의 인형만 무대에서 짧게 움직인다. */
export default function StoryPage({ session, story, scene, asset, storyAssets, sound, browserVoiceURI, audioVoiceId, sceneNumber, sceneTotal, questionCount, pending, reviewing, onPart, onPrevious, onContinue, onRateChange, onBrowserVoiceChange, onAudioVoiceChange }: StoryPageProps) {
  const [instant, setInstant] = useState(false)
  const lines = useMemo(() => getScriptLines(scene, getStageDirection(story.id, story.version, scene.id)), [scene, story.id, story.version])
  const parts = useMemo(() => lines.map((line) => ({
    id: line.id, text: line.text, block: true, label: line.speaker?.label ?? '내레이션',
    portrait: line.speaker && <span className="script-portrait" data-speaker={line.speaker.actor} aria-hidden="true">
      {line.speaker.portraitId && <TheaterImage assetId={line.speaker.portraitId} />}
    </span>,
  })), [lines])
  const continueLabel = reviewing ? '진행 중인 문제로 돌아가기' : scene.type === 'branch' ? questionCount ? '문제 풀고 선택하기' : '이야기 선택하기' : scene.type === 'ending' ? questionCount ? '생각 정리하기' : '공연 마치기' : questionCount > 0 ? '문제 만나기' : '다음 장면'

  return <main className="performance-reading">
    <div className="performance-stage-head">
      <div className="performance-scene"><h1 data-performance-heading>{scene.title}</h1><span>장면 {sceneNumber} / {sceneTotal}</span></div>
    </div>
    <section className="performance-script" aria-label="이야기 대본">
      <header className="performance-script-head">
        <strong><BookOpen aria-hidden="true" /> 이야기 대본</strong>
        <div>
          <TheaterButton selected={instant} onClick={() => setInstant(true)}>전체 문장 보기</TheaterButton>
          <TTSControls text={scene.paragraphs.join(' ')} sceneId={scene.id} storyVersion={story.version} rate={session.speechRate} browserVoiceURI={browserVoiceURI} audioVoiceId={audioVoiceId} sceneAsset={asset} storyAssets={storyAssets} autoRead={!reviewing && session.readingMode !== 'read'} sound={sound} pending={pending} onRateChange={onRateChange} onBrowserVoiceChange={onBrowserVoiceChange} onAudioVoiceChange={onAudioVoiceChange} />
        </div>
      </header>
      <div className="performance-script-text" tabIndex={0} aria-label="대본 본문"><Typewriter parts={parts} instant={instant || reviewing} onPartChange={onPart} />
        {scene.type === 'ending' && <small className="performance-ending-kind">{scene.endingKind === 'original' ? '전해 내려오는 우화의 결말' : '원전을 바탕으로 상상한 결말'}</small>}
      </div>
    </section>
    <nav className="performance-next" aria-label="이야기 진행">
      {!reviewing && <TheaterButton busy={pending} onClick={onPrevious}><ArrowLeft aria-hidden="true" /> 이전 이야기</TheaterButton>}
      <TheaterButton tone="ticket" busy={pending} onClick={onContinue}>{continueLabel} <ArrowRight aria-hidden="true" /></TheaterButton>
    </nav>
  </main>
}

