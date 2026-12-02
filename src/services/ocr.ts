export type OcrStatus = 'not-connected' | 'recognized' | 'needs-review'

export interface OcrResult {
  status: OcrStatus
  text?: string
  message: string
}

// OCR 서비스 연결 지점이다. 현재는 필기 데이터를 서버로 보내지 않는다.
export async function recognizeHandwriting(): Promise<OcrResult> {
  return {
    status: 'not-connected',
    message: '문자 인식 서비스는 연결되어 있지 않아요. 필기 원본은 이 기기에 저장됩니다.',
  }
}
