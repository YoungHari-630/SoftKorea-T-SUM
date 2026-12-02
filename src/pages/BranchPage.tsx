import { useState } from 'react'
import { ArrowRight, Clapperboard, Signpost } from 'lucide-react'
import { PuppetPiece } from '../components/PerformanceFrame'
import { getBranchPreview } from '../theater/performance'
import { TheaterButton, TheaterImage } from '../theater/ui'
import type { StoryDefinition, StoryScene } from '../types'

/** 감독이 정하는 행동만 카드에 보여 주고 선택을 기존 이야기 그래프로 전달한다. */
export default function BranchPage({ story, scene, previousChoiceId, pending, onChoose }: {
  story: StoryDefinition; scene: StoryScene; previousChoiceId?: string; pending: boolean; onChoose: (id: string) => void
}) {
  const [picked, setPicked] = useState<string>()
  const branch = scene.branch
  if (!branch) return null
  return <main className="branch-page stage-branch">
    <div className="branch-heading"><span className="stage-kicker"><Clapperboard aria-hidden="true" /> 감독의 선택</span>
      <h1>{branch.prompt}</h1><p>{previousChoiceId ? '이번에는 다른 길도 골라 볼 수 있어요.' : '이야기 선택에는 정답이나 오답이 없어요.'}</p>
    </div>
    <div className="branch-choices">
      {branch.choices.map((choice) => {
        const art = getBranchPreview(story.id, story.version, scene.id, choice.id)
        return <TheaterButton key={choice.id} selected={picked === choice.id} disabled={pending} className="branch-poster" onClick={() => {
          setPicked(choice.id)
          onChoose(choice.id)
        }}>
          <span className="branch-poster-art" aria-hidden="true">
            {art ? <><TheaterImage assetId={art.backdrop} /><span className="branch-poster-cast">{art.cast.map((piece) => <PuppetPiece key={piece.actor ?? piece.assetId} piece={piece} />)}</span></>
              : <Signpost className="branch-poster-placeholder" />}
          </span>
          <span className="branch-poster-label"><strong>{choice.label}</strong><ArrowRight aria-hidden="true" /></span>
        </TheaterButton>
      })}
    </div>
  </main>
}

