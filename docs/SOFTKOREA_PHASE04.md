# 소프트한국 Phase 04. 공연 예매소와 동화 극장

## 실행

프로젝트 루트에서 `npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort`를 실행하고 [극장 열기](http://127.0.0.1:5174/)로 이동한다. 시크릿 창은 최초 방문을 검수하기 좋다. 기존 브라우저에서는 로비의 영화 슬레이트 아이콘을 누르면 프롤로그를 다시 볼 수 있다.

## 구현과 데이터 연결

- 프롤로그 봉투가 버튼 본체다. 클릭·터치·키보드로 봉인을 풀고 기존 편지가 펼쳐진다. 대기 모션은 약 5.5초 주기 중 끝부분에만 가볍게 움직이며, OS의 움직임 줄이기에서는 멈춘다.
- 로비 중앙 입구는 공연 예매소로 연결된다. 카탈로그와 동화가 모두 `published`인 공연만 전시하고, 키가 필요한 공연은 기존 열쇠 규칙을 확인한다. 한 편이면 단독 포스터를 전시하며 두 편부터 방향 버튼·방향키·터치 스와이프가 나온다. 스포일러 없는 소개는 카탈로그 원문을 사용한다. 티켓 발급 상태는 화면에만 있으며 커튼을 지나 입장할 때 기존 세션을 만든다. 진행 중인 공연을 이어 보거나 새로 시작하기 전에 읽던 위치가 바뀌는 것을 확인할 수 있다.
- 기본 문제 단계는 각 이야기 원고의 `recommendedLevel`을 읽는다. 《토끼와 거북이》는 새싹길이다. 읽기 설정에서 직접 읽기·함께 듣기·읽으며 듣기와 기존 문제 단계를 각각 선택할 수 있다. 기존 문항 승인, 앞 단계 포함, 장면·결말 선행 조건, 출제 우선순위를 적용한다.
- 무대 전체 폭 아래에 밝은 황색 대본과 진행 조작을 배치한다. 대본은 한국어 문단과 발화자를 모두 유지하고, 글자 단위 대신 한글 자소 묶음 단위로 글이 나온다. 숨겨진 글자는 공간을 유지하여 같은 문장과 줄바꿈이 곧바로 나타난다. 완성 문장은 보조 기술에 한꺼번에 제공한다. 사용자가 원하면 전체를 즉시 보이게 한다. 인형의 조명, 시선과 짧은 몸짓으로 발화를 표현한다.
- 문제판으로 넘어갈 때 무대 위 조명이 바뀌고 대본이 내려간 뒤 문제판이 나타난다. 객관식은 읽을 수 있는 큰 종이 선택지와 기존 피드백을, 개방형은 기존 필기·말하기·글쓰기와 입력 상태를 제공한다. 넓은 입력 공간이나 긴 문제에서 필요한 경우 자연스럽게 세로 스크롤한다.
- 개방형 손글씨의 원본 획은 기존 IndexedDB에 저장하며 학습 세션에는 참조만 유지한다. 수첩 안내는 현재 화면 위에 열리고 손글씨 캔버스와 입력 상태는 유지된다. 닫으면 트리거에 초점이 돌아온다.
- 결말에서 조명과 별 모션을 재생하고 기존 완료 결과를 보여 준다. 다른 갈림길 탐험과 로비 복귀를 제공한다. 공연 기록실이 구현될 때 기존의 `LearningSession.completedAt`, `reachedEndingId`, `branchHistory` 및 프로필의 `foundEndingIds`, `paths`를 연결할 수 있다. 첫 완독 열쇠 및 새 결말은 기존 완료 처리에서 한 번 기록한다. 여러 공연을 회차별로 남기려면 해당 완료 필드를 담는 별도 기록 구조가 필요하다.

## 무대 아트와 이야기 음성

[장면 연출](../src/theater/performance.ts)은 `동화 ID@원고 버전`과 장면 ID를 기준으로 무대에 올릴 물체를 지정한다. 레이어는 `sky`, `far`, `middle`, `prop`, `cast`, `foreground` 순서다. 자유 배치 물체는 전체 무대를 0~1 좌표로 보고 밑면 중심 `position`과 무대 높이 비율 `height`를 쓴다. `speakers`는 문단의 0부터 시작하는 인덱스에 인형 ID와 표시할 인물 이름을 연결한다. `cues`에는 지정 문단부터 바뀌는 배경이나 인형 자세를 둔다. 기존 원고의 문자와 문단을 유지하며 버전이 달라지거나 전용 연출이 없으면 기존 장면 이미지와 기본 내레이션으로 표시한다.

[중앙 에셋 목록](../src/theater/assets.ts)에 `public/` 이후 파일 경로를 등록한다. Phase 04의 숲·초원은 한 장의 무대 배경에 하늘·원경이 함께 있는 임시 합성 그림이다. 토끼와 거북이, 잠든 토끼는 투명 파츠다. 새 아트가 준비되면 배경 층, 소품, 앞쪽 그림, 방향과 표정·동작 프레임을 개별 등록한다. 음원은 `audio.booking`, `audio.stage`, `audio.booking.ticket` 같은 공통 믹서 ID와 이야기의 기존 [장면 승인 음원 스키마](TTS_AUDIO_GUIDE.md)를 사용한다. 다시 듣기, 일시 정지, 음소거를 지원한다. 장면을 넘기거나 스테이지를 떠날 때 발화를 정리한다. 장면 음원과 한국어 브라우저 TTS가 불가능할 때는 재생 상태를 알려 주며 대본과 진행 조작을 제공한다.

## 단어 사전과 수첩 연결 설계

본문을 클릭할 수 있도록 바꾸기 전에 다음 경계를 사용하는 것이 적절하다. 현재 사전 API와 승인된 어휘 원본이 없으므로 본문에는 사전 단어 버튼을 표시하지 않는다.

1. 원고 버전과 장면 ID, 문단 인덱스, 문단 내부의 0부터 시작하는 한글 글자 묶음 위치와 길이, 사전 조회 키를 매핑한다. 원고 버전이 다르거나 원문 구간이 일치하지 않으면 일반 글자로 표시한다.
2. 문단과 발화자 라벨을 유지하면서 문단 안의 어휘 조각에 기존 `TypewriterPart.onWord`를 연결한다. 글이 다 나오면 활성화한다. 클릭 또는 키보드로 작은 종이 카드에 표제어, 검증된 뜻·출처를 표시하고 로딩, 미등록, 네트워크 오류를 구분한다. 카드가 닫히면 선택한 단어로 초점을 돌린다.
3. 조회 성공 시 익명 세션 ID, 동화·원고 버전, 장면, 어휘 ID와 조회 시각만 별도로 남기는 방안을 권장한다. 정의 데이터 갱신·캐시, 조회 이력 저장 위치와 보존 기간은 실제 연동 단계에서 정한다.
4. 전체 수첩 기능은 Phase 07에서 상단 버튼과 현재 문제·입력을 유지하는 같은 대화상자 자리에 연결한다.

## 아트 보완 목록

Phase 03 검수에서 남긴 항목은 지배인의 외형과 귀여움, 감독 임명 배지의 해상도와 재질, 전체 화면 커튼 그래픽, 초대장과 대화 카드의 종이 재질 및 형태, 감독 수첩의 화풍이다. Phase 04 추가 항목은 하늘부터 전경까지 분리한 배경, 배역별 달리기·걷기·발화 파츠, 실제 무대 조명과 효과음, 승인된 배역 음성이다. 임시 2.5D 인형은 위치·방향·간단한 몸짓과 잠든 표정을 제공한다. 승인 음원과 자동 평가는 별도 연결이 필요하다.

<details>
<summary>ImageGen 내장 도구의 임시 삽화 프롬프트와 저장 위치</summary>

**`public/images/theater/phase04/booking-v1.webp`**

> Use case: illustration-story. Original illustration for a Korean children's literacy game, ages seven to nine. Premium handmade layered cut cardstock and popup book stage, warm diffuse afternoon light, tactile delicate paper fibers, softly cast little shadows, graceful rounded shapes, no text, no letters, no watermark. An architectural magical fairy-tale theater box office wall, straight-on symmetrical 16:9 landscape wide composition. Bright warm ivory pilasters, pale mint blue walls, caramel gilt trim, pastel coral velvet drapery at far edges, ornate small warm wall sconces, light oak ticket counter or floor along bottom 15%. In center, a big empty broad ivory and pale sage display wall, with a subtle spotlight. Entire center is intentionally empty for two separate HTML elements overlaying the wall. Rich fine edges and well-lit pastel colors, mostly bright daylight, theatrical but cozy and playful. No people, no lettering, no frames in center, no posters, no cards, no interface elements.

**`public/images/stories/rabbit-and-turtle/stage/forest-v1.webp`**

> Use case: illustration-story. Original illustration for a Korean children's literacy game, ages seven to nine. Premium handmade layered cut cardstock and popup book stage, warm diffuse afternoon light, tactile delicate paper fibers, softly cast little shadows, graceful rounded shapes, no text, no letters, no watermark. Widescreen bright full-bleed cut-paper woodland scenery for the Rabbit and the Tortoise stage, aspect ratio ideally 3:1 panorama. Very wide frontal view. Sunrise ivory and pale sky blue, distant mint hills and layered pine/deciduous trees, oak leaves and warm dappled light. Left and right sides frame the clearing with trees, low peach wildflowers. Wide unobstructed path in lower middle at y 57–85% for two later placable character puppets. Pale chartreuse & gentle sea green with warm terracotta little flowers. Background only: no characters, no humans, no animals, no text, no theater frame. Center and shoulders legible silhouettes, visual interest at borders.

**`public/images/stories/rabbit-and-turtle/stage/meadow-v1.webp`**

> Use case: illustration-story. Original illustration for a Korean children's literacy game, ages seven to nine. Premium handmade layered cut cardstock and popup book stage, warm diffuse afternoon light, tactile delicate paper fibers, softly cast little shadows, graceful rounded shapes, no text, no letters, no watermark. Widescreen bright full-bleed cut-paper woodland scene, aspect ratio ideally 3:1 panorama. A golden spring meadow at the end of a winding woodland trail, a huge charming oak on far right, warm sunshine, distant ivory blue hills and beautifully accented tiny wildflowers at edges, oak, cream, warm mint and pastel blue. Wide unobstructed foreground at y=60–85% for two later insertable puppets. A simple red ribbon held up by two slim wooden stakes in the distant middle, no words. Handmade cardstock with visible layers of cut paper and delicate textures, bright daytime. No characters, no animals, no text, no theater border.

**`public/images/stories/rabbit-and-turtle/stage/rabbit-v1.webp`**

> Use case: illustration-story. Original illustration for a Korean children's literacy game, ages seven to nine. Premium handmade layered cut cardstock and popup book stage, warm diffuse afternoon light, tactile delicate paper fibers, softly cast little shadows, graceful rounded shapes, no text, no letters, no watermark. Transparent single cutout puppet sprite, full body nose to toes of a friendly young ivory cream rabbit in a coral red neck scarf with two long upright ears, facing RIGHT, three-quarter view, slightly eager cheerful friendly stance with one paw raised as if speaking. Big kind eyes, round cheeks, a little natural cocoa edging on face, anatomically readable paws. All edges visible, subtle cardstock layer depth, warm sunlight, soft offset shadows within the sprite. No objects, no floor shadow, no backdrop, true alpha background.

**`public/images/stories/rabbit-and-turtle/stage/rabbit-sleep-v1.webp`**

> Use case: illustration-story. Reference image role: the local story rabbit sprite defines character identity and handcrafted cut paper material. Generate a new transparent-background side-view game sprite of this same young ivory rabbit with coral red neck scarf, round cheeks and paper texture, curled asleep with its body horizontal and chest and paws low, eyes gently closed, relaxed long ears folded back. Face to the left, facing down slightly, all parts including ears and paws in frame. Premium matte cut-cardstock layers with delicate shaded edges. A clean cutout with zero-alpha outside the paper silhouette; no background, no ground shadow, no text.

**`public/images/stories/rabbit-and-turtle/stage/turtle-v1.webp`**

> Use case: illustration-story. Original illustration for a Korean children's literacy game, ages seven to nine. Premium handmade layered cut cardstock and popup book stage, warm diffuse afternoon light, tactile delicate paper fibers, softly cast little shadows, graceful rounded shapes, no text, no letters, no watermark. Transparent single cutout puppet sprite, full body of a friendly young sea-green turtle with warm caramel shell which has geometric layered cardstock shapes, a little buttery yellow neckerchief, facing RIGHT three-quarter view, kind and determined stance, two near legs clearly visible. Round cheeks, big warm eyes and readable silhouette. All edges visible, soft offset shadows within the sprite, no objects, no floor shadow, no backdrop, true alpha background.

**`public/images/stories/rabbit-and-turtle/stage/poster-v1.webp`**

> Use case: illustration-story. Original illustration for a Korean children's literacy game, ages seven to nine. Premium handmade layered cut cardstock and popup book stage, warm diffuse afternoon light, tactile delicate paper fibers, softly cast little shadows, graceful rounded shapes, no text, no letters, no watermark. Portrait poster ART, no graphic frame and no text, dedicated image for the fable 'The Hare and the Tortoise'. An ivory rabbit in a coral neck scarf and a small sea-green turtle with golden tan shell and buttery yellow neckerchief, with a welcoming bright forest path winding behind both. Both are together at the beginning of a friendly woodland race, conveying anticipation, no trophy or outcome. Vibrant yet soft pastel greens, coral, cerulean blue, and gold, striking expressive characters and handmade dimensional paper layers. Portrait 3:4. No letters or numbers.

</details>

## 실제 브라우저 검수

| 화면 | 캡처 |
| --- | --- |
| 프롤로그·예매 | [직접 여는 봉투](../artifacts/phase04/01-envelope.png) · [예매소](../artifacts/phase04/02-box-office.png) · [공연 티켓](../artifacts/phase04/03-ticket.png) · [입장 커튼](../artifacts/phase04/04-ticket-curtain.png) |
| 무대·대본 | [16:10 1280×800](../artifacts/phase04/05-stage-16x10.png) · [4:3 1024×768](../artifacts/phase04/06-stage-4x3.png) · [16:9 1280×720](../artifacts/phase04/07-stage-16x9.png) · [세로 태블릿](../artifacts/phase04/17-stage-portrait.png) · [휴대폰](../artifacts/phase04/18-stage-phone.png) |
| 발화·인형 | [한국어 음성 재생](../artifacts/phase04/08-voice-playback.png) · [토끼 발화 강조](../artifacts/phase04/11-dialogue-puppet.png) · [잠든 토끼](../artifacts/phase04/11b-sleeping-puppet.png) |
| 질문·입력 | [객관식](../artifacts/phase04/09-objective.png) · [응답 피드백](../artifacts/phase04/10-retry-feedback.png) · [손글씨](../artifacts/phase04/12-handwriting.png) · [텍스트 답변](../artifacts/phase04/12b-text-response.png) · [말하기 화면의 문장 확인](../artifacts/phase04/12c-speech-confirmation.png) · [수첩 준비 중](../artifacts/phase04/13-notebook.png) |
| 분기·결말 | [이야기 분기](../artifacts/phase04/14-branch.png) · [결말 무대](../artifacts/phase04/15-ending.png) · [공연 완료](../artifacts/phase04/16-completion.png) · [재탐험 후 두 번째 결말](../artifacts/phase04/19-second-completion.png) |

[예매부터 첫 결말까지 무음 화면 녹화](../artifacts/phase04/booking-to-finale.webm) · [Chrome 검수 로그](../artifacts/phase04/browser-check.log)

- **통과** Chrome 158에서 봉투 키보드 열기, 초대장 즉시 보기, 공개 포스터 1편 및 미공개 공연 차단, 발권·커튼, 한글 대본 높이 고정, 세 가지 가로 비율의 무대 전체 폭과 대본 22~28 CSS px, 재생·일시 정지·재개 이벤트, 음소거, 움직임 줄이기, 연속 입력과 입장, 손글씨 터치 저장, 수첩과 입력 방법 전환, 문장 확인, OCR 미연결 상태, 객관식 첫 응답·미응답, 두 결말과 첫 완독 열쇠, 새로고침 후 학습 내용을 확인했다. 브라우저 개발자 콘솔과 에셋 응답도 검사했다.
- **통과** TypeScript 검사, 프로덕션 빌드, JavaScript 16개, Python 단위 테스트 27개, 기존 동화 1편과 문항 13개 검증. 레이아웃 검수 중 예매소에 열린 커튼이 조작 일부를 가리는 것을 보고 무대 밖으로 이동하도록 수정했다.
- **부분 검수** 여러 편의 포스터 전환 코드와 공통 스와이프 검수는 포함한다. 현재 운영 데이터에 공개 공연이 한 편이므로 여러 실제 공연이 놓인 예매소는 확인할 수 없다. 녹음 버튼과 인식 오류 처리는 기존 브라우저 경로를 유지한다. 브라우저 자동 화자 재생이 실패하면 글과 다시 듣기 버튼으로 진행한다.
- **미구현·미검증** 사전 API 및 단어 조회 이력, 수첩 전체 기능, 실제 OCR·AI 평가, 최종 배역 파일·장면 BGM, 실물 태블릿·펜·마이크, 화면 읽기 도구. 녹화는 검수 브라우저의 화면만 담는다.
- 디자인 스킬의 자체평가 **82.5/100점**이다. 세계관 20/20, 시각 15/20, 모션과 상호작용 15/20, 어린이 UX 11.25/15, 게임 몰입 11.25/15, 학습 가독성 10/10이다. 최종 사용자·실물 기기 평가와 구분한다.

## 주요 파일

- 예매·프롤로그 [LibraryPage.tsx](../src/pages/LibraryPage.tsx), [ProloguePage.tsx](../src/pages/ProloguePage.tsx), [opening.css](../src/pages/opening.css)
- 무대와 학습 화면 [PerformanceFrame.tsx](../src/components/PerformanceFrame.tsx), [StoryPage.tsx](../src/pages/StoryPage.tsx), [performance.css](../src/pages/performance.css), [QuizPage.tsx](../src/pages/QuizPage.tsx), [OpenResponsePage.tsx](../src/pages/OpenResponsePage.tsx), [BranchPage.tsx](../src/pages/BranchPage.tsx), [ResultPage.tsx](../src/pages/ResultPage.tsx)
- 연출과 음성 [App.tsx](../src/App.tsx), [TTSControls.tsx](../src/components/TTSControls.tsx), [SpeechAnswerInput.tsx](../src/components/SpeechAnswerInput.tsx), [OpeningControls.tsx](../src/components/OpeningControls.tsx), [StoryImage.tsx](../src/components/StoryImage.tsx), [performance.ts](../src/theater/performance.ts), [assets.ts](../src/theater/assets.ts), [motion.tsx](../src/theater/motion.tsx)
- 자동 검수 [실제 공연 검수](../tests/theater_performance.browser.mjs), [기존 프롤로그 검수](../tests/theater_opening.browser.mjs), [Chrome과 Design Lab 흐름](../tests/design_lab.browser.mjs)

Phase 05는 사용자 검수 이후 진행한다.

