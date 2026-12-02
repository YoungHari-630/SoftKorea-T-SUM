import type { ReactNode } from 'react'
import { StageCamera, StageCurtain, StageLayer, StageLight } from '../theater/motion'
import { RabbitPortrait, TheaterImage } from '../theater/ui'

/** 공용 무대 레이어를 실험실 첫 화면과 모션 검수에서 그대로 렌더링한다. */
export function StageSample({ closed = false, closeUp = false, shifted = false, lit = true, guideInScene = false }: { closed?: boolean; closeUp?: boolean; shifted?: boolean; lit?: boolean; guideInScene?: boolean }) {
  const offset = shifted ? 6 : 0
  return <div className="lab-stage" data-stage="">
    <StageCamera zoom={closeUp ? 1.28 : 1} x={closeUp ? -4 : 0}>
      <StageLayer layer="background" x={offset} depth={.33}><TheaterImage assetId="stage.daylight.backdrop" className="lab-stage-background" fallback={<PaperScenery />} /></StageLayer>
      <StageLayer layer="cast" x={offset} depth={1}>
        {guideInScene ? <RabbitPortrait className="lab-stage-rabbit" /> : <div className="lab-paper-turtle" aria-hidden="true"><i /><i /><i /><i /></div>}
      </StageLayer>
      <StageLayer layer="foreground" x={offset} depth={1.65}><div className="lab-stage-rim" /></StageLayer>
    </StageCamera>
    <StageLight lit={lit} />
    <StageCurtain closed={closed} left="stage.daylight.curtain.left" right="stage.daylight.curtain.right" />
  </div>
}

/** 장면 파일을 등록하기 전 사용할 토큰 기반의 겹종이 배경이다. */
function PaperScenery() {
  return <span className="lab-paper-scenery" aria-hidden="true">
    <i className="lab-paper-sun" />
    <i className="lab-paper-cloud lab-paper-cloud--left" /><i className="lab-paper-cloud lab-paper-cloud--right" />
    <i className="lab-paper-hill lab-paper-hill--back" /><i className="lab-paper-hill lab-paper-hill--middle" /><i className="lab-paper-hill lab-paper-hill--front" />
    <i className="lab-paper-path" />
    <i className="lab-paper-tree lab-paper-tree--left" /><i className="lab-paper-tree lab-paper-tree--right" />
    <i className="lab-paper-flower lab-paper-flower--left" /><i className="lab-paper-flower lab-paper-flower--right" />
  </span>
}

export function LabSection({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return <section className="lab-section"><header className="lab-section-title"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</header>{children}</section>
}
