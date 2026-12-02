import { ArrowLeft, BookOpen, Clock3, KeyRound, LockKeyhole, Star } from 'lucide-react'
import type { ExplorerProfile, StoryCatalogEntry, StoryDefinition } from '../types'
import { endingSceneIds } from '../services/storyEngine'

interface StoryDetailPageProps {
  catalogItem: StoryCatalogEntry
  story?: StoryDefinition
  profile: ExplorerProfile
  onBack: () => void
  onUnlock: () => void
  onStart: () => void
  onSetup: () => void
}

// 동화의 소개, 승인 상태, 예상 시간과 결말 발견 현황을 안내한다.
export default function StoryDetailPage({ catalogItem, story, profile, onBack, onUnlock, onStart, onSetup }: StoryDetailPageProps) {
  const published = catalogItem.contentStatus === 'published' && story?.contentStatus === 'published'
  const unlocked = profile.unlockedStoryIds.includes(catalogItem.id)
  const progress = profile.stories[catalogItem.id]
  const endingCount = story ? endingSceneIds(story).length : 0
  return (
    <main className="detail-page page-wrap"><button type="button" className="button button--text" onClick={onBack}><ArrowLeft size={17} /> 도서관으로</button>
      <section className="detail-card"><div className="detail-cover"><BookOpen size={54} /><span>동화나라 도서관</span></div><div className="detail-copy"><span className="eyebrow">{published ? '복구된 동화책' : '아직 잠긴 동화책'}</span><h1>{catalogItem.title}</h1><p>{catalogItem.introduction}</p><div className="detail-facts"><span><Clock3 size={16} /> 약 {catalogItem.estimatedMinutes}분</span><span><BookOpen size={16} /> {catalogItem.targetGrades.map((grade) => `${grade}학년`).join(' · ')}</span>{published && <span><Star size={16} /> 발견한 결말 {progress?.foundEndingIds.length ?? 0}/{endingCount}</span>}</div>
        {published ? <p className="detail-source">원전: {story?.originalSource}</p> : <div className="draft-notice"><LockKeyhole size={18} /><div><strong>이야기를 준비하고 있어요</strong><p>원고, 질문, 출처를 검토한 뒤 공개할게요. 아직 열쇠로 복구할 수 없어요.</p></div></div>}
        <div className="detail-actions">{!published ? <button type="button" className="button button--soft" disabled>콘텐츠 검토 중</button> : unlocked ? <><button type="button" className="button button--primary" onClick={onSetup}>탐험 준비하기</button><button type="button" className="button button--soft" onClick={onStart}>기본 설정으로 바로 시작</button></> : <button type="button" className="button button--primary" disabled={profile.keys < 1} onClick={onUnlock}><KeyRound size={17} /> 열쇠 1개로 복구하기</button>}</div>
      </div></section>
    </main>
  )
}
