import { ArrowLeft, Clapperboard, KeyRound, RotateCcw, Signpost, Star, Ticket } from 'lucide-react'
import { TheaterButton } from '../theater/ui'
import { findScene } from '../services/storyEngine'
import type { LearningSession, StoryDefinition } from '../types'

/** 공연 직후에는 이번 결말과 기존 보상만 보여 주어 다음 행동을 쉽게 고르게 한다. */
export function PerformanceComplete({ session, story, onRestart, onHome, onRevisit }: {
  session: LearningSession; story: StoryDefinition; onRestart: () => void; onHome: () => void; onRevisit: (sceneId: string) => void
}) {
  const ending = session.reachedEndingId && findScene(story, session.reachedEndingId)
  return <main className="show-complete">
    <Clapperboard className="show-complete-mark" aria-hidden="true" />
    <p className="stage-kicker">{story.title}</p>
    <h1>{session.isDemo ? '시연 공연을 마쳤어요!' : '공연을 마쳤어요!'}</h1>
    {ending && <p className="show-ending"><Star aria-hidden="true" /> 이번 결말 <strong>{ending.title}</strong></p>}
    {session.isDemo ? <p>시연용 공연이에요.</p> : <p className="show-key"><KeyRound aria-hidden="true" /> {session.keyAwardedThisRun ? '이야기 열쇠 1개를 받았어요!' : '이번 공연에서 새로 받은 열쇠는 없어요.'}</p>}
    <div className="show-complete-actions">
      {session.branchHistory.map(({ branchSceneId }) => <TheaterButton key={branchSceneId} tone="ticket" onClick={() => onRevisit(branchSceneId)}>
        <Signpost aria-hidden="true" /> {session.branchHistory.length > 1 ? `「${findScene(story, branchSceneId)?.title ?? '갈림길'}」부터 다시 탐험` : '다른 갈림길 탐험하기'}
      </TheaterButton>)}
      <TheaterButton tone="paper" onClick={onRestart}><Ticket aria-hidden="true" /> 같은 공연 다시 예매하기</TheaterButton>
      <TheaterButton tone="wood" onClick={onHome}><ArrowLeft aria-hidden="true" /> 극장 로비로</TheaterButton>
    </div>
    <RotateCcw className="show-windup" aria-hidden="true" />
  </main>
}

