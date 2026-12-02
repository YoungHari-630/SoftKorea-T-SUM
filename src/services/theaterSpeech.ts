/** 기존 브라우저 TTS와 저장된 음성·속도 설정을 프롤로그 대사에도 사용한다. */
export function cancelTheaterSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
}

export function speakTheaterLine(
  text: string,
  voices: SpeechSynthesisVoice[],
  preferences: { browserVoiceURI: string | null; rate: number },
  onError?: () => void,
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return false
  const koreanVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('ko'))
  const voice = koreanVoices.find((item) => item.voiceURI === preferences.browserVoiceURI) ?? koreanVoices[0]
  if (!voice) return false

  cancelTheaterSpeech()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = voice.lang || 'ko-KR'
  utterance.voice = voice
  utterance.rate = preferences.rate
  utterance.onerror = () => onError?.()
  window.speechSynthesis.speak(utterance)
  return true
}
