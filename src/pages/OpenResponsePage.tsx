import { useState } from 'react'
import { ArrowRight, MessageCircle, Mic, PencilLine, PenTool, ScanText, Sparkles } from 'lucide-react'
import HandwritingCanvas from '../components/HandwritingCanvas'
import SpeechAnswerInput from '../components/SpeechAnswerInput'
import { recognizeHandwriting } from '../services/ocr'
import type { OpenResponseRecord, StoryQuestion } from '../types'

interface OpenResponsePageProps {
  question: StoryQuestion
  questionNumber: number
  questionTotal: number
  sessionId: string
  response?: OpenResponseRecord
  onUpdate: (response: OpenResponseRecord) => void
  onHint: () => void
  onSave: (response: OpenResponseRecord) => void
  onNext: (completed: boolean, response: OpenResponseRecord) => void
  onRecordingChange?: (recording: boolean) => void
}

const methods = [
  { id: 'handwriting' as const, title: '손글씨', icon: PenTool },
  { id: 'speech' as const, title: '말하기', icon: Mic },
  { id: 'assisted' as const, title: '도움 받아 쓰기', icon: PencilLine },
]

// 개방형 질문은 점수화하지 않고, 아이가 고른 입력 방식과 참여 여부만 저장한다.
export default function OpenResponsePage({ question, questionNumber, questionTotal, sessionId, response, onUpdate, onHint, onSave, onNext, onRecordingChange }: OpenResponsePageProps) {
  const [method, setMethod] = useState<OpenResponseRecord['responseType']>(response?.responseType ?? 'handwriting')
  const [helpLevel, setHelpLevel] = useState<OpenResponseRecord['hintLevel']>(response?.hintLevel)
  const [savedResponse, setSavedResponse] = useState<OpenResponseRecord | undefined>(response?.completed ? response : undefined)
  const [message, setMessage] = useState('')
  const [checkingOcr, setCheckingOcr] = useState(false)
  const text = response?.text ?? ''

  function makeRecord(completed: boolean): OpenResponseRecord {
    return {
      responseType: method,
      text,
      handwritingRef: response?.handwritingRef,
      handwritingSaved: response?.handwritingSaved,
      completed,
      editCount: response?.editCount ?? 0,
      hintLevel: helpLevel,
      hintUsed: response?.hintUsed ?? false,
      speechConfirmed: response?.speechConfirmed ?? false,
      ocrStatus: response?.ocrStatus,
      ocrText: response?.ocrText,
      ocrConfirmed: response?.ocrConfirmed,
      updatedAt: new Date().toISOString(),
    }
  }

  function updateMethod(nextMethod: OpenResponseRecord['responseType']) {
    setMethod(nextMethod)
    setSavedResponse(undefined)
    setMessage('')
    onUpdate({ ...makeRecord(false), responseType: nextMethod, speechConfirmed: false })
  }

  function updateText(nextText: string) {
    setSavedResponse(undefined)
    setMessage('')
    onUpdate({ ...makeRecord(false), text: nextText, editCount: (response?.editCount ?? 0) + 1, speechConfirmed: false })
  }

  function chooseHelp(level: 'keyword' | 'starter' | 'free') {
    setHelpLevel(level)
    setMethod('assisted')
    setSavedResponse(undefined)
    setMessage('')
    if (level !== 'free') onHint()
    onUpdate({ ...makeRecord(false), responseType: 'assisted', hintLevel: level, hintUsed: level !== 'free' || response?.hintUsed === true })
  }

  function hasResponse(): boolean {
    if (method === 'handwriting') return Boolean(response?.handwritingRef)
    if (method === 'speech') return Boolean(text.trim() && response?.speechConfirmed)
    return Boolean(text.trim())
  }

  function saveResponse() {
    if (!hasResponse()) {
      setMessage(method === 'handwriting' ? '먼저 필기 영역에 답을 써 주세요.' : method === 'speech' ? '먼저 답을 말하거나 적고, 인식한 문장을 확인해 주세요.' : '먼저 답을 문장으로 적어 주세요.')
      return
    }
    const next = makeRecord(true)
    setSavedResponse(next)
    setMessage('답변을 이 기기에 저장했어요.')
    onSave(next)
  }

  function continueNext() {
    onNext(true, savedResponse ?? makeRecord(false))
  }

  async function checkOcrConnection() {
    setCheckingOcr(true)
    const result = await recognizeHandwriting()
    const next = { ...makeRecord(false), ocrStatus: result.status === 'not-connected' ? 'not-connected' as const : result.status, ocrText: result.text, ocrConfirmed: false }
    onUpdate(next)
    setMessage(result.message)
    setCheckingOcr(false)
  }

  function confirmOcr() {
    if (!response?.ocrText) return
    onUpdate({ ...makeRecord(false), ocrConfirmed: true })
  }

  const writingHelp = question.writingHelp
  return (
    <main className="open-response-page page-wrap">
      <div className="quiz-heading"><span className="eyebrow">내 생각 탐험 <span className="eyebrow-dot">·</span> {questionNumber} / {questionTotal}</span><h1>정답 없이 내 생각을 표현해요</h1><p>근거를 찾아 말하거나 써 보세요. 손글씨, 말하기, 글쓰기를 하나만 골라도 괜찮아요.</p></div>
      <section className="open-question-card">
        <div className="quiz-card-top"><span className="type-pill type-pill--inference">{question.skillType} · {question.difficulty}</span><span className="open-note">이 질문은 점수를 매기지 않아요.</span></div>
        <h2>{question.prompt}</h2>
        {question.evidenceText && <div className="evidence-reminder"><MessageCircle size={16} /><span>읽은 장면을 다시 떠올리며 단서를 찾아보세요.</span></div>}
        <div className="response-method-tabs" role="tablist" aria-label="답변 방법">{methods.map(({ id, title, icon: Icon }) => <button type="button" role="tab" aria-selected={method === id} className={method === id ? 'is-selected' : ''} key={id} onClick={() => updateMethod(id)}><Icon size={17} /> {title}</button>)}</div>
        {method === 'handwriting' && <div className="response-method-panel">
          <p className="method-instruction">펜이나 손가락으로 자유롭게 써 보세요. 글씨 모양과 원본 획을 이 기기에 저장합니다.</p>
          <HandwritingCanvas sessionId={sessionId} questionId={question.id} onSaved={(handwritingRef, hasInk, persisted) => onUpdate({ ...makeRecord(false), responseType: 'handwriting', handwritingRef: hasInk ? handwritingRef : undefined, handwritingSaved: hasInk && persisted })} />
          {response?.handwritingRef && response.handwritingSaved === false && <p className="open-status" role="status">필기를 저장하지 못했어요. 계속할 수 있지만 새로고침 뒤에는 복원되지 않을 수 있어요.</p>}
          <div className="ocr-actions"><button type="button" className="button button--soft button--small" onClick={checkOcrConnection} disabled={checkingOcr}><ScanText size={16} /> {checkingOcr ? '문자 인식 상태 확인 중' : '문자 인식 연결 확인'}</button><p className="ocr-note">필기 원본은 자동으로 글자로 바뀌지 않아요. OCR을 연결하면 결과를 확인한 뒤에만 보조 정보로 쓸 수 있어요.</p></div>
          {response?.ocrText && <div className="ocr-review"><label className="form-label">인식 결과 확인<textarea value={response.ocrText} onChange={(event) => onUpdate({ ...makeRecord(false), ocrText: event.target.value, ocrConfirmed: false })} rows={3} /></label><button type="button" className="button button--soft button--small" onClick={confirmOcr}>이 결과 확인하기</button>{response.ocrConfirmed && <small>확인한 OCR 결과예요. 답변 점수에는 사용하지 않아요.</small>}</div>}
        </div>}
        {method === 'speech' && <div className="response-method-panel"><p className="method-instruction">말하기를 누른 뒤 답해 주세요. 인식된 문장은 직접 고칠 수 있어요.</p><SpeechAnswerInput value={text} confirmed={response?.speechConfirmed ?? false} onChange={updateText} onConfirm={() => onUpdate({ ...makeRecord(false), responseType: 'speech', speechConfirmed: true })} onRecordingChange={onRecordingChange} /></div>}
        {method === 'assisted' && <div className="response-method-panel">
          <p className="method-instruction">필요한 만큼 도움을 고르고, 직접 문장을 만들어 보세요.</p>
          <div className="writing-help-options">
            <button type="button" className={`writing-help-choice${helpLevel === 'keyword' ? ' is-selected' : ''}`} onClick={() => chooseHelp('keyword')}><strong>낱말 힌트</strong><span>{writingHelp?.keywords.join(' · ') ?? '본문에서 중요한 낱말을 찾아봐요.'}</span></button>
            <button type="button" className={`writing-help-choice${helpLevel === 'starter' ? ' is-selected' : ''}`} onClick={() => chooseHelp('starter')}><strong>문장 시작</strong><span>{writingHelp?.sentenceStarter ?? '“나는 ___라고 생각해요. 왜냐하면 ___.”'}</span></button>
            <button type="button" className={`writing-help-choice${helpLevel === 'free' ? ' is-selected' : ''}`} onClick={() => chooseHelp('free')}><strong>자유롭게 쓰기</strong><span>{writingHelp?.freeWritePrompt ?? '생각과 이유를 자유롭게 적어 보세요.'}</span></button>
          </div>
          <label className="form-label">내 생각<textarea value={text} onChange={(event) => updateText(event.target.value)} rows={5} placeholder="떠오르는 생각을 적어 보세요." /></label>
        </div>}
        {savedResponse?.completed && <div className="feedback-box feedback-box--good" role="status"><span className="feedback-icon"><Sparkles size={20} /></span><div><strong>{question.feedback?.acknowledgement ?? '생각을 표현했어요.'}</strong><p>{question.feedback?.evidencePrompt}</p>{question.feedback?.followUpPrompt && <p>{question.feedback.followUpPrompt}</p>}</div></div>}
        {message && <p className="open-status" role="status">{message}</p>}
        <div className="open-response-actions"><button type="button" className="button button--text" onClick={() => onNext(false, makeRecord(false))}>건너뛰기</button>{savedResponse?.completed ? <button type="button" className="button button--primary" onClick={continueNext}>다음으로 <ArrowRight size={18} /></button> : <button type="button" className="button button--primary" onClick={saveResponse}>답변 저장하기 <Sparkles size={16} /></button>}</div>
      </section>
    </main>
  )
}
