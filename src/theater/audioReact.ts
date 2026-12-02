import { useEffect, useState, useSyncExternalStore } from 'react'
import { TheaterAudio } from './audio'

const unsubscribe = () => () => undefined
const emptyState = new TheaterAudio().getSnapshot()
const getEmptyState = () => emptyState

/** 한 공간 트리에서 공유하는 믹서 인스턴스와 구독 상태를 제공한다. */
export function useTheaterAudio() {
  const [audio, setAudio] = useState<TheaterAudio | null>(null)
  useEffect(() => {
    // StrictMode 재시작에서도 종료된 오디오 컨텍스트를 재사용하지 않는다.
    const mixer = new TheaterAudio()
    setAudio(mixer)
    return () => mixer.dispose()
  }, [])
  const state = useSyncExternalStore(audio?.subscribe ?? unsubscribe, audio?.getSnapshot ?? getEmptyState, getEmptyState)
  return { audio, state }
}

