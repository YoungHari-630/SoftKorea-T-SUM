import { ArrowLeft, BookOpen, Download, KeyRound, Sparkles, Star } from 'lucide-react'
import type { ExplorerProfile, LearningSession, StoryDefinition, StoryProgress, StoryQuestion } from '../types'
import { endingSceneIds, findScene } from '../services/storyEngine'

interface ResultPageProps {
  session: LearningSession
  story: StoryDefinition
  questions: StoryQuestion[]
  profile: ExplorerProfile
  onBack: () => void
  onExport: () => void
}

// 객관식 첫 응답, 개방형 참여, 결말 수집과 경로를 각각 따로 보여준다.
export default function ResultPage({ session, story, questions, profile, onBack, onExport }: ResultPageProps) {
  const presented = new Set(session.presentedQuestionIds)
  const objective = questions.filter((question) => presented.has(question.id) && question.responseType === 'multiple_choice')
  const correctCount = objective.filter((question) => session.answers[question.id]?.isCorrect === true).length
  const answeredCount = objective.filter((question) => (session.answers[question.id]?.attemptCount ?? 0) > 0).length
  const accuracy = objective.length ? Math.round((correctCount / objective.length) * 100) : 0
  const categories = [...new Set(objective.map((question) => question.primaryAssessmentArea ?? question.skillType))]
  const categoryStats = categories.map((type) => {
    const group = objective.filter((question) => (question.primaryAssessmentArea ?? question.skillType) === type)
    return { type, correct: group.filter((question) => session.answers[question.id]?.isCorrect === true).length, total: group.length }
  })
  const openQuestions = questions.filter((question) => presented.has(question.id) && question.responseType === 'open_ended')
  const openCompleted = openQuestions.filter((question) => session.openResponses[question.id]?.completed).length
  const storyProgress: StoryProgress = profile.stories[story.id] ?? { completed: false, keyAwarded: false, foundEndingIds: [], paths: [] }
  const ending = session.reachedEndingId ? findScene(story, session.reachedEndingId) : undefined
  const allEndingIds = endingSceneIds(story)
  const branchPath = session.branchHistory.map((record) => {
    const scene = findScene(story, record.branchSceneId)
    const choice = scene?.branch?.choices.find((item) => item.id === record.choiceId)
    return choice?.label ?? record.choiceId
  })
  const newPath = branchPath.length ? branchPath.join(' → ') : '선택한 갈림길이 없는 길'
  return (
    <main className="result-page page-wrap learning-record">
      <div className="result-hero"><h1>상세 학습 기록</h1><p>{story.title} · 최근 종료한 공연</p></div>
      {session.isDemo && <div className="demo-disclaimer">시연용 · 실제 어린이 평가 결과가 아니에요</div>}
      {(session.keyAwardedThisRun || session.newEndingFound) && <section className="reward-banner">{session.keyAwardedThisRun && <span><KeyRound size={20} /> 첫 완독 보상: 이야기 열쇠 1개</span>}{session.newEndingFound && <span><Star size={20} /> 새로운 결말을 도감에 기록했어요</span>}</section>}
      <section className="result-summary">
        <div className="overall-score"><span>객관식 첫 응답 정답률</span><div className="score-ring" style={{ '--score': `${accuracy * 3.6}deg` } as React.CSSProperties}><span>{accuracy}<small>%</small></span></div><p>{correctCount} / {objective.length}개 정답 <i>·</i> {answeredCount}개 응답</p></div>
        <div className="category-results"><h2>질문 유형별 결과</h2>{categoryStats.length ? categoryStats.map((stat) => <div className="category-row" key={stat.type}><div className="category-title"><span>{stat.type}</span><strong>{stat.correct} / {stat.total}</strong></div><div className="category-track"><span style={{ width: `${stat.total ? (stat.correct / stat.total) * 100 : 0}%` }} /></div></div>) : <p className="first-answer-note">이번 단계에는 채점하는 객관식 질문이 없었어요.</p>}
          <p className="first-answer-note">개방형 답변은 참여 {openCompleted}/{openQuestions.length}개예요. 답변 내용은 자동 평가하지 않았어요.</p></div>
      </section>
      <section className="ending-collection-card"><div className="collection-heading"><span className="recommendation-icon"><BookOpen size={19} /></span><div><h2>결말 도감</h2><p>{storyProgress.foundEndingIds.length} / {allEndingIds.length}개 발견 · 미발견 결말은 내용을 보여주지 않아요.</p></div></div><div className="ending-slots">{allEndingIds.map((endingId) => { const found = storyProgress.foundEndingIds.includes(endingId); const endingScene = findScene(story, endingId); return <div className={`ending-slot${found ? ' is-found' : ''}`} key={endingId}><span>{found ? <Star size={16} /> : '？'}</span><strong>{found ? endingScene?.title : '아직 발견하지 않았어요'}</strong>{found && endingScene?.endingKind && <small>{endingScene.endingKind === 'original' ? '전해 내려오는 결말' : '창작 결말'}</small>}</div> })}</div></section>
      <section className="recommendation-card"><div className="recommendation-icon"><Sparkles size={19} /></div><div><h2>이번 탐험 길</h2><p>{newPath}{session.isReexploration && ' · 다시 살펴본 길'}</p>{ending && <p className="ending-result-label">도착한 결말: <strong>{ending.title}</strong></p>}</div></section>
      <section className="record-responses"><h2>문항별 응답</h2><ol>
        {session.presentedQuestionIds.map((id) => {
          const question = questions.find((item) => item.id === id)
          if (!question) return null
          const answer = session.answers[id]
          const open = session.openResponses[id]
          return <li key={id}><strong>{question.prompt}</strong>
            {question.responseType === 'multiple_choice'
              ? <><p>{answer?.selectedAnswer == null ? '미응답' : `첫 응답 · ${question.choices?.[answer.selectedAnswer] ?? '기록된 선택'} · ${answer.isCorrect ? '정답' : '오답'}`} · 시도 {answer?.attemptCount ?? 0}회{answer?.hintUsed ? ' · 단서 봄' : ''}</p>
                {answer?.lastSelectedAnswer != null && answer.attemptCount > 1 && <p>최근 선택 · {question.choices?.[answer.lastSelectedAnswer] ?? '기록된 선택'}</p>}</>
              : <><p>{open?.completed ? '답변을 저장했어요' : '완료한 답변 없음'} · 자동 평가 미연결{open?.handwritingSaved ? ' · 손글씨 원본 저장됨' : ''}{open?.hintUsed ? ' · 도움 사용' : ''}</p>
                {open?.text?.trim() && <p className="record-open-text">{open.text}</p>}</>}
          </li>
        })}
      </ol></section>
      <div className="result-actions"><button type="button" className="button button--soft" onClick={onExport}><Download size={17} /> 익명 기록 내보내기</button><button type="button" className="button button--text" onClick={onBack}><ArrowLeft size={17} /> 공연 예매소로</button></div>
      <p className="result-privacy">결과는 학습 시연 기록이며 실제 문해력 진단이나 교육 효과 평가가 아니에요.</p>
    </main>
  )
}
