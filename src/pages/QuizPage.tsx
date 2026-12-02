import { ArrowLeft, ArrowRight, Clapperboard, Lightbulb, MessageCircle, Sparkles } from 'lucide-react'
import { TheaterButton } from '../theater/ui'
import type { AnswerRecord, StoryQuestion } from '../types'

interface QuizPageProps {
  question: StoryQuestion; questionNumber: number; questionTotal: number; answer?: AnswerRecord
  onChoose: (index: number) => void; onHint: () => void; onNext: (skip: boolean) => void; onBackToStory: () => void
}

/** 무대의 질문판에서 현재 선택에 답한다. 첫 응답과 재시도 기록은 앱이 그대로 유지한다. */
export default function QuizPage({ question, questionNumber, questionTotal, answer, onChoose, onHint, onNext, onBackToStory }: QuizPageProps) {
  const answered = Boolean(answer && answer.attemptCount > 0)
  const latest = answer?.lastSelectedAnswer ?? answer?.selectedAnswer ?? null
  const correctIndex = question.correctAnswerIndex ?? -1
  const latestCorrect = latest === correctIndex
  const feedback = latestCorrect ? answer?.isCorrect ? '맞았어요!' : '다시 생각해서 찾아냈어요!' : '괜찮아요. 단서를 살펴보고 다시 고를 수 있어요.'
  return <main className="quiz-page stage-question">
    <header className="stage-question-head">
      <div className="stage-question-kicker"><span className="stage-kicker"><Clapperboard aria-hidden="true" /> 감독에게 묻는 질문</span><span className="stage-kicker">{questionNumber} / {questionTotal}</span></div>
      <h1>{question.prompt}</h1>
      <p className="stage-question-kind">{question.primaryAssessmentArea ?? question.skillType} · {question.difficulty}</p>
    </header>
    <div className="stage-question-scroll" tabIndex={0} aria-label="선택지와 단서">
      {question.passage && <div className="passage-box">{question.passage.map((line, index) => <p key={index}>{line}</p>)}</div>}
      <div className="answer-list" role="group" aria-label="답 선택">{(question.choices ?? []).map((choice, index) => {
        const selected = latest === index
        const correct = answered && index === correctIndex
        const wrong = selected && !latestCorrect
        return <TheaterButton key={index} className={`answer-choice${selected ? ' is-selected' : ''}${correct ? ' is-correct' : ''}${wrong ? ' is-wrong' : ''}`} onClick={() => onChoose(index)} selected={selected}>
          <span className="choice-letter" aria-hidden="true">{index + 1}</span><span>{choice}</span>{correct && <span className="choice-result">정답</span>}{wrong && <span className="choice-result">다시 생각해 봐요</span>}
        </TheaterButton>
      })}</div>
      {!answer?.hintUsed && <TheaterButton className="stage-hint-button" onClick={onHint}><Lightbulb aria-hidden="true" /> 본문 단서 보기</TheaterButton>}
      {answer?.hintUsed && <aside className="stage-feedback" data-feedback="hint"><Lightbulb aria-hidden="true" /><div><strong>본문 단서</strong><p>{question.evidenceText ?? '이야기 장면을 다시 읽어 보세요.'}</p></div></aside>}
      {answered && <aside className="stage-feedback" data-feedback={latestCorrect ? 'correct' : 'retry'} role="status">
        {latestCorrect ? <Sparkles aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}<div><strong>{feedback}</strong><p>{question.explanation}</p></div>
      </aside>}
    </div>
    <footer className="quiz-actions">
      <TheaterButton onClick={onBackToStory}><ArrowLeft aria-hidden="true" /> 본문 다시 보기</TheaterButton>
      <TheaterButton tone={answered ? 'ticket' : 'paper'} onClick={() => onNext(!answered)}>{answered ? '다음으로' : '나중에 풀기'} <ArrowRight aria-hidden="true" /></TheaterButton>
    </footer>
  </main>
}

