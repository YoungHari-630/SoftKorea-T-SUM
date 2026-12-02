import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, CircleAlert, Download, FilePlus2, RotateCcw, Save, Upload, X } from 'lucide-react'
import type { QuestionBankQuestion, QuestionReviewAction, QuestionReviewAuditRecord, QuestionReviewImportPayload, StoryDefinition } from '../types'
import { createApprovedQuestionExport, createQuestionReviewBackup, normalizeCandidateQuestion, parseQuestionReviewImport, validateQuestionCandidate } from '../services/questionBank'
import QuestionStructuredEditor from './QuestionStructuredEditor'

interface QuestionReviewPageProps {
  stories: StoryDefinition[]
  questions: QuestionBankQuestion[]
  auditHistory: QuestionReviewAuditRecord[]
  onCommit: (question: QuestionBankQuestion, action?: QuestionReviewAction) => void
  onImport: (payload: QuestionReviewImportPayload) => void
  onClose: () => void
}

function downloadJson(fileName: string, data: unknown) {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function statusLabel(question: QuestionBankQuestion): string {
  if (question.reviewStatus === 'published' && question.metadataReviewStatus === 'review') return '기존 공개 · 분류 검수 필요'
  if (question.reviewStatus === 'published') return '공개 · 분류 검수 완료'
  if (question.reviewStatus === 'approved') return '승인 · 로컬 · 분류 검수 완료'
  if (question.reviewStatus === 'rejected') return '반려'
  return '검수 대기'
}

const actionLabel: Record<QuestionReviewAction, string> = { saved: '저장', approved: '승인', rejected: '반려', imported: '가져오기', restored: '복원' }

// 구조화된 입력과 JSON 고급 편집을 함께 제공하고, 승인/파일 입출력은 로컬 원본 상태와 구분한다.
export default function QuestionReviewPage({ stories, questions, auditHistory, onCommit, onImport, onClose }: QuestionReviewPageProps) {
  const [selectedId, setSelectedId] = useState(questions[0]?.questionId ?? '')
  const [editorText, setEditorText] = useState('')
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState('')
  const [activeTab, setActiveTab] = useState<'structured' | 'json'>('structured')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const selected = questions.find((question) => question.questionId === selectedId)
  const selectedStory = stories.find((item) => item.id === selected?.storyId)
  const reviewCount = useMemo(() => questions.filter((question) => question.reviewStatus === 'review' || question.metadataReviewStatus === 'review').length, [questions])
  const editorQuestion = useMemo(() => {
    try { return normalizeCandidateQuestion(JSON.parse(editorText)) } catch { return null }
  }, [editorText])
  const editorIdMismatch = Boolean(selected && editorQuestion && editorQuestion.questionId !== selected.questionId)
  const approvedCount = questions.filter((question) => (question.reviewStatus === 'approved' || question.reviewStatus === 'published') && question.metadataReviewStatus === 'approved').length

  useEffect(() => { setEditorText(selected ? JSON.stringify(selected, null, 2) : '') }, [selectedId, selected])

  function parseEditor(): QuestionBankQuestion | null {
    try {
      const parsed = normalizeCandidateQuestion(JSON.parse(editorText))
      if (selected && parsed.questionId !== selected.questionId) throw new Error(`선택한 문항 ${selected.questionId}의 ID를 바꿀 수 없습니다.`)
      return parsed
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'JSON을 읽지 못했어요.')
      return null
    }
  }

  function validateForSave(question: QuestionBankQuestion): string | false {
    const result = validateQuestionCandidate(question, stories.find((item) => item.id === question.storyId), questions)
    if (result.errors.length) {
      setMessage(result.errors.join(' '))
      return false
    }
    return result.warnings.length ? `유사 문항 검토: ${result.warnings.join(' ')}` : ''
  }

  function saveDraft() {
    const draft = parseEditor()
    if (!draft) return
    const normalized = { ...draft, reviewStatus: 'review' as const, metadataReviewStatus: 'review' as const }
    const warning = validateForSave(normalized)
    if (warning === false) return
    onCommit(normalized, 'saved')
    setSelectedId(normalized.questionId)
    setMessage(`검수 대기 상태로 이 브라우저에 저장했어요. 정적 원본 JSON은 바뀌지 않았습니다. ${warning}`.trim())
  }

  function approve() {
    const candidate = parseEditor()
    if (!candidate) return
    const approved = { ...candidate, reviewStatus: 'approved' as const, metadataReviewStatus: 'approved' as const }
    const warning = validateForSave(approved)
    if (warning === false) return
    onCommit(approved, 'approved')
    setSelectedId(approved.questionId)
    setMessage(`이 브라우저에서 승인했어요. 정적 JSON은 수정되지 않았습니다. 파일 반영 전에는 내보내기 후 Python 검증과 테스트를 실행하세요. ${warning}`.trim())
  }

  function reject() {
    const candidate = parseEditor()
    if (!candidate) return
    const rejected = { ...candidate, reviewStatus: 'rejected' as const, metadataReviewStatus: 'review' as const }
    onCommit(rejected, 'rejected')
    setMessage('문항을 반려했어요. 이 브라우저의 출제 대상에서 제외됩니다.')
  }

  function applyImport(payload: QuestionReviewImportPayload) {
    onImport(payload)
    if (payload.questions[0]) setSelectedId(payload.questions[0].questionId)
    const messageByMode = {
      candidates: `${payload.questions.length}개 후보를 검수 대기로 가져왔어요. 기존 ID 중복은 거부했습니다.`,
      approved: `${payload.questions.length}개 승인 문항을 기존 ID 기준으로 병합했어요. 정적 JSON은 수정되지 않았습니다.`,
      backup: `${payload.questions.length}개 문항과 검수 이력을 백업에서 복원했어요. 기존 localStorage 검수 데이터가 대체됩니다.`,
    }
    setMessage(messageByMode[payload.mode])
  }

  function importCandidates() {
    try { applyImport(parseQuestionReviewImport(importText, questions, stories)); setImportText('') }
    catch (error) { setMessage(error instanceof Error ? error.message : '문항 JSON을 확인해 주세요.') }
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    try { applyImport(parseQuestionReviewImport(await file.text(), questions, stories)) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'JSON 파일을 확인해 주세요.') }
    finally { if (fileInputRef.current) fileInputRef.current.value = '' }
  }

  function exportBackup() {
    downloadJson('tsum-question-review-backup.json', createQuestionReviewBackup(questions, auditHistory))
    setMessage('전체 문항과 검수 이력을 JSON 백업으로 내려받았어요.')
  }

  function exportApproved() {
    const payload = createApprovedQuestionExport(questions)
    if (!payload.questions.length) {
      setMessage('새 분류 검수까지 완료된 승인 문항이 아직 없어요.')
      return
    }
    downloadJson('tsum-approved-questions.json', payload)
    setMessage(`${payload.questions.length}개 승인 문항을 JSON으로 내보냈어요. 정적 원본은 바뀌지 않았습니다.`)
  }

  return (
    <main className="question-review-page page-wrap">
      <header className="question-review-header"><button type="button" className="button button--text" onClick={onClose}><ArrowLeft size={18} /> 도서관</button><div><span className="eyebrow">관리자 도구</span><h1>문항 검수</h1><p>검수 대기 {reviewCount}개 · 분류 완료 승인 {approvedCount}개 · 새 후보는 검수 전 출제되지 않아요.</p></div></header>
      <section className="question-review-transfer" aria-label="검수 데이터 파일"><div><strong>검수 데이터 파일</strong><small>저장·승인·복원은 이 브라우저에 적용돼요. 프로젝트 정적 JSON을 바꾸려면 내보낸 뒤 별도 검증이 필요합니다.</small></div><div className="question-review-actions"><button type="button" className="button button--soft" onClick={exportBackup}><Download size={16} /> 전체 백업</button><button type="button" className="button button--soft" onClick={exportApproved}><Download size={16} /> 승인 문항 내보내기</button><button type="button" className="button button--soft" onClick={() => fileInputRef.current?.click()}><Upload size={16} /> JSON 가져오기</button><input ref={fileInputRef} className="question-hidden-file" type="file" accept="application/json,.json" onChange={(event) => void importFile(event.currentTarget.files?.[0])} /></div></section>
      <section className="question-review-layout">
        <aside className="question-review-list" aria-label="문항 목록"><h2>문항 목록 <span>{questions.length}</span></h2>{questions.map((question) => <button type="button" key={question.questionId} aria-pressed={question.questionId === selectedId} className={`question-review-item${question.questionId === selectedId ? ' is-selected' : ''}`} onClick={() => { setSelectedId(question.questionId); setMessage('') }}><strong className="question-review-item__id">{question.questionId}</strong><span className="question-review-item__meta">{question.storyId} · {question.sceneId} · {question.primaryAssessmentArea ?? '미분류'}</span><small>{statusLabel(question)}</small><span className="question-review-item__prompt">{question.prompt || '질문 문장 없음'}</span></button>)}</aside>
        <section className="question-review-editor"><div className="question-review-editor__heading"><div><h2>선택한 문항: {selected?.questionId ?? '후보 없음'}</h2><p>{selectedStory ? `${selectedStory.title} · story.json ${selectedStory.version}` : '문항을 선택하거나 후보 JSON을 가져오세요.'}</p></div>{selected && <span className={`review-status-pill review-status-pill--${selected.reviewStatus}`}>{statusLabel(selected)}</span>}</div>
          {selected && <>
            <div className="question-editor-tabs" role="tablist" aria-label="문항 편집 방식"><button type="button" role="tab" aria-selected={activeTab === 'structured'} className={activeTab === 'structured' ? 'is-active' : ''} onClick={() => setActiveTab('structured')}>구조화 입력</button><button type="button" role="tab" aria-selected={activeTab === 'json'} className={activeTab === 'json' ? 'is-active' : ''} onClick={() => setActiveTab('json')}>JSON 고급 편집</button></div>
            {activeTab === 'structured'
              ? editorQuestion ? <QuestionStructuredEditor question={editorQuestion} stories={stories} onChange={(next) => setEditorText(JSON.stringify(next, null, 2))} /> : <p className="question-review-message question-review-message--error">현재 JSON을 읽을 수 없어 구조화 편집을 열 수 없어요. JSON 고급 편집에서 형식을 고쳐 주세요.</p>
              : <><label className="review-json-label" htmlFor="question-json">선택 문항 {selected.questionId}의 JSON</label><textarea id="question-json" className="question-json-editor" spellCheck={false} value={editorText} onChange={(event) => setEditorText(event.target.value)} />{editorIdMismatch && <p className="question-review-message question-review-message--error">선택 항목은 {selected.questionId}입니다. 기존 문항 ID는 바꿀 수 없어요.</p>}</>}
            <div className="question-review-actions"><button type="button" className="button button--soft" onClick={saveDraft}><Save size={16} /> 검수 대기로 저장</button><button type="button" className="button button--soft" onClick={reject}><X size={16} /> 반려</button><button type="button" className="button button--primary" onClick={approve}><Check size={16} /> 검수 완료 승인</button></div>
          </>}
          {!selected && <div className="question-review-empty"><CircleAlert size={22} /><p>문항을 선택하거나 아래에 후보 JSON을 붙여 넣어 주세요.</p></div>}
          <section className="question-import-panel"><div><h3><FilePlus2 size={17} /> 후보 JSON 가져오기</h3><p>새 후보 배열 또는 객체를 붙여 넣으세요. 신규 ID여야 하며 검수 대기 상태로 추가됩니다.</p></div><textarea className="question-import-editor" aria-label="가져올 후보 JSON" spellCheck={false} value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={'[{ "questionId": "story-Q014", "storyId": "story", ... }]'}/><div className="question-review-actions"><button type="button" className="button button--primary" onClick={importCandidates}><FilePlus2 size={16} /> 후보 추가</button><button type="button" className="button button--text" onClick={() => { setEditorText(selected ? JSON.stringify(selected, null, 2) : ''); setMessage('선택 문항 편집을 되돌렸어요.') }}><RotateCcw size={15} /> 선택 문항 되돌리기</button></div></section>
          <section className="question-review-history"><h3>최근 검수 이력</h3>{auditHistory.length ? auditHistory.slice(-8).reverse().map((record) => <p key={record.auditId}><strong>{record.questionId}</strong> · {actionLabel[record.action]} · {new Date(record.changedAt).toLocaleString('ko-KR')}<small>{record.changedFields.length ? `변경: ${record.changedFields.join(', ')}` : '상태 변경'}</small></p>) : <p className="question-review-history__empty">아직 기록이 없습니다. 개인정보는 이력에 저장하지 않습니다.</p>}</section>
          {message && <p className="question-review-message" role="status">{message}</p>}
        </section>
      </section>
    </main>
  )
}
