# 소프트한국 Phase 03. 프롤로그와 극장 로비

## 실행과 첫 방문 검수

프로젝트 루트에서 다음 명령을 실행한 뒤 [극장 열기](http://127.0.0.1:5174/)를 선택한다.

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

- 시크릿 창이나 별도의 Chrome 프로필을 사용하면 첫 방문을 독립적으로 검수할 수 있다.
- 현재 브라우저에서 첫 방문을 재현하려면 개발자 도구 콘솔에서 `localStorage.removeItem('t-sum-theater-prologue-v1'); location.reload()`를 실행한다. 안내 상태와 감독 배지만 다시 시작한다. 세션과 프로필에는 별도 저장 키를 사용한다.
- 프롤로그를 다시 감상할 때는 로비 오른쪽 상단의 영화 슬레이트 아이콘을 사용한다. 첫 방문 여부와 배지 이력은 그대로 유지된다. 첫 프롤로그 도중 새로고침하면 타이틀부터 시작하며 이미 받은 배지는 유지된다.
- 프로덕션에서는 루트가 어린이용 진입점이다. Design Lab은 개발용으로 유지한다.

## 화면과 상호작용

- 타이틀과 시작 티켓, 봉인된 초대장, 펼친 편지, 토끼 지배인 환영, 감독 배지와 커튼 전환 순으로 진행한다. 편지와 대사는 한글 타자기와 전체 문장 보기를 제공한다. 다시 방문하면 짧은 환영 문구와 함께 로비를 열고, 건너뛰면 애니메이션 후 로비로 이동한다. OS의 움직임 줄이기 상태에서는 전환을 즉시 완료한다.
- 중앙의 동화 극장은 카메라 접근과 커튼을 거쳐 기존 동화나라 도서관으로 이어진다. 읽던 세션과 완료 결과가 있으면 상단에서 바로 다시 열 수 있다.
- 왼쪽 연습실과 오른쪽 기록실은 각 문과 조명으로 접근을 연출한 뒤 준비 중 상태를 안내한다. 오른쪽 아래 수첩은 책이 떠올라 확대되고 공통 책장 모션으로 준비 중 안내를 연다.
- 왼쪽 아래 지배인은 호흡 모션과 선택형 도움말을 제공한다. 도움말을 닫거나 Escape를 누르면 토끼에게 초점을 돌려준다. 학습 화면에는 이 로비 안내를 붙이지 않는다.
- 소리 버튼에서 음소거와 채널별 음량을 조절할 수 있다. 안내 듣기는 등록된 음성을 우선 사용하고, 등록 음성이 없으면 기기에 설치된 한국어 브라우저 음성을 찾는다. 한국어 음성이 없거나 재생할 수 없으면 화면 문구로 이어간다.

## 교체 위치

프로젝트의 시각 에셋은 `public/images/theater/`, 새 음원은 예를 들어 `public/audio/theater/`, 사용자 서체는 예를 들어 `public/fonts/`에 두고 [에셋 목록](../src/theater/assets.ts)에서 안정 ID별 `path`를 `public/`을 제외한 상대 경로로, 확정 파일이면 `status`를 `registered`로 설정한다. 파일이 없으면 경로를 비우고 `unregistered`를 사용한다. 지원하는 대체 표현은 CSS와 공통 이미지 컴포넌트에 있다.

| 대상 | 변경할 설정 |
| --- | --- |
| 타이틀·문구·로고 | `openingScript`와 `opening.logo`. 로고에도 화면 제목을 텍스트 대체 정보로 전달한다. |
| 무대·커튼·봉투·편지·장식 | `opening.stage`, `opening.curtain.left/right`, `opening.envelope`, `opening.letter`, `opening.light`, `opening.ornament`, `prologue.director-badge`. 커튼 파일은 좌우 절반을 따로 등록한다. |
| 지배인 | `opening.rabbit`에 그림의 실제 픽셀 `size`를 저장한다. 별도 환영 표정은 `guide.rabbit.welcome`에 전체 그림을 등록한다. `guide.rabbit.ear-left/right`, `guide.rabbit.blink`에는 파츠 크기(픽셀), 몸체에 대한 왼쪽 위 위치(0~1), 파츠 내 회전축 `pivot`(0~1)을 지정한다. 귀를 별도 등록할 때 몸체는 귀가 분리된 버전을 쓰고, 깜빡임 그림에는 아래 열린 눈을 덮을 부분을 포함한다. |
| 로비·문·간판·수첩 | `lobby.backdrop`, `lobby.practice`, `lobby.entrance`, `lobby.archive`, `lobby.sign.*`, `lobby.notebook`. 현재 배경은 16:9 구도다. 새 구도에 맞춘 조작 영역 중심 `position`, 크기 `size`, 카메라 초점 `target`은 [장면 설정](../src/theater/opening.ts)의 `lobbyDestinations`에서 0~1로 조정한다. 뒤 배경, 문과 책, 간판, 토끼, 안내, 커튼의 앞뒤 순서는 [장면 스타일](../src/pages/opening.css)과 공통 레이어 토큰에서 관리한다. |
| 팔레트·한글 서체 | [공통 토큰](../src/theater/tokens.css)에서 종이·금박·글자색과 `--sk-font`, `--sk-font-display`를 조정한다. 한글 파일을 추가할 때는 로컬 `@font-face`를 등록하고 `font.korean`에 파일 정보를 기록한다. |
| 음악·효과·안내 | `audio.opening`, `audio.lobby`, `audio.opening.curtain/door/badge/welcome/appointment`, `audio.paper`의 경로를 지정한다. 브라우저 자동재생 제한에 맞춰 첫 조작부터 재생한다. |

### 임시 삽화의 출처

아래 세 장은 Phase 03에서 ImageGen으로 생성해 화면의 구도·재질을 검수하는 데 사용했다. 투명 토끼 컷아웃과 배경 두 장은 WebP로 변환했다. 최종 제품명, 폰트, 지배인 외형과 음원은 추후 결정한다. 기존 배지 SVG와 CSS 소품을 함께 사용한다.

| 배치 | 파일 | 규격 |
| --- | --- | --- |
| 프롤로그 | `public/images/theater/opening/stage-v1.webp` | 1672×941 |
| 로비 | `public/images/theater/opening/lobby-v1.webp` | 1672×941 |
| 토끼 지배인 | `public/images/theater/opening/manager-v1.webp` | 592×720, 투명 |

<details>
<summary>삽화 생성에 사용한 프롬프트</summary>

**극장 무대**

> Use case: illustration-story. Widescreen stage background for opening of a warm illustrated children's game. Frontal handmade layered cardstock fairy-tale theatre proscenium, handcrafted pop-up book with die-cut ivory card, pale peach paper, patterned rose textile and gilded piping. Tall coral velvet curtains drawn to picture edges at x 0–20% and 80–100%, huge softly lit WARM IVORY EMPTY center behind them, subtle stars around borders, visible paper fibers, scalloped arch at top, gold tassels, warm honey footlights and pale maple floor. Keep center x=25–75% y=22–80% nearly blank warm cream for separate HTML title and prop. Bright storybook diffused sunlight, tactile scene, bright overall, straight-on. No characters, words, logo, watermark.

**극장 로비**

> Use case: illustration-story. Fullscreen background illustration for an original Korean children's literacy game's magical theater lobby. Wide landscape, frontal architectural cut-paper theatre diorama, premium handmade children's pop-up book with visible cut cardstock thickness, scalloped cutwork, embossed warm ivory walls, pastel rose fabric and gilt edges, light oak floor and long dusty rose carpet. Bright daylight and amber practical lamps, cream, pale maple, sage and powder blue. Three entrances attached to the SAME room, centered at x=21%, 50%, 79%. Main door dominant large arched gold proscenium with coral curtains and a star. Entrance bottoms around y=73%, all three fully visible and well separated. LEFT cozy light wood practice studio with desk, bookcase and papers; RIGHT illuminated gallery with framed storybook posters and pale blue arch. Top center broad pale wall above main arch for HTML heading. Floor and bottom corners free of objects for separate book and rabbit sprite. Tactile art-directed illustration, subtle depth, bright warm atmosphere for ages 7–9. No text, letters, characters, interface, watermark or dark framing. A single magical room, not a collage.

**토끼 지배인**

> Use case: illustration-story. Transparent cutout sprite for original children's paper-craft theater game. A single welcoming pink anthropomorphic rabbit theater manager, full body ears to shoes, three-quarter front view, round plush silhouette, long soft ears, small round gold glasses, cream waistcoat with stitched details and small gold star brooch, coral bow tie, little feet, one raised paw welcoming a child, warm calm expressive face. Tactile 2.5D layered matte cut cardstock with delicate fiber and gentle offset shadow BETWEEN layers, warm ivory and pink palette, intricate handmade quality. Transparent background and no backdrop, no ground shadow around feet, no text, no watermark, all outlines visible and spare transparent margins.

</details>

## 구현 파일

| 구분 | 파일 |
| --- | --- |
| 새 화면과 스타일 | [로비](../src/pages/LobbyPage.tsx), [장면 스타일](../src/pages/opening.css) |
| 새 공통 구성 | [소리 조작과 안내 듣기](../src/components/OpeningControls.tsx), [지배인 파츠](../src/components/OpeningRabbit.tsx), [대사와 공간 좌표](../src/theater/opening.ts) |
| 수정한 서비스 코드 | [프롤로그](../src/pages/ProloguePage.tsx), [앱의 진입과 화면 이동](../src/App.tsx), [도서관 뒤로 가기](../src/pages/LibraryPage.tsx), [안내 저장](../src/services/prologueStorage.ts), [화면 타입](../src/types/index.ts), [에셋 목록](../src/theater/assets.ts), [공통 이미지](../src/theater/ui.tsx) |
| 검수와 기록 | [프롤로그·로비 Chrome 검수](../tests/theater_opening.browser.mjs), [공통 Design Lab 검수](../tests/design_lab.browser.mjs), `artifacts/phase03/`의 Chrome 캡처와 WebM 영상, 이 문서 |

## 검수

Chrome 158에서 실제 브라우저 엔진으로 렌더링하고 입력을 에뮬레이션했다. [처음부터 로비 입장까지 녹화](../artifacts/phase03/opening-to-lobby.webm)

| 화면 | 캡처 |
| --- | --- |
| 프롤로그 | [타이틀](../artifacts/phase03/01-title.png) · [봉투](../artifacts/phase03/02-envelope.png) · [펼친 초대장](../artifacts/phase03/03-invitation.png) · [지배인의 환영](../artifacts/phase03/04-manager-welcome.png) · [감독 임명](../artifacts/phase03/05-appointment.png) · [커튼 전환](../artifacts/phase03/06-entering.png) |
| 가로 로비 | [4:3 1024×768](../artifacts/phase03/09-lobby-4x3.png) · [16:10 1280×800](../artifacts/phase03/07-lobby-16x10.png) · [16:9 1280×720](../artifacts/phase03/10-lobby-16x9.png) · [데스크톱 1366×768](../artifacts/phase03/20-lobby-desktop.png) |
| 세로 로비 | [태블릿 768×1024](../artifacts/phase03/19-lobby-portrait.png) · [휴대폰 390×844](../artifacts/phase03/11-lobby-phone.png) |
| 공간 선택 | [동화 극장 입장](../artifacts/phase03/16-stage-selected.png) · [기존 동화 읽기](../artifacts/phase03/17-existing-reading.png) · [연습실 선택](../artifacts/phase03/12-practice-selected.png) · [기록실 선택](../artifacts/phase03/13-archive-selected.png) · [수첩 선택](../artifacts/phase03/14-notebook-selected.png) |
| 준비 중 안내 | [연습실](../artifacts/phase03/12-practice-preview.png) · [기록실](../artifacts/phase03/13-archive-preview.png) · [수첩](../artifacts/phase03/14-notebook-preview.png) |
| 방문과 도움말 | [도움말](../artifacts/phase03/08-lobby-help.png) · [반복 방문](../artifacts/phase03/15-returning.png) · [건너뛰고 이어 읽기](../artifacts/phase03/18-skip-lobby-resume.png) |

- `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test` 16개, `python python/validate_dataset.py`, `python -m unittest discover -s python -p 'test_*.py'` 27개.
- 브라우저에서 처음 방문, 반복 방문, 초대장 즉시 표시, 키보드 활성화와 초점 복원, 빠른 연속 입력과 터치, 건너뛰기, 미등록 음원, 움직임 줄이기, 기존 동화 읽기와 복원, 콘솔과 이미지 응답을 검사했다. 로비 입구 네 곳의 간판 중심이 실제 조작 영역에 들어있는지, 가로 화면에 스크롤이 없는지도 확인했다.
- 화면 확인 중 16:9에서 수첩 터치 영역이 기록실 간판을 덮는 부분을 발견해 수첩 영역을 바닥 쪽으로 줄였다. 지배인도 왼쪽 바닥 쪽에 배치하여 연습실 입구를 비워 두었다. 카메라 이동은 배경이 장면을 계속 채우는 범위로 조정했다.
- 디자인 범위 자체평가(4점 척도)는 세계관 4/4, 시각 3/4, 모션과 상호작용 3/4, 어린이 과업 3/4, 게임 몰입 3/4다. 배점 환산 72.5/90점이다. 학습 가독성 10점은 Phase 04 학습 화면이 범위 밖이어서 제외했다.
- **통과** 화면 비율별 장면과 입구, 기존 학습 진입과 세션·프로필 보존, 안내 상태 저장과 키보드 초점, 움직임 줄이기와 음원 미등록 상태. **미검증** 실제 태블릿과 펜·마이크, 화면 읽기 도구, 확대 배율별 검수와 사용자 테스트, 제품에 사용할 최종 음원과 한글 음성. 데이터 관련 세부 기능은 기존 테스트 범위에서 확인했다.
- 현재 캐릭터는 한 장의 임시 합성 그림이라 기본 호흡만 보인다. 눈과 귀를 따로 등록할 때 별도 움직임이 표시된다. 조명·문·간판의 일부도 배경에 그려져 있으므로 최종 에셋을 넣을 때 별도 레이어로 분리할 수 있다. 세로 휴대폰은 네 공간을 모두 유지하며, 가로 태블릿에 비해 그림과 간판이 작다.

## Phase 04 연결 계획

사용자 검수 뒤 중앙 출입구의 기존 도서관 연결점에 공연 포스터 선택을 붙인다. 실제 동화 극장에서는 상단 9%, 전체 폭 무대 59%, 대본 24%, 진행 8%를 시작값으로 삼고 해상도와 글 분량에 맞춰 조정한다. 밝은 황색 종이에 큰 한글 본문, 발화자 표시, 다시 듣기, 타자기와 문장 즉시 표시, 진행 버튼을 담는다. 상단 조작과 무대, 대본은 각 공간을 계속 유지하고 지배인은 필요할 때만 나온다. 자세한 문제 입력 UI와 장면별 캐릭터 연기는 Phase 04 범위다.
