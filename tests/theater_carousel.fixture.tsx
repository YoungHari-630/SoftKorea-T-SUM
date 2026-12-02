import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { PosterCarousel, type PosterItem } from '../src/components/PosterCarousel'
import { TheaterButton, TheaterImage } from '../src/theater/ui'
import '../src/styles/global.css'
import '../src/pages/performance.css'
import '../src/pages/refinement.css'

// 검수 도구에만 있는 포스터 목록이다. 공개 카탈로그와 학습 저장소를 사용하지 않는다.
const posters: PosterItem[] = ['토끼와 거북이', '흥부와 놀부', '장화 신은 고양이', '팥죽할멈과 호랑이'].map((title, index) => ({
  id: String(index), title, assetId: index === 0 ? 'story.rabbit-and-turtle.poster' : '검수용-미등록-포스터',
}))
function CarouselFixture() {
  const [selected, setSelected] = useState(posters[0].id)
  const [opened, setOpened] = useState<string>()
  return <main className="sk-scope booking-room" data-sk-space="booking" data-fixture-selected={selected} data-fixture-opened={opened ?? ''}>
    <TheaterImage assetId="booking.backdrop" className="booking-backdrop" />
    <header className="booking-header"><div /><h1>검수용 포스터</h1></header>
    <div className="booking-gallery">{opened === undefined
      ? <PosterCarousel items={posters} selected={selected} onSelect={setSelected} onOpen={setOpened} />
      : <TheaterButton onClick={() => setOpened(undefined)}>{posters.find(({ id }) => id === opened)?.title} · 포스터로</TheaterButton>}</div>
  </main>
}
if (import.meta.env.DEV) createRoot(document.getElementById('fixture')!).render(<CarouselFixture />)

