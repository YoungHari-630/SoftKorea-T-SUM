import type { BranchCondition, LiteracyDomain, QuestionBankQuestion, StoryComponent, StoryDefinition } from '../types'
import { LITERACY_DOMAINS } from '../services/questionBank'

const COMPONENTS: StoryComponent[] = ['인물', '배경', '행동', '감정', '인과관계', '결과·해결', '예측']
const LEVELS: QuestionBankQuestion['difficulty'][] = ['새싹길', '꽃잎길', '별빛길']

interface QuestionStructuredEditorProps {
  question: QuestionBankQuestion
  stories: StoryDefinition[]
  onChange: (question: QuestionBankQuestion) => void
}

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={`question-form-field${wide ? ' question-form-field--wide' : ''}`}><span>{label}</span>{children}</label>
}

// 문항 JSON을 읽지 않고도 비개발자가 질문, 답, 분류, 근거와 분기를 고칠 수 있다.
export default function QuestionStructuredEditor({ question, stories, onChange }: QuestionStructuredEditorProps) {
  const story = stories.find((item) => item.id === question.storyId)
  const branchScenes = story?.scenes.filter((scene) => scene.type === 'branch') ?? []
  const endings = story?.scenes.filter((scene) => scene.type === 'ending') ?? []

  function update(patch: Partial<QuestionBankQuestion>) {
    onChange({ ...question, ...patch })
  }

  function toggleValue<T extends string>(values: T[], value: T): T[] {
    return values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
  }

  function updateBranchCondition(index: number, condition: BranchCondition) {
    update({ branchConditions: question.branchConditions.map((item, itemIndex) => itemIndex === index ? condition : item) })
  }

  return (
    <div className="question-form">
      <div className="question-form-grid">
        <Field label="문항 ID"><input value={question.questionId} readOnly aria-label="문항 ID (고정)" /></Field>
        <Field label="학습 개념 ID"><input value={question.conceptId} onChange={(event) => update({ conceptId: event.target.value })} /></Field>
        <Field label="변형 묶음 ID"><input value={question.variantGroupId} onChange={(event) => update({ variantGroupId: event.target.value })} /></Field>
        <Field label="동화"><select value={question.storyId} onChange={(event) => { const next = stories.find((item) => item.id === event.target.value); update({ storyId: event.target.value, storyVersion: next?.version ?? '', sceneId: next?.startSceneId ?? '', evidenceSceneIds: [], presentAtSceneIds: undefined, requiresEndingIds: [], branchConditions: [] }) }}>{stories.map((item) => <option value={item.id} key={item.id}>{item.title} · {item.version}</option>)}</select></Field>
        <Field label="질문 버전"><input value={question.questionVersion} onChange={(event) => update({ questionVersion: event.target.value })} /></Field>
        <Field label="동화 버전"><input value={question.storyVersion} readOnly aria-label="동화 버전 (story.json 기준)" /></Field>
        <Field label="배치 장면"><select value={question.sceneId} onChange={(event) => update({ sceneId: event.target.value })}>{(story?.scenes ?? []).map((scene) => <option value={scene.id} key={scene.id}>{scene.id} · {scene.title}</option>)}</select></Field>
        <Field label="난이도"><select value={question.difficulty} onChange={(event) => update({ difficulty: event.target.value as QuestionBankQuestion['difficulty'] })}>{LEVELS.map((level) => <option key={level}>{level}</option>)}</select></Field>
        <Field label="답변 방식"><select value={question.responseType} onChange={(event) => {
          const responseType = event.target.value as QuestionBankQuestion['responseType']
          if (responseType === 'open_ended') {
            update({ responseType, choices: undefined, correctAnswerIndex: undefined, acceptedAnswers: [] })
          } else {
            update({ responseType, choices: question.choices?.length ? question.choices : ['', ''], correctAnswerIndex: question.correctAnswerIndex ?? 0 })
          }
        }}><option value="multiple_choice">객관식</option><option value="open_ended">개방형</option></select></Field>
        <Field label="생성 출처"><input value={question.generationSource} onChange={(event) => update({ generationSource: event.target.value })} /></Field>
        <Field label="질문" wide><textarea value={question.prompt} rows={3} onChange={(event) => update({ prompt: event.target.value })} /></Field>
        {question.responseType === 'multiple_choice' && <>
          <Field label="선택지 (한 줄에 하나)" wide><textarea value={(question.choices ?? []).join('\n')} rows={4} onChange={(event) => {
            const choices = event.target.value.split('\n').map((item) => item.trim()).filter(Boolean)
            const correctAnswerIndex = Math.min(question.correctAnswerIndex ?? 0, Math.max(0, choices.length - 1))
            update({ choices, correctAnswerIndex, acceptedAnswers: choices[correctAnswerIndex] ? [choices[correctAnswerIndex]] : [] })
          }} /></Field>
          <Field label="정답"><select value={question.correctAnswerIndex ?? ''} onChange={(event) => {
            const correctAnswerIndex = Number(event.target.value)
            update({ correctAnswerIndex, acceptedAnswers: [question.choices?.[correctAnswerIndex] ?? ''] })
          }}>{(question.choices ?? []).map((choice, index) => <option value={index} key={`${index}-${choice}`}>{String.fromCharCode(65 + index)} · {choice || '(빈 선택지)'}</option>)}</select></Field>
          <Field label="허용 답안 (한 줄에 하나)"><textarea value={question.acceptedAnswers.join('\n')} rows={3} onChange={(event) => update({ acceptedAnswers: event.target.value.split('\n').map((item) => item.trim()).filter(Boolean) })} /></Field>
        </>}
        <Field label="해설" wide><textarea value={question.explanation ?? ''} rows={2} onChange={(event) => update({ explanation: event.target.value })} /></Field>
        <Field label="주 평가 영역"><select value={question.primaryAssessmentArea ?? ''} onChange={(event) => update({ primaryAssessmentArea: (event.target.value || null) as LiteracyDomain | null })}><option value="">미분류 · 검수 필요</option>{LITERACY_DOMAINS.map((area) => <option key={area}>{area}</option>)}</select></Field>
        <Field label="정답 근거 유형"><select value={question.evidenceType ?? ''} onChange={(event) => update({ evidenceType: event.target.value ? event.target.value as QuestionBankQuestion['evidenceType'] : null })}><option value="">미지정 · 검수 필요</option><option value="명시적">명시적</option><option value="함축적">함축적</option></select></Field>
        <Field label="보조 평가 영역" wide><div className="question-form-checks">{LITERACY_DOMAINS.map((area) => <label key={area}><input type="checkbox" checked={question.supplementaryAssessmentAreas.includes(area)} onChange={() => update({ supplementaryAssessmentAreas: toggleValue(question.supplementaryAssessmentAreas, area) })} />{area}</label>)}</div></Field>
        <Field label="이야기 구성 요소" wide><div className="question-form-checks">{COMPONENTS.map((item) => <label key={item}><input type="checkbox" checked={question.storyComponents.includes(item)} onChange={() => update({ storyComponents: toggleValue(question.storyComponents, item) })} />{item}</label>)}</div></Field>
        <Field label="정답 근거 장면" wide><div className="question-form-checks">{(story?.scenes ?? []).map((scene) => <label key={scene.id}><input type="checkbox" checked={question.evidenceSceneIds.includes(scene.id)} onChange={() => update({ evidenceSceneIds: toggleValue(question.evidenceSceneIds, scene.id) })} />{scene.id} · {scene.title}</label>)}</div></Field>
        <Field label="출제 장면 제한" wide><div className="question-form-checks">{(story?.scenes ?? []).map((scene) => {
          const placements = question.presentAtSceneIds?.length ? question.presentAtSceneIds : [question.sceneId]
          return <label key={scene.id}><input type="checkbox" checked={placements.includes(scene.id)} onChange={() => {
            const next = toggleValue(placements, scene.id)
            update({ presentAtSceneIds: next.length === 1 && next[0] === question.sceneId ? undefined : next })
          }} />{scene.id}</label>
        })}</div></Field>
        {question.requiresEndingIds !== undefined && <Field label="먼저 발견해야 할 결말" wide><div className="question-form-checks">{endings.map((scene) => <label key={scene.id}><input type="checkbox" checked={question.requiresEndingIds?.includes(scene.id) ?? false} onChange={() => update({ requiresEndingIds: toggleValue(question.requiresEndingIds ?? [], scene.id) })} />{scene.id} · {scene.title}</label>)}</div></Field>}
        <Field label="분기 출제 조건" wide><div className="question-branch-conditions">{question.branchConditions.map((condition, index) => {
          const branch = branchScenes.find((scene) => scene.id === condition.branchSceneId)
          return <div className="question-branch-condition" key={`${condition.branchSceneId}-${index}`}><div className="question-branch-condition__top"><select aria-label="조건 분기 장면" value={condition.branchSceneId} onChange={(event) => updateBranchCondition(index, { branchSceneId: event.target.value, choiceIds: [] })}>{branchScenes.map((scene) => <option key={scene.id} value={scene.id}>{scene.id} · {scene.title}</option>)}</select><button type="button" className="button button--text" onClick={() => update({ branchConditions: question.branchConditions.filter((_, itemIndex) => itemIndex !== index) })}>조건 삭제</button></div><div className="question-form-checks">{(branch?.branch?.choices ?? []).map((choice) => <label key={choice.id}><input type="checkbox" checked={condition.choiceIds.includes(choice.id)} onChange={() => updateBranchCondition(index, { ...condition, choiceIds: toggleValue(condition.choiceIds, choice.id) })} />{choice.label}</label>)}</div></div>
        })}{branchScenes.length > 0 && <button type="button" className="button button--soft button--small" onClick={() => update({ branchConditions: [...question.branchConditions, { branchSceneId: branchScenes[0].id, choiceIds: [] }] })}>분기 조건 추가</button>}</div></Field>
        {question.responseType === 'open_ended' && <>
          <Field label="참여 인정 문장"><input value={question.feedback?.acknowledgement ?? ''} onChange={(event) => update({ feedback: { acknowledgement: event.target.value, evidencePrompt: question.feedback?.evidencePrompt ?? '', followUpPrompt: question.feedback?.followUpPrompt } })} /></Field>
          <Field label="근거 찾기 안내"><input value={question.feedback?.evidencePrompt ?? ''} onChange={(event) => update({ feedback: { acknowledgement: question.feedback?.acknowledgement ?? '', evidencePrompt: event.target.value, followUpPrompt: question.feedback?.followUpPrompt } })} /></Field>
          <Field label="이어 묻기"><input value={question.feedback?.followUpPrompt ?? ''} onChange={(event) => update({ feedback: { acknowledgement: question.feedback?.acknowledgement ?? '', evidencePrompt: question.feedback?.evidencePrompt ?? '', followUpPrompt: event.target.value } })} /></Field>
        </>}
      </div>
      {question.metadataReviewStatus === 'review' && <p className="question-form-note">기존 공개 문항의 새 분류는 아직 검수되지 않았어요. 실제 내용을 확인한 뒤 평가 영역·구성 요소·근거 유형을 지정해 주세요.</p>}
    </div>
  )
}
