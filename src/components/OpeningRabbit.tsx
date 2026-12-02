import type { CSSProperties } from 'react'
import { resolveTheaterAsset } from '../theater/assets'
import { RabbitPortrait, TheaterImage } from '../theater/ui'

const partIds = ['guide.rabbit.ear-left', 'guide.rabbit.ear-right', 'guide.rabbit.blink'] as const

/** 완성된 한 장의 그림 위에 교체 가능한 귀와 눈 레이어를 같은 좌표계로 얹는다. */
export function OpeningRabbit({ className, welcoming = false }: { className: string; welcoming?: boolean }) {
  const expression = welcoming ? resolveTheaterAsset('guide.rabbit.welcome') : undefined
  const bodyId = expression?.id || 'opening.rabbit'
  const body = resolveTheaterAsset(bodyId)
  const ratio = body?.size ? body.size[0] / body.size[1] : 592 / 720
  return <span className={`${className} opening-rabbit-rig`} style={{ '--rabbit-ratio': ratio } as CSSProperties} aria-hidden="true">
    <RabbitPortrait assetId={bodyId} className="opening-rabbit-sprite" />
    {partIds.map((id) => {
      const asset = resolveTheaterAsset(id)
      if (!asset?.size || !asset.position || !body?.size) return null
      return <TheaterImage key={id} assetId={id} className={`opening-rabbit-part opening-rabbit-part--${asset.state}`} style={{
        width: `${asset.size[0] / body.size[0] * 100}%`, height: `${asset.size[1] / body.size[1] * 100}%`,
      }} />
    })}
  </span>
}
