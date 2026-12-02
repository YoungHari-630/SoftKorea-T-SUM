export interface InkPoint {
  x: number
  y: number
  pressure: number
}

export interface InkStroke {
  points: InkPoint[]
  width: number
  tool: 'pen' | 'eraser'
}

export interface HandwritingDocument {
  id: string
  sessionId: string
  questionId: string
  strokes: InkStroke[]
  previewDataUrl?: string
  updatedAt: string
}

const DATABASE_NAME = 'story-explorers-handwriting'
const STORE_NAME = 'answer-documents'

// 필기 획을 localStorage 진행 정보와 분리해 IndexedDB에 저장한다.
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('이 브라우저는 IndexedDB를 지원하지 않습니다.'))
      return
    }
    const request = window.indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('필기 저장소를 열지 못했습니다.'))
  })
}

export function handwritingDocumentId(sessionId: string, questionId: string): string {
  return `${sessionId}:${questionId}`
}

export async function loadHandwriting(id: string): Promise<HandwritingDocument | undefined> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly')
    const request = transaction.objectStore(STORE_NAME).get(id)
    request.onsuccess = () => resolve(request.result as HandwritingDocument | undefined)
    request.onerror = () => reject(request.error ?? new Error('저장한 필기를 읽지 못했습니다.'))
    transaction.oncomplete = () => database.close()
  })
}

export async function saveHandwriting(document: HandwritingDocument): Promise<void> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(document)
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error('필기를 저장하지 못했습니다.')) }
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('필기 저장이 중단되었습니다.')) }
  })
}

// 확인된 초기화 요청 때 이 origin에 저장된 필기 문서만 모두 지운다.
export async function clearHandwritingDocuments(): Promise<void> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).clear()
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error('필기 저장소를 초기화하지 못했습니다.')) }
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('필기 저장소 초기화가 중단되었습니다.')) }
  })
}
