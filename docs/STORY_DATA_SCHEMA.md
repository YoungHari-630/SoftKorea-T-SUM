# 동화 JSON 데이터 형식

각 동화는 `content/stories/{story_id}/`의 JSON 파일 3개와 원전 기록으로 관리합니다. 화면 컴포넌트에 동화 문장·선택지·문항을 직접 넣지 않습니다. 필드 예시는 `content/templates/`에 있습니다.

## `story.json`

| 필드 | 형식 | 설명 |
|---|---|---|
| `id` | 문자열 | 앱 전체에서 고유한 이야기 ID. 폴더 이름과 같아야 합니다. |
| `version` | 문자열 | 이야기 원고 버전. 변경 기록을 추적합니다. |
| `title`, `introduction` | 문자열 | 도서관과 상세 화면에서 쓰는 제목·소개 |
| `originalSource` | 문자열 | 원전 또는 이용한 판본 |
| `adaptationNotes` | 문자열 | 각색 범위, 창작한 장면, 검토 기록 요약 |
| `contentStatus` | 문자열 | `draft`, `review`, `approved`, `published` 중 하나 |
| `targetGrades` | 숫자 배열 | 권장 대상 학년 |
| `recommendedLevel` | 문자열 | `새싹길`, `꽃잎길`, `별빛길` |
| `estimatedMinutes` | 숫자 | 예상 읽기 시간(분) |
| `startSceneId` | 문자열 | 첫 장면 ID |
| `scenes` | 장면 배열 | 장면 본문과 이야기 연결 그래프 |

장면의 공통 필드는 `id`, `type`, `title`, `paragraphs`, `assetId`입니다. `type`은 `narration`, `branch`, `ending` 중 하나입니다. 일반 장면은 `nextSceneId`를 지정합니다. 분기 장면은 `{ "branch": { "prompt": "...", "choices": [...] } }`를 가지며 각 선택지는 고유 `id`, 표시 문장 `label`, 선택 후 `targetSceneId`를 포함합니다. 끝 장면은 `endingKind`를 `original` 또는 `creative`로 표시하고 다음 장면을 지정하지 않습니다.

결말 수와 진행 순서는 그래프에서 계산하므로 `sceneOrder`, `endingSceneIds`, 수동 결말 개수 필드는 만들지 않습니다. 그래프는 순환 없이 모든 도달 경로가 결말에서 끝나야 합니다. 여러 장면이 같은 노드를 가리키면 합류 경로가 됩니다.

## `questions.json`

질문은 배열로 저장합니다. 필수 연결 필드는 `id`, `questionVersion`, `storyId`, `sceneId`, `evidenceSceneIds`, `skillType`, `skillSubtype`, `difficulty`, `responseType`, `prompt`입니다. 문항 ID는 앱 전체에서 고유해야 합니다.

객관식 예시 필드:

```json
{
  "id": "forest-friends-Q001",
  "questionVersion": "1.0.0",
  "storyId": "forest-friends",
  "sceneId": "forest-start",
  "evidenceSceneIds": ["forest-start"],
  "skillType": "내용 이해",
  "skillSubtype": "명시 정보 찾기",
  "difficulty": "새싹길",
  "responseType": "multiple_choice",
  "prompt": "주인공은 무엇을 보았나요?",
  "choices": ["달", "나무", "강"],
  "correctAnswerIndex": 1,
  "explanation": "본문에 나무를 보았다고 나와 있어요.",
  "evidenceText": "본문에서 질문의 단서를 찾아보세요."
}
```

`correctAnswerIndex`는 0부터 시작합니다. `evidenceSceneIds`는 문제를 풀기 전에 모든 경로에서 읽은 장면만 가리켜야 합니다. `evidenceText`는 화면에 단서로 보여줄 수 있고, Python 검증기는 문장 자체의 의미상 일치 여부 대신 장면 연결을 확인합니다.

문제은행 필드는 위 레거시 문항 필드에 추가합니다. 기존 운영 `questions.json`은 유지하며, 추가된 영구 후보는 선택 파일 `question-bank.json`에 배열로 관리할 수 있습니다. `questionId`는 기존 앱 문항 `id`와 같은 안정 ID이고, `conceptId`는 학습 목표 ID, `variantGroupId`는 그 목표를 표현한 변형 묶음 ID입니다. `storyVersion`은 정답 근거가 연결된 이야기 버전입니다. `primaryAssessmentArea`에는 사실 확인, 어휘·표현, 사건 연결, 추론·예측, 평가·적용 중 하나를 지정하고, 필요한 경우 `supplementaryAssessmentAreas`에 보조 영역을 넣습니다. `storyComponents`에는 인물, 배경, 행동, 감정, 인과관계, 결과·해결, 예측 중 관련 요소를 넣습니다. `evidenceType`은 명시적 또는 함축적입니다.

`branchConditions`는 분기 장면과 허용되는 선택지 ID를 묶어 출제 가능 경로를 한정합니다. `acceptedAnswers`는 정답 문장 또는 허용 답안 배열이며, 객관식은 `correctAnswerIndex`를 계속 사용합니다. `generationSource`에는 수동 작성 또는 후보 생성 출처를 기록합니다. `reviewStatus`는 `draft`, `review`, `approved`, `published`, `rejected` 중 하나입니다. 새 문항은 승인 또는 공개 상태일 때만 출제됩니다. 기존 공개 문항은 레거시 데이터 호환 경로에서 그대로 작동하고, 누락된 분류는 자동 추정하지 않고 메타데이터 검수 대기로 표시합니다.

같은 개념을 묻는 질문 문장 변형은 같은 `conceptId`로 연결합니다. 학습 기록은 익명 프로필에 출제된 문항·개념·변형 그룹과 객관식 첫 응답을 남깁니다. 우선 출제는 새 개념, 평가 영역 분산, 미출제 변형, 복습 필요 개념 순으로 정렬합니다. 선택 장면마다 객관식 한 문항과 개방형 한 문항까지 제시해 반복 실행에서 아직 만나지 못한 질문을 먼저 보여줍니다.

결말 비교처럼 여러 번의 탐험에 걸친 질문은 선택 필드 `presentAtSceneIds`에 질문을 보여 줄 결말 장면을 지정하고, `requiresEndingIds`에 먼저 발견해야 할 결말 ID를 두 개 이상 적습니다. 이 질문은 해당 결말이 이전 기록에 있거나 현재 세션에서 실제로 방문한 경우에만 나타납니다. `evidenceSceneIds`에는 비교할 모든 결말을 넣습니다.

개방형 질문은 `responseType: "open_ended"`로 설정하고 선택지나 정답 인덱스를 넣지 않습니다. 미리 준비한 `feedback.acknowledgement`, `feedback.evidencePrompt`, 선택적인 `followUpPrompt`를 둡니다. `writingHelp`에는 `keywords`, `sentenceStarter`, `freeWritePrompt`를 둘 수 있습니다. `rubricId`는 향후 수동 검토 기준을 참조할 선택 필드이며, 앱은 자유 답변을 자동 채점하지 않습니다.

## `assets.json`

각 에셋 항목은 `assetId`, `sceneId`, `imagePath`, `altText`, `assetStatus`, `attribution`을 가집니다. `imagePath`는 `public/` 기준 URL 경로이며 실제 파일이 있어야 합니다. `assetStatus`는 `temporary` 또는 `approved`입니다. 임시 이미지면 화면에 임시 그림임을 표시합니다.

`audioTracks`는 선택 필드이며, 장면마다 음성별 오디오 파일 연결을 배열로 관리합니다. 상세 예시와 파일 생성 순서는 [TTS_AUDIO_GUIDE.md](TTS_AUDIO_GUIDE.md)를 따릅니다. 한 트랙은 아래 정보를 담습니다.

| 필드 | 설명 |
|---|---|
| `voiceId`, `voiceName`, `language` | 음성 프로필의 안정 ID, 화면 표시 이름, 언어 태그 (`ko-KR` 등) |
| `provider` | 파일을 준비한 `python-open-source` 또는 `azure-speech` |
| `audioPath`, `format` | `public/` 기준 MP3/WAV 경로와 형식 |
| `storyVersion`, `sceneTextSha256` | 파일이 만들어진 원고 버전과 장면 제목·문단 해시. 원고가 바뀌면 낡은 음원을 검증기가 찾아냅니다. |
| `status` | `draft` 또는 `approved`. 승인된 파일만 재생 선택지로 나타납니다. |
| `previewAudioPath`, `previewText` | 음성 간 비교용 공통 예시 문장과 그 오디오 파일. 승인 음원은 두 값을 등록해야 합니다. |

예를 들어 `{ "audioTracks": [] }`는 장면에 별도 파일이 없음을 뜻하며 기존 브라우저 TTS가 사용됩니다. 승인된 오디오가 선택된 음성의 장면에 있으면 파일을 재생하고, 없거나 재생할 수 없으면 선택한 브라우저 음성으로 전환합니다. 브라우저 음성 목록은 각 기기의 Web Speech API가 실제 반환한 한국어 음성만 보여 줍니다.

## `catalog.json`

`content/stories/catalog.json`의 각 항목은 `id`, `title`, `introduction`, `contentStatus`, `targetGrades`, `estimatedMinutes`를 가집니다. 검토 중인 후보는 `draft`로 목록에만 나타냅니다. 실행 가능한 동화는 카탈로그와 `story.json` 모두 `published`여야 합니다.

## 세션 기록

브라우저 내 익명 진행 세션은 `schemaVersion: 2`로 저장합니다. story/version, 실제 방문 장면, 선택 기록, 단계, 첫 응답, 재시도 횟수, 힌트, 답변 방식, 개방형 참여 여부, 필기 참조, OCR 상태, 재탐험과 새 결말 여부를 포함할 수 있습니다. Explorer 프로필은 `schemaVersion: 3`이며 동화별로 출제한 `questionId`, `conceptId`, 변형 그룹, 평가 영역과 첫 응답 복습 필요 여부를 추가로 보존합니다. 사용자 이름 등 개인 식별 정보는 넣지 않습니다. 손글씨 획 원본은 세션 JSON과 분리해 IndexedDB에 보관합니다.
