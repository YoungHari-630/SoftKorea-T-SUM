import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Clock3, KeyRound, Settings2, Ticket } from 'lucide-react'
import { OpeningControls, startOpeningSound, type OpeningSound } from '../components/OpeningControls'
import { PosterCarousel } from '../components/PosterCarousel'
import { isPlayableStory } from '../services/storyEngine'
import { StageCurtain, useTransitionGate } from '../theater/motion'
import { IconButton, TheaterButton, TheaterDialog, TheaterImage } from '../theater/ui'
import type { ExplorerProfile, LearningSession, QuestionLevel, ReadingMode, StoryCatalogEntry, StoryDefinition } from '../types'
import './performance.css'
import './refinement.css'

interface BookingProps {
  catalog: StoryCatalogEntry[]
  stories: StoryDefinition[]
  profile: ExplorerProfile
  session: LearningSession | null
  selectedId: string
  sound: OpeningSound
  onBook: (story: StoryDefinition, mode: ReadingMode, level: QuestionLevel) => void
  onUnlock: (id: string) => void
  onResume: () => void
  onStartDemo: () => void
  onReset: () => void
  onReplayPrologue: () => void
  onLobby: () => void
  onReviewQuestions: () => void
  onLearningRecord: () => void
}

type BookingStep = 'posters' | 'detail' | 'ticket'

/** 포스터부터 티켓까지 화면 상태로 관리하며, 입장을 확정할 때 기존 세션을 시작한다. */
export default function LibraryPage({ catalog, stories, profile, session, selectedId, sound, onBook, onUnlock, onResume, onStartDemo, onReset, onReplayPrologue, onReviewQuestions, onLearningRecord, onLobby }: BookingProps) {
  const playbill = catalog.flatMap((entry) => {
    const story = stories.find((item) => item.id === entry.id)
    return isPlayableStory(story, entry.contentStatus) ? [{ entry, story }] : []
  })
  const [selected, setSelected] = useState(selectedId)
  const [step, setStep] = useState<BookingStep>('posters')
  const [levels, setLevels] = useState<Record<string, QuestionLevel>>({})
  const [dialog, setDialog] = useState<'options' | 'menu' | 'replace' | null>(null)
  const theater = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const article = useRef<HTMLHeadingElement>(null)
  const gate = useTransitionGate()
  const current = playbill.find(({ story }) => story.id === selected) ?? playbill[0]
  const story = current?.story
  const level = story && (levels[story.id] ?? story.recommendedLevel)
  const resume = session && !session.completed && playbill.some((item) => item.story.id === session.storyId)
  const unlocked = !!story && profile.unlockedStoryIds.includes(story.id)

  useEffect(() => {
    if (step === 'posters' && theater.current?.dataset.posterOpened === 'true') {
      theater.current.querySelector<HTMLButtonElement>('.poster-exhibit[aria-current="true"]')?.focus({ preventScroll: true })
    } else (step === 'posters' ? heading.current : article.current)?.focus({ preventScroll: true })
  }, [step])

  function openPoster(id: string) {
    if (gate.pending) return
    if (theater.current) theater.current.dataset.posterOpened = 'true'
    setSelected(id)
    setStep('detail')
  }

  function issue() {
    if (step !== 'detail' || !unlocked) return
    setStep('ticket')
    startOpeningSound(sound.audio, 'booking', 'audio.booking.ticket')
  }

  function enter() {
    if (!story || !level || step !== 'ticket' || !unlocked) return
    if (!gate.start(() => onBook(story, 'together', level), theater.current)) return
    startOpeningSound(sound.audio, 'stage', 'audio.opening.curtain')
  }

  function back() {
    if (step === 'ticket') setStep('detail')
    else if (step === 'detail') setStep('posters')
    else onLobby()
  }

  return <main ref={theater} className="sk-scope booking-room" data-sk-space="booking" data-booking-step={step} data-entering={gate.pending}>
    <TheaterImage assetId="booking.backdrop" className="booking-backdrop" />
    <header className="booking-header">
      <div><IconButton label={step === 'ticket' ? '공연 소개로' : step === 'detail' ? '공연 포스터로' : '극장 로비로'} onClick={back} disabled={gate.pending}><ArrowLeft aria-hidden="true" /></IconButton></div>
      <h1 ref={heading} tabIndex={-1}>공연 예매소</h1>
      <div className="booking-tools"><OpeningControls sound={sound} space="booking" /><IconButton label="예매소 메뉴" disabled={gate.pending} onClick={() => setDialog('menu')}><Settings2 aria-hidden="true" /></IconButton></div>
    </header>
    <div className="booking-gallery">
      {step === 'posters' ? playbill.length ? <>
        <PosterCarousel items={playbill.map(({ story: show }) => ({ id: show.id, title: show.title, assetId: `story.${show.id}.poster` }))}
          selected={current.story.id} onSelect={setSelected} onOpen={openPoster} />
        <p className="poster-instruction">포스터를 눌러 공연을 골라요.</p>
      </> : <p className="booking-empty">아직 예매할 수 있는 공연이 없어요.</p> : story && current && <>
        {step === 'detail' ? <div className="booking-selection" key={story.id}>
          <figure className="booking-poster"><TheaterImage assetId={`story.${story.id}.poster`} alt="" className="poster-artwork" fallback={<BookOpen aria-hidden="true" />} /></figure>
          <div className="booking-slip">
            <h2 ref={article} tabIndex={-1}>{story.title}</h2>
            <p>{current.entry.introduction}</p>
            <p className="booking-facts"><Clock3 aria-hidden="true" /> 약 {story.estimatedMinutes}분 <span aria-hidden="true">·</span> {level}</p>
            <div className="booking-actions">
              {unlocked ? <TheaterButton tone="ticket" onClick={issue}><Ticket aria-hidden="true" /> 공연 예매하기</TheaterButton>
                : <><TheaterButton tone="wood" disabled={profile.keys < 1} onClick={() => onUnlock(story.id)}><KeyRound aria-hidden="true" /> 열쇠 1개로 열기</TheaterButton>{profile.keys < 1 && <p>이야기 열쇠가 필요해요.</p>}</>}
              <TheaterButton onClick={() => setDialog('options')}>읽기 설정</TheaterButton>
            </div>
          </div>
        </div> : <section className="issued-ticket" aria-label="공연 티켓">
          <div className="issued-ticket-stub"><Ticket aria-hidden="true" /><span>공연 입장권</span></div>
          <div className="issued-ticket-body">
            <p className="booking-ticket-mark">예매 완료</p>
            <h2 ref={article} tabIndex={-1}>{story.title}</h2>
            <p>문제 단계 · {level}</p>
            <TheaterButton className="booking-admit" tone="ticket" busy={gate.pending} onClick={() => resume ? setDialog('replace') : enter()}>티켓으로 입장 <ArrowRight aria-hidden="true" /></TheaterButton>
          </div>
        </section>}
      </>}
    </div>
    {resume && step === 'posters' && <div className="booking-resume"><TheaterButton tone="wood" onClick={onResume}>읽던 공연 이어 보기</TheaterButton></div>}
    <div className="booking-transition"><StageCurtain closed={gate.pending} left="opening.curtain.left" right="opening.curtain.right" /></div>
    {gate.pending && <p className="booking-transition-copy" role="status">공연이 곧 시작돼요</p>}
    <TheaterDialog open={dialog === 'options'} title="읽기 설정" onClose={() => setDialog(null)}>
      {story && <div className="booking-settings"><label>문제 단계<select value={level} onChange={(event) => {
        const choice = event.currentTarget.value as QuestionLevel
        setLevels((previous) => ({ ...previous, [story.id]: choice }))
      }}>
        <option value="새싹길">새싹길 · 사실과 낱말</option><option value="꽃잎길">꽃잎길 · 문맥과 까닭</option><option value="별빛길">별빛길 · 추론과 근거</option>
      </select></label><p>이 공연의 기본 단계는 {story.recommendedLevel}이에요. 높은 단계에는 앞 단계 문제도 들어가요.</p></div>}
    </TheaterDialog>
    <TheaterDialog open={dialog === 'replace'} title="새 공연을 시작할까요?" onClose={() => setDialog(null)} onConfirm={enter} confirmLabel="새 공연으로 입장">
      <p>새로 시작하면 읽던 위치가 바뀌어요. 학습 이력과 발견한 결말은 남아요.</p>
    </TheaterDialog>
    <TheaterDialog open={dialog === 'menu'} title="예매소 메뉴" onClose={() => setDialog(null)}>
      <div className="booking-menu">
        <p><KeyRound aria-hidden="true" /> 이야기 열쇠 {profile.keys}개</p>
        <TheaterButton onClick={onReplayPrologue}>극장 안내 다시 보기</TheaterButton>
        <TheaterButton onClick={onStartDemo}>시연 둘러보기</TheaterButton>
        <details><summary>기록 및 관리</summary>
          <div className="booking-menu">
            {session?.completed && !session.isDemo && playbill.some(({ story: show }) => show.id === session.storyId) && <TheaterButton onClick={onLearningRecord}>최근 상세 학습 기록</TheaterButton>}
            <TheaterButton onClick={onReviewQuestions}>문항 검수</TheaterButton>
            <TheaterButton onClick={onReset}>이 브라우저 기록 초기화</TheaterButton>
          </div>
        </details>
      </div>
    </TheaterDialog>
  </main>
}

