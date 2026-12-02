# 동화 음성 설정과 장면 음원 등록

## 현재 앱이 재생하는 음성

- **브라우저 한국어 음성**은 사용 중인 브라우저가 `speechSynthesis.getVoices()`로 돌려준 음성 중 언어가 한국어(`ko`로 시작)인 항목만 표시합니다. 목소리 이름과 기기 음성 여부도 실제 브라우저 정보를 사용합니다. 브라우저·운영체제에 음성이 없으면 목록을 만들거나 가짜 목소리를 추가하지 않습니다.
- 브라우저 음성 목록에서 목소리를 고른 뒤 **선택한 브라우저 음성 미리 듣기**를 누르면 모든 목소리에 같은 문장(“안녕하세요. 이야기 탐험대와 함께 동화를 읽어 봐요.”)을 들려줍니다.
- 브라우저 음성, 등록 음성 선택, 읽기 속도는 현재 브라우저의 `localStorage`에 따로 저장합니다. 다른 기기나 브라우저와 설정을 동기화하지 않습니다.
- **등록된 장면 음성**은 `assets.json`에 연결한 MP3/WAV 파일입니다. Python 오픈소스 TTS 또는 Azure Speech에서 준비한 파일을 로컬 프로젝트에 등록할 수 있지만, 앱은 이 서비스들에 접속하거나 과금 API를 호출하지 않습니다. 이 데이터셋에는 현재 장면 오디오가 없어 처음에는 브라우저 TTS가 대체 재생 수단입니다.
- 등록 음성 프로필을 선택하면 현재 장면에 그 음성의 승인 파일이 있을 때 파일을 재생합니다. 파일이 없거나 재생 오류가 나면 선택한 브라우저 한국어 음성으로 읽습니다. 장면이 바뀌거나 화면을 나가면 이전 재생을 취소합니다.

## 파일 생성 명세 준비

명세 도구는 원고 텍스트, 이야기 버전, SHA-256 해시, 음성 정보, 예상 MP3/WAV 경로를 JSON으로 만듭니다. **음성 모델을 실행하지 않고 API를 호출하지도 않습니다.**

```powershell
python python\prepare_tts_manifest.py `
  --story content\stories\rabbit-and-turtle\story.json `
  --provider python-open-source `
  --voice-id 실제-모델-음성-ID `
  --voice-name 화면에-보일-음성-이름 `
  --format mp3
```

Azure 파일용 명세는 `--provider azure-speech`를 지정합니다. 출력은 기본적으로 동화 폴더의 `tts-manifest.json`입니다. ID에는 영문·숫자·점·밑줄·하이픈만 사용할 수 있습니다.

이 파일을 실제 모델용 일괄 생성기에 전달해 파일을 만든 뒤, 생성된 파일을 manifest의 `/audio/...` 경로와 같은 위치 아래 `public/audio/`에 둡니다. 각 장면의 `tracks` 항목에서 생성기 입력용 `sceneId`, `text` 필드만 빼고 나머지를 해당 장면 에셋의 `audioTracks` 배열에 등록합니다. 음성 비교용 파일도 같은 `previewText`의 MP3/WAV로 만들고 `previewAudioPath` 위치에 둡니다. 문장·음원을 검토한 뒤 `status`를 `approved`로 바꾸면 화면 선택지에 나타납니다. 검토 전에는 `draft`로 둡니다.

예시 구조:

```json
{
  "assetId": "S01",
  "sceneId": "S01",
  "imagePath": "/images/stories/rabbit-and-turtle/s01.svg",
  "altText": "숲속의 토끼와 거북이",
  "assetStatus": "temporary",
  "attribution": "프로젝트 임시 삽화",
  "audioTracks": [
    {
      "voiceId": "ko_voice_a",
      "voiceName": "한국어 음성 A",
      "language": "ko-KR",
      "provider": "python-open-source",
      "audioPath": "/audio/stories/rabbit-and-turtle/s01/ko_voice_a.mp3",
      "format": "mp3",
      "storyVersion": "2.0.0",
      "sceneTextSha256": "manifest가 계산한 64자리 해시",
      "status": "draft",
      "previewAudioPath": "/audio/stories/rabbit-and-turtle/previews/ko_voice_a.mp3",
      "previewText": "안녕하세요. 이야기 탐험대와 함께 동화를 읽어 봐요."
    }
  ]
}
```

동화 문장이나 버전을 고친 뒤에는 오래된 파일을 승인 상태로 둘 수 없습니다. manifest를 새로 만들고 음원을 다시 준비해야 합니다. 연결 파일·확장자·버전·해시·공통 미리보기 문장은 다음 검사로 확인합니다.

```powershell
python -X utf8 python\validate_dataset.py
python -X utf8 -m unittest discover -s python -p "test_*.py"
npm run typecheck
npm run build
```
