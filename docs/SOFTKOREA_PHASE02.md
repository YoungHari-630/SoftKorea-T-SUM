# 소프트한국 Phase 02 · 공통 디자인 시스템

밝은 극장 시안과 전체 폭 무대에 적용하는 현재 지침은 [Phase 02-1 교정 기록](SOFTKOREA_PHASE02_1.md)을 참고한다.

공용 화면 구성과 미디어 제어를 `src/theater/`에 둔다. 프롤로그와 기존 학습 화면은 현재 진입 방식으로 실행된다. Design Lab의 데이터는 예시 컴포넌트 상태와 브라우저 탭 안에서 선택한 음원에 한정된다.

## 실행과 검수

```powershell
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

접속 주소는 [http://127.0.0.1:5174/design-lab](http://127.0.0.1:5174/design-lab)이다. 기본 요소·움직임·소리·화면 비율을 각각 선택한다. `src/main.tsx`에서 Vite의 개발 모드와 이 경로가 일치할 때 스킬에 맞춘 검수 화면을 가져온다. 프로덕션 빌드에서 해당 분기와 랩 모듈이 제거된다.

```powershell
npm test
npm run typecheck
npm run build
python -X utf8 -B python/validate_dataset.py
python -X utf8 -B -m unittest discover -s python -p 'test_*.py'

# 개발 서버를 실행한 상태에서 다른 터미널에서 수행한다.
$env:DESIGN_LAB_SHOTS = Join-Path (Get-Location) 'artifacts/phase02'
node tests/design_lab.browser.mjs
```

브라우저 검수는 설치된 Chrome 또는 Chromium과 Node WebSocket을 사용한다. 자동 탐색 경로와 다른 곳에 브라우저가 있으면 `CHROME_PATH`를 지정한다. 서버 주소를 바꿨으면 `DESIGN_LAB_URL`을 루트 주소로 지정한다. 테스트는 임시 브라우저 프로필과 메모리 검수 음원을 사용한다.

## 공용 코드 사용 방법

| 모듈 | 공간에서 사용할 기능 |
|---|---|
| [tokens.css](../src/theater/tokens.css) | `--sk-*`로 팔레트·명도 대비·본문/제목/대사/문제/선택지·여백·테두리·접촉 크기·재질·빛·그림자·시간과 레이어를 관리한다. `data-sk-space`의 의미 토큰으로 공간만 바꿀 수 있다. |
| [ui.tsx](../src/theater/ui.tsx) | `sk-scope` 안에서 행동·종이·원목·티켓 버튼, 아이콘 버튼, 객관식 선택지, 카드, 안내판, 진행 표시, 확인창, 책갈피, 토끼 지배인 안내, 등록 이미지를 가져온다. 버튼의 선택 상태나 정오답은 호출자가 전달한다. |
| [TheaterLayout](../src/theater/ui.tsx) | 상단 제목과 공통 조작, 전체 폭 무대, 하단 대본과 진행 버튼을 배치한다. `guide`에 안내를 건네면 도움말 버튼과 무대 가장자리의 호출형 안내가 나타난다. |
| [motion.tsx](../src/theater/motion.tsx) | `MotionPresence`의 fade/rise/scale, `StageCurtain`, `StageCamera`와 `StageLayer`, `StageLight`, `NotebookMotion`, `DialogueMotion`, `Staggered`를 공간에서 선택해 조합한다. 상태나 재생 키를 바꾸면 해당 연출이 재실행된다. |
| [audio.ts](../src/theater/audio.ts) · [audioReact.ts](../src/theater/audioReact.ts) | 공간 트리에서 하나의 믹서를 공유한다. 채널별 볼륨, 음소거, 반복, 공간 BGM 크로스페이드, 음성 더킹, 음성 정지·재청취, 녹음 중 차단을 처리한다. |
| [assets.ts](../src/theater/assets.ts) | 안정 ID와 경로, 장면·공간·캐릭터, 크기·좌표·Pivot, 레이어와 대체 ID를 관리한다. 미등록과 임시 자산을 표시한다. |

화면 전환은 `useTransitionGate()`의 `start(() => 이동(), scopeElement)`로 시작한다. 전환 중 새 입력은 같은 작업을 다시 예약하지 않는다. `skip()`은 예약된 이동을 한 번 실행하며, 화면이 사라지면 예약이 정리된다. 조작이 필요할 때 표시할 페이드·커튼 상태는 `pending`에 연결한다. 학습 응답과 보상은 기존 학습 동작에서 결정한다.

`Typewriter`는 고유한 `id`와 `text`를 갖는 조각을 받는다. 조회 가능한 단어에 `onWord`를 제공하고 사용자가 즉시 보기를 눌렀을 때 `instant`를 켠다. 한글 자소 조합과 이모지 묶음은 글자 경계에서 나뉜다. 화면 읽기 도구에 전체 문장을 제공하며 단어 버튼은 표시가 끝나면 조작 가능하다. 새로 재생할 때 `run`을 올린다. 모션 시간은 토큰과 시스템의 움직임 줄이기 설정을 따른다.

스와이프가 필요한 무대에는 `useHorizontalSwipe`의 이벤트와 `sk-swipe`를 붙이고 방향 버튼도 제공한다. 필기 캔버스 바깥의 영역에 부착한다. 키보드와 터치 선택, 확대, 실제 펜 검수는 공간 연결 단계에서 다시 확인한다.

## 사용자 에셋 적용

| 자료 | 파일 위치와 수정할 설정 |
|---|---|
| 색상 팔레트 | `src/theater/tokens.css`의 공통 색과 `data-sk-space`별 표면·강조·글자 토큰을 바꾼다. 본문, 버튼, 오류 상태, 포커스의 대비를 확인한다. |
| 한글 폰트 | 승인된 WOFF2를 `public/fonts/`에 넣고 `font.korean`의 경로를 기록한다. `tokens.css`에 `@font-face`를 선언하고 `--sk-font` 또는 `--sk-font-display` 첫 항목에 가족 이름을 추가한다. 파일이 없어도 기본 서체 순서로 읽힌다. |
| 캐릭터·표정·파츠 | 파일을 `public/images/theater/` 또는 동화별 폴더에 넣고 `guide.rabbit` 등의 안정 ID로 경로를 교체한다. 파츠에는 캐릭터 ID, 상태, 레이어, Pivot을 기록하고 필요하면 합성 그림을 대체 ID로 연결한다. |
| 배경·전경·소품·포스터·커튼·조명 | `public/images/theater/` 또는 `public/images/stories/{storyId}/`에 넣고 `assets.ts`에 등록한다. 크기는 고유 픽셀, 위치·Pivot은 좌상단 기준 0~1 비율이다. `TheaterImage`는 좌표를 배치에, Pivot을 변환 기준점에 적용한다. `StageLayer`에는 등록된 레이어 역할을 전달한다. |
| 아이콘 | 기존 `lucide-react` 아이콘을 버튼 자식으로 사용할 수 있다. 프로젝트 아이콘은 `public/images/theater/icons/`에 넣고 `kind: 'icon'`으로 등록한 뒤 버튼에 접근성 이름을 준다. |
| BGM·효과음·안내 음성 | 승인 파일을 `public/audio/theater/`에 넣고 `audio.lobby`, `audio.stage`, `audio.paper`, `audio.guide` 등의 경로·유형·상태를 설정한다. 공간 BGM은 `space`도 지정한다. |

`path`는 `public/`을 제외한 상대 경로로 입력한다. 최종 파일은 `registered`, 교체 예정 파일은 `temporary`, 파일이 없는 ID는 `unregistered`로 기록한다. 학습용 기존 장면 이미지·음원은 기존 동화의 `assets.json`에 연결되어 있다. Phase 02 목록은 화면 에셋을 별도로 흡수할 수 있는 접점이다.

## 오디오 연결

버튼 같은 사용자 조작에서 `setBgm(getSpaceBgm(space))`, `playEffect(url)`, `playVoice(url)`를 호출한다. 재생 전 활성화, 준비되지 않은 파일, 자동 재생이 막힌 경우, 늦게 끝난 요청을 결과로 알려 준다. 음원 오류 뒤 본문과 화면 전환을 계속 사용할 수 있도록 결과는 UI 안내에만 사용한다. 브라우저 TTS를 연결할 때 `beginExternalVoice`에 중단 콜백을 등록하고, 종료·오류 때 반환된 해제 함수를 호출한다. 음성 크기는 발화 시작 시 `getVoiceVolume()`으로 전달한다.

마이크의 시작·종료·오류·언마운트 생명주기에 `setRecording(true/false)`를 연결하면 배경 음악이 복구된다. 기존 TTS 및 마이크 화면은 현재 연결 방식을 유지한다. Lab의 ‘녹음 상태 모의 전환’은 믹싱 상태만 바꾼다. 등록 음원은 현재 비어 있으며, Lab의 파일 선택은 현재 탭에서만 사용하는 검수 재생이다.

## Phase 02 검수 기록

Chrome 158.0.8127.38에서 가로 1024×768·1280×800·1280×720 화면 비율과 세로 768×1024, 휴대폰 390×844를 검수했다. 브라우저의 가상 터치와 OS 움직임 줄이기 에뮬레이션을 사용했다. 장면 전환을 연속 요청한 뒤 타이머와 건너뛰기를 각각 검증했고, 한글 낱자의 조합 단위·전체 즉시 표시·단어 선택을 확인했다. 오디오는 임시 WAV로 반복·트랙 전환·더킹·효과음·중단·다시 듣기를 시험했다. 누락과 잘못된 형식에서도 화면 조작을 이어 갈 수 있었다.

| 검수 조건 | 결과 |
|---|---|
| 기능 | 개발 경로에서 공용 구성 요소 동작, 루트에서 기존 프롤로그와 도서관 진입, 프로덕션 미리 보기에서 Lab 미노출을 확인했다. |
| 접근성 | 검수 범위에서 키보드 Escape·초점 복귀, 44px 주요 버튼, 터치 스와이프와 대체 방향 버튼, 움직임 줄이기, 한글 대본 재배치를 확인했다. 실제 기기·펜·마이크와 화면 읽기 도구 검수는 아직 수행하지 않았다. |
| 데이터 무결성 | Lab에서 학습 로컬 저장이 생성되지 않았다. 기존 문항 테스트와 데이터 검증이 통과했다. |
| 테스트 | TypeScript 검사·프로덕션 빌드, 문항 테스트 16개, Python 테스트 27개 및 데이터 검증, Chrome 브라우저 검수가 통과했다. 개발 Lab과 기존 진입의 콘솔 오류와 실패한 로컬 에셋 요청은 없었다. |

[스킬의 디자인 평가표](../.agents/skills/softkorea-theater-design/references/DESIGN_QA.md)에 따른 부분 자체 평가다. 최종 공간에서 검증할 게임적 몰입감은 적용 범위에서 제외했다.

| 항목 | 확인 점수 | 관찰 |
|---|---:|---|
| 세계관 및 일관성 | 15/20 | 종이 무대, 재질과 토끼 지배인을 연결했다. 캐릭터 및 테마는 임시 상태다. |
| 시각적 완성도 | 15/20 | 주요 비율에서 첫 화면과 무대·대본 영역의 배치를 확인했다. |
| 모션 및 상호작용 | 20/20 | 개별 재생 조작, 중복 전환 억제와 움직임 줄이기를 검수했다. |
| 어린이 중심 UX | 11.25/15 | 주요 조작의 이름과 대체 버튼을 확인했다. 실제 어린이·기기 사용성은 미검증이다. |
| 학습 가독성 | 7.5/10 | 예시 한국어 문장·문제·대본과 입력 전환을 확인했다. 실제 교육 화면 전체는 미검증이다. |
| **부분 평가 합계** | **68.75/85** | 개발 검수 환경 기준 |

캡처는 [첫 화면](../artifacts/phase02/01-design-lab-4x3.png), [모션](../artifacts/phase02/02-motion-16x10.png), [오디오](../artifacts/phase02/03-audio-16x10.png), [4:3](../artifacts/phase02/04-tablet-4x3.png), [16:10](../artifacts/phase02/05-tablet-16x10.png), [16:9](../artifacts/phase02/06-tablet-16x9.png), [세로 태블릿](../artifacts/phase02/07-tablet-portrait.png), [휴대폰](../artifacts/phase02/08-mobile.png)에 있다.

