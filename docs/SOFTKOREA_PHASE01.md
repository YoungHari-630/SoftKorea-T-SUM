# 소프트한국 Phase 01 · 구현 현황과 디자인 적용 계획

2026-12-02 기준. 소스와 로컬 프로젝트 문서로 확인했다. **완료**는 표에 적은 범위의 동작 경로가 코드에 있다는 뜻이다. **부분 구현**은 기반이나 일부 동작이 있는 상태다. **미구현**은 현재 앱에 해당 실행 경로가 없는 상태다. 실기기 동작과 교육 성과는 별도로 검증한다.

## 현재 기술과 구조

| 항목 | 코드에서 확인한 내용 |
|---|---|
| 기술 | [package.json](../package.json)의 React 18, TypeScript 5.6, Vite 6, `lucide-react`. [main.tsx](../src/main.tsx)가 `global.css`와 `theater.css`를 차례로 불러온다. CSS 변수·미디어 쿼리와 React 상태를 사용한다. |
| 화면과 이동 | [App.tsx](../src/App.tsx)의 `screen` 상태로 프롤로그·도서관·상세·설정·세션·문항 검수 화면을 선택한다. 세션 내부는 읽기 → 질문 → 분기 또는 다음 장면 → 결과를 그래프와 `phase`로 결정한다. `HomePage.tsx`가 있지만 현재 App 렌더 경로는 프롤로그 또는 복원한 세션·도서관에서 시작한다. |
| 화면·에셋 | `src/pages/`는 화면, `src/components/`는 대본·삽화·선택지·필기·음성·커튼 등의 공통 요소, `src/services/`는 출제·저장·스토리 규칙을 둔다. 극장 공용 SVG와 동화별 장면 SVG는 `public/images/`에 있다. 극장 스타일에는 임시 토큰과 화면별 레이아웃·모션이 들어간다. |
| 저장 | [persistence.ts](../src/services/persistence.ts)의 origin별 localStorage는 현재 세션, 익명 프로필, 브라우저 문항 사본 및 검수 이력을 보관한다. [handwritingStorage.ts](../src/services/handwritingStorage.ts)는 필기 원본을 IndexedDB에 둔다. 프롤로그와 TTS 설정은 별도 키를 사용한다. |
| 애니메이션 | [ProloguePage.tsx](../src/pages/ProloguePage.tsx)·`TheaterCurtain`·`FadeTransition`과 [theater.css](../src/styles/theater.css)에 클래스 기반 전환, 타이머, 캐릭터 반복 키프레임, 동작 줄이기가 있다. `prologueScript.ts`에서 대사와 위치를 관리한다. 2.5D 공간 전환 시스템은 설계 대상이다. |
| 규칙과 검증 | [AGENTS.md](../AGENTS.md)는 한국어·데이터·채점·저장·검증 규칙을 정한다. [UI_GUIDE.md](../UI_GUIDE.md)는 화면과 수정 위치, [프롤로그 안내](THEATER_PROLOGUE_DESIGN.md)와 [콘텐츠 스키마](STORY_DATA_SCHEMA.md)는 기존 설계·데이터를 설명한다. `python/`에 데이터 검증·분석, `tests/`에 문제은행 단위 테스트가 있다. CI 브라우저 E2E는 확인되지 않았다. |

## 기능 구현 현황

| 기능 | 상태 | 코드 근거와 범위 |
|---|---|---|
| 프롤로그와 기본 탐색 | 완료 | 5장면, 임시 큐리 안내, 배지, 건너뛰기, 다시 보기. 이후 도서관으로 이동한다. 도서관·상세·읽기 설정과 이어 읽기가 있다. 로비·초대장 개봉은 다음 설계 범위다. |
| 동화 그래프·공개 상태·보상 | 완료 | [storyEngine.ts](../src/services/storyEngine.ts)와 App이 실제 경로와 결말을 계산한다. 이야기·카탈로그 모두 `published`일 때 플레이·해금할 수 있다. 최초 완독 열쇠, 발견 결말, 분기점 재탐험을 지원한다. |
| 콘텐츠 등록 | 부분 구현 | [카탈로그](../content/stories/catalog.json)는 공개 1편, 초안 후보 6편이다. 《토끼와 거북이》의 앱 데이터는 9장면(읽기 6·분기 1·결말 2), 객관식 9·개방형 4다. `content/drafts/`의 별도 검토 원고는 현재 앱 로딩 범위 밖이다. |
| 기존 채점·결과 | 완료 | [App.tsx](../src/App.tsx)와 [ResultPage.tsx](../src/pages/ResultPage.tsx)가 첫 객관식 응답, 미응답 포함 분모, 재시도·힌트·개방형 참여·경로·결말을 다룬다. 분기·개방형은 비채점이다. 실제와 시연은 `isDemo`로 표시하고 시연 완료를 보상·문항 학습 프로필에 집계하지 않는다. |
| 문항 분류·검수 | 부분 구현 | [questionBank.ts](../src/services/questionBank.ts)와 [types](../src/types/index.ts)에 기존 `skillType`·`skillSubtype`, 개념/변형 그룹, 주·보조 평가 영역, 이야기 요소, 명시·함축 근거, 경로·승인 조건이 있다. 기존 공개 문항은 호환 출제를 유지하며 새 분류 기본값은 검수 대기다. 새 라벨의 교육적 타당도·학년별 보정은 별도 검토다. |
| 문해력 기록·취약 영역·추천 | 부분 구현 | `recordQuestionPresentation`과 `recordFirstQuestionAnswer`가 익명 프로필에 이력과 개념별 첫 응답·`needsReview`를 저장한다. `eligibleQuestionsForScene`과 `selectQuestionsForScene`은 승인·장면·근거·단계·경로로 후보를 거르고 과거 출제·영역·복습 신호 등으로 순위를 정한다. 새싹길·꽃잎길·별빛길은 읽기 모드와 별개다. 결과의 유형별 집계 및 [Python 분석](../python/analyze_results.py)은 범위 내 참고값이다. 독립 연습 추천, 개인 난이도 추천 UI와 능력 진단은 미구현이다. |
| 익명 기록·공연 이력 | 부분 구현 | 현재 세션 복원·수동 JSON 내보내기와 프로필의 이야기별 완독·발견 결말·경로가 있다. 분기점에서 재탐험할 수 있다. 공연별 타임라인, 개별 과거 세션 내역·감상 전용 재생, 기기간 동기화는 미구현이다. |
| 개방형 입력·손글씨 | 완료 | [OpenResponsePage.tsx](../src/pages/OpenResponsePage.tsx)와 [HandwritingCanvas.tsx](../src/components/HandwritingCanvas.tsx)에 직접 입력, 손글씨, 힌트, 참여 기록, 펜·지우개·되돌리기·다시 실행, 획 저장·복원이 있다. 음성·OCR의 별도 한계는 아래와 같다. |
| 브라우저 TTS·등록 음성 | 부분 구현 | [TTSControls.tsx](../src/components/TTSControls.tsx)와 [theaterSpeech.ts](../src/services/theaterSpeech.ts)에 한국어 브라우저 음성, 다시 듣기·속도·선택 저장과 프롤로그 음성이 있다. 승인 MP3/WAV 연동·대체 경로는 있으나 현재 공개 장면 9개에 등록 음원이 없다. 외부 AI 음성 생성 호출, BGM·효과음·믹싱은 미구현이다. |
| 음성 답변 | 부분 구현 | [SpeechAnswerInput.tsx](../src/components/SpeechAnswerInput.tsx)가 사용자 조작으로 브라우저 인식을 시작한다. 권한 거부·미지원 시 직접 입력으로 이어 갈 수 있으며, 인식 문장을 수정·확인할 수 있다. 기기 지원에 의존한다. |
| OCR | 미구현 | [ocr.ts](../src/services/ocr.ts)는 `not-connected`를 반환한다. 연결 상태 안내와 확인 UI의 기반은 있으나 변환 서비스가 없다. |
| AI 학습 평가·후보 생성 연동 | 미구현 | `generateQuestionCandidates`에 공급자 주입 경계가 있다. 앱에서 호출하는 LLM·인증 연결과 개방형 평가 모델은 없다. AI-Hub 관련 Python·연구 자료는 문항 검토 참고다. |
| 오답노트·단어 사전·보호자 리포트 | 미구현 | 세션의 답·해설, 개념별 복습 플래그, 유형별 결과와 JSON 내보내기가 기반이다. 오답노트 화면·복습 이력, 단어 정의·조회·수집, 보호자용 화면·리포트는 현재 없다. |
| 관리자 문항 검수·승인 | 부분 구현 | [QuestionReviewPage.tsx](../src/pages/QuestionReviewPage.tsx)·`QuestionStructuredEditor`에서 구조화/JSON 편집, 검수 대기·승인·반려, 이력, JSON 가져오기·내보내기를 지원한다. 브라우저 범위이며 서버 권한·공용 승인 이력·정적 JSON 자동 변경은 없다. 동화 공개는 별도 원고·콘텐츠 검수 절차를 따른다. |
| 극장 로비·연습실·기록실·수첩 | 미구현 | 도서관과 결말 도감, 기존 문항 이력을 재사용할 수 있다. 새 공간, 상태 복귀, 전용 탐색·오디오·모션은 구현이 필요하다. |

분석 예시 파일 `python/data/sample_session.json`은 현재 `isDemo: false`다. 분석·수첩·리포트 시안에 재사용할 경우 실제 학습 근거로 표시하지 않는다.

## Codex 스킬과 적용 범위

저장소별 진입점은 [전용 SKILL.md](../.agents/skills/softkorea-theater-design/SKILL.md)다. 프로젝트를 연 Codex에서 화면 설계·구현·검수를 할 때 `$softkorea-theater-design`으로 명시할 수 있다. Codex는 [저장소의 `.agents/skills/`를 스킬 경로로 안내한다](https://developers.openai.com/blog/skills-agents-sdk). 스킬 본문에 작업 절차를 두고 세부 설계는 참조 문서에서 필요할 때 읽는다.

조사 시점 세션에는 Figma 관련 스킬, 이미지 생성, 컴퓨터 사용, Sites가 제공된다. Figma는 대응 파일 작업, 이미지 생성은 승인된 신규 그림 제작, 컴퓨터 사용은 필요할 때 기존 앱·브라우저 확인에 맞는다. Sites는 사이트 제작 요청 범위에서 검토한다. Anthropic frontend-design, Taste Skill, UI UX Pro Max는 설치된 스킬 목록에서 확인되지 않았다. 전용 문서에는 앞선 조사에서 선별한 설계 비평, 브라우저 확인, 접근성·IME 기준을 프로젝트 언어로 정리했다.

## 현재 코드와 충돌 지점

| 디자인 방향 | 현행 한계 및 후속 검토 |
|---|---|
| 공간형 로비와 수첩 | App의 조건부 화면 렌더링은 화면을 언마운트할 수 있다. 수첩을 열고 닫을 때 필기·입력·재생 상태와 초점이 유지되는지 검증한다. 문 모션이 화면 이동과 중복 실행되지 않게 한다. |
| 포스터 전시와 난이도 | 공개 동화가 1편이다. 한 장에서도 포스터 선택과 이어 읽기를 제공한다. `recommendedLevel`은 동화 메타데이터이고, 현행 빠른 시작·설정 기본은 새싹길이다. 장면별 문항 선택과 별개의 난이도 추천을 도입할 때 범위를 결정한다. |
| 대본 고정과 타자기 | 현행 `paragraphs`는 배역별 대사 정보를 구조화하지 않으며 `assets.json`은 장면 단일 삽화 기반이다. 배역·레이어 자료를 먼저 설계한다. 화면 확대, 작은 높이, 필기·가상 키보드와 조작이 충돌할 수 있다. |
| 연습실·기록실·수첩 데이터 | 독립 연습은 장면·근거·분기 공개 제한을 지켜야 한다. `paths`와 `foundEndingIds`는 공연별 기록이 아니므로 감상·재생에 필요한 데이터 계약과 복습의 기록 정책을 따로 검토한다. |
| 공간 공통 음향 | 프롤로그와 장면의 음성 제어는 개별 구현이다. 한 화면에서 다른 공간으로 이동하거나 수첩·마이크를 조작할 때 재생의 우선순위·취소·복원을 설계한다. |

## 후속 구현 단계와 예상 수정 범위

| 단계 | 구현 목표 | 검토·수정 예상 범위 |
|---|---|---|
| 02 · 프롤로그와 로비 | 재료와 공통 조작을 화면에서 검증한다. 기존 방문·배지 및 도서관 진입을 유지해 로비의 접근 경로를 연결한다. | `ProloguePage.tsx`, `prologueScript.ts`, `CurieCharacter.tsx`, `TheaterCurtain.tsx`, `FadeTransition.tsx`, 새 로비 화면, `App.tsx` 진입 상태, `theater.css`, 공용 로컬 에셋 |
| 03 · 포스터 선택과 입장 | 공개·잠김·이어 읽기를 게임형 진입으로 구성한다. 한 편과 여러 편 케이스의 탐색을 점검한다. | `LibraryPage.tsx`, `StoryDetailPage.tsx`, `ReadingSetupPage.tsx`, 포스터/티켓 컴포넌트, App 화면 이동 |
| 04 · 무대·대본·입력 | 분리 레이어, 대본 표시, 장면 및 질문 전환을 구현한다. 가로 태블릿에서 필기·텍스트·음성과 동작 줄이기를 확인한다. | `StoryPage.tsx`, `StoryText.tsx`, `StoryImage.tsx`, `TTSControls.tsx`, `ProgressHeader.tsx`, `QuizPage.tsx`, `BranchPage.tsx`, `OpenResponsePage.tsx`, 관련 CSS와 에셋 계약 |
| 05 · 기록과 연습 | 기존 데이터로 결말 도감과 학습 요약을 먼저 연결하고, 독립 추천·오답 복습·단어 조회·공연 이력은 승인된 데이터 계약에 맞춰 구현한다. | `ResultPage.tsx`, 새 기록실·수첩·연습실 컴포넌트, App의 화면 상태. 학습 서비스·타입·저장 변경은 별도 기능 범위로 정한다. |
| 06 · 음향과 통합 검수 | 승인된 자산을 연결해 음량, 음성 우선, 마이크 조작, 오류 시 계속 진행을 확인한다. 디자인 점수와 기능·접근성·데이터·테스트 통과를 기록한다. | 공용 오디오 제어, 기존 TTS·말하기 접점, 에셋 설정, 화면별 테스트와 캡처 |

각 단계는 [에셋 안내](../.agents/skills/softkorea-theater-design/references/ASSET_GUIDE.md)의 담당 자산과 [디자인 결정](../.agents/skills/softkorea-theater-design/references/DESIGN_DECISIONS.md)의 미결정 사항을 확인한 뒤 검토한다.
