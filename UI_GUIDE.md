# 화면·UI 수정 안내

이 문서는 Figma 시안이나 화면 수정 요청을 반영할 때 변경할 파일을 안내합니다. 장면 원고와 질문은 React에 하드코딩하지 않고 `content/stories/`의 JSON 데이터에서 관리합니다.

## 화면별 위치

| 화면 | 구현 파일 | 화면 데이터·공통 코드 |
|---|---|---|
| 동화나라 도서관·열쇠·책 목록 | `src/pages/LibraryPage.tsx` | `content/stories/catalog.json`, `src/styles/global.css` |
| 동화 상세·잠김 안내 | `src/pages/StoryDetailPage.tsx` | `story.json`, 프로필 저장 로직 |
| 읽기 설정 | `src/pages/ReadingSetupPage.tsx` | 읽기 모드와 질문 단계 |
| 동화 읽기·TTS | `src/pages/StoryPage.tsx` | `src/components/StoryImage.tsx`, `TTSControls.tsx` |
| 객관식 질문 | `src/pages/QuizPage.tsx` | 동화 폴더의 `questions.json` |
| 개방형 질문·입력 선택 | `src/pages/OpenResponsePage.tsx` | `HandwritingCanvas.tsx`, `SpeechAnswerInput.tsx` |
| 분기 선택 | `src/pages/BranchPage.tsx` | 장면의 `branch.choices` |
| 결과·결말 도감·재탐험 | `src/pages/ResultPage.tsx` | `storyEngine.ts`, `App.tsx` |
| 전체 세션 흐름과 보상 | `src/App.tsx` | `src/services/persistence.ts` |

## 스타일 수정

공통 색상·레이아웃·버튼·반응형 규칙은 `src/styles/global.css`에서 수정합니다. 주요 디자인 변수는 파일 앞부분의 `:root`에 있습니다. 수정할 때는 키보드 `:focus-visible` 상태와 적절한 글자 대비를 유지하고 아래 화면 폭을 확인합니다.

- 휴대폰: 390 × 844
- 태블릿 세로: 768 × 1024
- 태블릿 가로: 1024 × 768
- 데스크톱: 1366 × 768

손글씨 영역은 `touch-action: none`을 유지해 필기 중 페이지 스크롤과 충돌하지 않게 합니다. 펜·손가락 입력, 지우개, 되돌리기, 다시 실행, 전체 지우기 확인, 저장 후 새로고침 복원을 확인합니다.

## 이야기 장면과 그림 변경

- 장면 문장·이동 그래프·분기: `content/stories/{story_id}/story.json`
- 문항·근거·해설·단계: `content/stories/{story_id}/questions.json`
- 이미지 경로·대체 텍스트·상태: `content/stories/{story_id}/assets.json`
- 실제 이미지 파일: `public/images/stories/{story_id}/`
- 원전·각색·권리 기록: `content/stories/{story_id}/source.md`

새 작품의 형식은 `content/templates/`와 [docs/STORY_DATA_SCHEMA.md](docs/STORY_DATA_SCHEMA.md)를 참고합니다. `ending` 장면 수는 그래프에서 자동으로 집계합니다. 동화·장면·문항 ID를 공개 후 임의로 바꾸면 저장 기록이 끊길 수 있습니다.

## 점수와 저장 동작

화면을 바꾸더라도 채점과 저장 규칙을 유지합니다.

- 객관식은 각 문항의 첫 응답으로 점수를 계산하고 재시도 선택은 따로 보존합니다.
- 제시된 미응답 객관식도 전체 분모에 남습니다.
- 이야기 선택과 개방형 답변은 자동 채점하지 않습니다.
- 개방형 답변 참여·힌트·입력 방식과 OCR 확인 상태를 익명 세션에 기록합니다.
- 손글씨 원본 획은 일반 세션 저장소와 분리된 IndexedDB에 둡니다.
- 진행 기록 초기화는 도서관의 초기화 버튼에서 별도 확인 후 현재 사이트 주소의 localStorage와 필기 IndexedDB만 지웁니다.

데이터 변경 후 `python python\validate_dataset.py`와 Python 테스트를 실행합니다. 화면 로직 변경 후 `npm run typecheck` 및 `npm run build`를 실행합니다.
