import { useCallback, useEffect, useRef, useState } from 'react'
import { Eraser, RotateCcw, RotateCw, Save, Trash2 } from 'lucide-react'
import { handwritingDocumentId, loadHandwriting, saveHandwriting, type InkStroke } from '../services/handwritingStorage'

interface HandwritingCanvasProps {
  sessionId: string
  questionId: string
  onSaved: (documentId: string, hasInk: boolean, persisted: boolean) => void
}

interface CanvasHistory {
  strokes: InkStroke[]
  redo: InkStroke[]
}

// 터치·마우스·펜의 원본 획을 보존하고 크기 변경에도 비율 좌표로 다시 그린다.
export default function HandwritingCanvas({ sessionId, questionId, onSaved }: HandwritingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointerStrokeRef = useRef<InkStroke | null>(null)
  const onSavedRef = useRef(onSaved)
  const [history, setHistory] = useState<CanvasHistory>({ strokes: [], redo: [] })
  const [loaded, setLoaded] = useState(false)
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen')
  const [width, setWidth] = useState(5)
  const [saveMessage, setSaveMessage] = useState('필기를 불러오는 중이에요.')
  const documentId = handwritingDocumentId(sessionId, questionId)

  useEffect(() => { onSavedRef.current = onSaved }, [onSaved])

  useEffect(() => {
    let active = true
    loadHandwriting(documentId)
      .then((document) => {
        if (!active) return
        if (document) setHistory({ strokes: document.strokes, redo: [] })
        setSaveMessage(document ? '이전에 쓴 필기를 불러왔어요.' : '필기는 이 기기에 자동 저장돼요.')
      })
      .catch(() => {
        if (active) setSaveMessage('이 브라우저에서 필기 저장소를 열지 못했어요. 현재 화면에서 계속 쓸 수 있어요.')
      })
      .finally(() => { if (active) setLoaded(true) })
    return () => { active = false }
  }, [documentId])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const pixelRatio = window.devicePixelRatio || 1
    const desiredWidth = Math.round(rect.width * pixelRatio)
    const desiredHeight = Math.round(rect.height * pixelRatio)
    if (canvas.width !== desiredWidth || canvas.height !== desiredHeight) {
      canvas.width = desiredWidth
      canvas.height = desiredHeight
    }
    const context = canvas.getContext('2d')
    if (!context) return
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    context.clearRect(0, 0, rect.width, rect.height)
    const allStrokes = pointerStrokeRef.current ? [...history.strokes, pointerStrokeRef.current] : history.strokes
    for (const stroke of allStrokes) {
      if (!stroke.points.length) continue
      context.save()
      context.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over'
      context.strokeStyle = '#345244'
      context.lineWidth = stroke.width
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.beginPath()
      const first = stroke.points[0]
      context.moveTo(first.x * rect.width, first.y * rect.height)
      for (const point of stroke.points.slice(1)) context.lineTo(point.x * rect.width, point.y * rect.height)
      if (stroke.points.length === 1) context.lineTo(first.x * rect.width + 0.1, first.y * rect.height + 0.1)
      context.stroke()
      context.restore()
    }
  }, [history.strokes])

  useEffect(() => {
    redraw()
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(redraw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [redraw])

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(async () => {
      const canvas = canvasRef.current
      const previewDataUrl = canvas?.toDataURL('image/png')
      const hasInk = history.strokes.some((stroke) => stroke.tool === 'pen' && stroke.points.length > 0)
      try {
        await saveHandwriting({ id: documentId, sessionId, questionId, strokes: history.strokes, previewDataUrl, updatedAt: new Date().toISOString() })
        onSavedRef.current(documentId, hasInk, true)
        setSaveMessage('필기 원본을 이 기기에 저장했어요.')
      } catch {
        // 저장 공간을 쓸 수 없어도 현재 입력을 화면에서 계속하고 데이터 손실 가능성을 알린다.
        onSavedRef.current(documentId, hasInk, false)
        setSaveMessage('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.')
      }
    }, 500)
    return () => window.clearTimeout(timer)
  }, [documentId, history.strokes, loaded, questionId, sessionId])

  function normalizedPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
      pressure: event.pressure || 0.5,
    }
  }

  function startStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pointerStrokeRef.current = { points: [normalizedPoint(event)], width: tool === 'eraser' ? width * 4 : width, tool }
    redraw()
  }

  function addStrokePoint(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!pointerStrokeRef.current) return
    event.preventDefault()
    pointerStrokeRef.current.points.push(normalizedPoint(event))
    redraw()
  }

  function finishStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!pointerStrokeRef.current) return
    const finished = pointerStrokeRef.current
    pointerStrokeRef.current = null
    setHistory((current) => ({ strokes: [...current.strokes, finished], redo: [] }))
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function undo() {
    setHistory((current) => {
      if (!current.strokes.length) return current
      return { strokes: current.strokes.slice(0, -1), redo: [...current.redo, current.strokes[current.strokes.length - 1]] }
    })
  }

  function redo() {
    setHistory((current) => {
      if (!current.redo.length) return current
      return { strokes: [...current.strokes, current.redo[current.redo.length - 1]], redo: current.redo.slice(0, -1) }
    })
  }

  function clearCanvas() {
    if (!history.strokes.length) return
    if (!window.confirm('쓴 필기를 모두 지울까요? 저장된 원본도 빈 필기로 바뀝니다.')) return
    setHistory({ strokes: [], redo: [] })
  }

  return (
    <section className="handwriting-panel" aria-label="손글씨 답변 영역">
      <div className="ink-toolbar">
        <div className="ink-tool-group" aria-label="필기 도구">
          <button type="button" className={`ink-tool${tool === 'pen' ? ' is-active' : ''}`} onClick={() => setTool('pen')}>펜</button>
          <button type="button" className={`ink-tool${tool === 'eraser' ? ' is-active' : ''}`} onClick={() => setTool('eraser')}><Eraser size={15} /> 지우개</button>
          <label className="ink-width">굵기 <select value={width} onChange={(event) => setWidth(Number(event.target.value))}><option value={3}>얇게</option><option value={5}>보통</option><option value={9}>굵게</option></select></label>
        </div>
        <div className="ink-tool-group">
          <button type="button" className="ink-icon" onClick={undo} disabled={!history.strokes.length} aria-label="마지막 획 되돌리기" title="되돌리기"><RotateCcw size={16} /></button>
          <button type="button" className="ink-icon" onClick={redo} disabled={!history.redo.length} aria-label="되돌린 획 다시 실행" title="다시 실행"><RotateCw size={16} /></button>
          <button type="button" className="ink-icon ink-icon--clear" onClick={clearCanvas} disabled={!history.strokes.length} aria-label="전체 필기 지우기" title="전체 지우기"><Trash2 size={16} /></button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        className="handwriting-canvas"
        width={900}
        height={420}
        aria-label="손가락이나 펜으로 답을 쓰는 공간"
        onPointerDown={startStroke}
        onPointerMove={addStrokePoint}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
      <div className="ink-footer"><span>{saveMessage}</span><span><Save size={13} /> {history.strokes.length}획 보관</span></div>
    </section>
  )
}
