import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'

interface RecognitionAlternative { transcript: string }
interface RecognitionResult extends ArrayLike<RecognitionAlternative> { isFinal: boolean }
interface RecognitionEvent extends Event { results: ArrayLike<RecognitionResult> }
interface RecognitionErrorEvent extends Event { error: string }
interface RecognitionInstance {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionConstructor = new () => RecognitionInstance
type SpeechWindow = Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }

interface SpeechAnswerInputProps {
  value: string
  confirmed: boolean
  onChange: (value: string) => void
  onConfirm: () => void
  onRecordingChange?: (recording: boolean) => void
}

// 사용자가 직접 마이크를 눌렀을 때만 브라우저 한국어 음성 인식을 시작한다.
export default function SpeechAnswerInput({ value, confirmed, onChange, onConfirm, onRecordingChange }: SpeechAnswerInputProps) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [message, setMessage] = useState('')
  const recognitionRef = useRef<RecognitionInstance | null>(null)

  useEffect(() => {
    const speechWindow = window as SpeechWindow
    setSupported(Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition))
    return () => recognitionRef.current?.stop()
  }, [])
  useEffect(() => {
    onRecordingChange?.(listening)
    return () => { if (listening) onRecordingChange?.(false) }
  }, [listening, onRecordingChange])

  function toggleSpeech() {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const speechWindow = window as SpeechWindow
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) {
      setMessage('이 브라우저에서는 음성 인식을 지원하지 않아요. 아래 칸에 직접 입력할 수 있어요.')
      return
    }
    const recognition = new Recognition()
    recognition.lang = 'ko-KR'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => {
      const lastResult = event.results[event.results.length - 1]
      if (lastResult?.[0]) {
        onChange(`${value}${value ? ' ' : ''}${lastResult[0].transcript.trim()}`)
        setMessage('인식한 문장을 확인하고 필요하면 고쳐 주세요.')
      }
    }
    recognition.onerror = (event) => {
      setListening(false)
      setMessage(event.error === 'not-allowed' ? '마이크 사용이 허용되지 않았어요. 권한을 확인하거나 글로 답해 주세요.' : '목소리를 듣지 못했어요. 다시 말하거나 글로 입력해 주세요.')
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
      setMessage('말씀해 주세요. 마이크 권한은 이 버튼을 눌렀을 때만 요청돼요.')
    } catch {
      setListening(false)
      setMessage('음성 인식을 시작하지 못했어요. 글로 답해 주세요.')
    }
  }

  return (
    <div className="speech-answer-panel">
      {supported ? <button type="button" className={`button ${listening ? 'button--recording' : 'button--soft'}`} onClick={toggleSpeech}>
        {listening ? <MicOff size={17} /> : <Mic size={17} />} {listening ? '말하기 멈추기' : '말하기 시작'}
      </button> : <p className="speech-fallback">이 브라우저는 음성 인식을 지원하지 않아요. 글로 답을 적으면 계속할 수 있어요.</p>}
      <label className="form-label">인식한 문장 확인 및 수정<textarea value={value} onChange={(event) => onChange(event.target.value)} rows={4} placeholder="말한 내용이 여기에 나타나요. 바로 글로 적어도 괜찮아요." /></label>
      {message && <p className="speech-status" role="status">{message}</p>}
      <button type="button" className="button button--soft button--small" disabled={!value.trim()} onClick={onConfirm}>{confirmed ? '문장을 확인했어요' : '이 문장으로 답할게요'}</button>
    </div>
  )
}
