import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const guideKey = 't-sum-theater-prologue-v1'
const learningKey = 'story-explorers-session-v2'
const profileKey = 'story-explorers-profile-v2'
const title = '.opening[data-opening-step="title"]'

/** 실제 어린이 진입점에서 프롤로그, 공간 선택, 기존 학습으로의 연결을 확인한다. */
export async function verifyTheaterOpening({ base, send, evaluate, waitFor, has, button, click, key, viewport, capture, startVideo, finishVideo }) {
  const shot = (name) => capture(name, process.env.THEATER_OPENING_SHOTS)
  const step = (stage) => waitFor(`document.querySelector('[data-opening-step="${stage}"]')`)
  const saved = (name) => evaluate(`localStorage.getItem(${JSON.stringify(name)})`)
  const openLobby = () => waitFor("document.querySelector('.opening--lobby')")
  const fastClick = (label) => evaluate(`(() => { const el = ${button(label)}; el.click(); el.click(); el.click() })()`)
  await viewport(1280, 800)
  const navigation = await send('Page.navigate', { url: base + '/' })
  assert.equal(navigation.errorText, undefined)
  await waitFor(`document.querySelector('${title}') && document.querySelector('img.opening-backdrop')?.naturalWidth > 0`)
  assert.equal(await saved(guideKey), null)
  assert.equal(await saved(learningKey), null)
  await startVideo()
  await delay(420)
  await shot('01-title')

  await fastClick('극장 시작하기')
  await step('envelope')
  await delay(330)
  await shot('02-envelope')
  const flap = await evaluate(`(() => { const r = ${button('초대장 봉투 열기')}.getBoundingClientRect(); return { x:r.x+r.width/2, y:r.y+r.height/2 } })()`)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  for (let tap = 0; tap < 2; tap += 1) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [flap] })
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await step('invitation')
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await waitFor("document.querySelector('.sk-typewriter').dataset.complete === 'false'")
  await click('전체 문장 보기')
  await waitFor("document.querySelector('.sk-typewriter').dataset.complete === 'true'")
  await delay(710)
  await shot('03-invitation')

  await click('초대에 응하기')
  await step('welcome')
  await waitFor("document.querySelector('.opening-rabbit img')?.naturalWidth > 0")
  await click('전체 문장 보기')
  await waitFor("document.querySelector('.sk-typewriter').dataset.complete === 'true'")
  await delay(320)
  await shot('04-manager-welcome')
  await fastClick('감독 임명 받기')
  await step('appointment')
  await waitFor("document.querySelector('img.opening-badge')?.naturalWidth > 0")
  await click('전체 문장 보기')
  await delay(740)
  assert.equal(JSON.parse(await saved(guideKey)).badgeEarned, true)
  await shot('05-appointment')

  await fastClick('극장 입장하기')
  await waitFor(has('극장이 문을 열고 있어요'))
  await delay(250)
  await shot('06-entering')
  await openLobby()
  await waitFor("document.querySelector('img.lobby-art')?.naturalWidth > 0")
  await delay(740)
  await shot('07-lobby-16x10')
  await finishVideo()
  const firstRecord = await saved(guideKey)
  assert.equal(JSON.parse(firstRecord).outcome, 'completed')
  assert.equal(await saved(learningKey), null)

  await click('소리 설정')
  await waitFor(has('이 공간의 배경 음악은 아직 등록되지 않았어요.'))
  await click('닫기', 'document.querySelector("dialog[open]")')
  await click('토끼 지배인 도움말')
  await waitFor(has('가운데 막을 열면 동화를 고를 수 있어요.'))
  await delay(280)
  await shot('08-lobby-help')
  await key('keyDown', 'Escape', 'Escape', 27)
  await key('keyUp', 'Escape', 'Escape', 27)
  await waitFor("document.activeElement.getAttribute('aria-label') === '토끼 지배인 도움말' && document.querySelector('.lobby-help .sk-presence').inert")
  await evaluate('document.activeElement.blur()')

  for (const [width,height,file] of [[1024,768,'09-lobby-4x3'],[1280,720,'10-lobby-16x9'],[390,844,'11-lobby-phone'],[768,1024,'19-lobby-portrait'],[1366,768,'20-lobby-desktop']]) {
    await viewport(width,height)
    await delay(200)
    const bounds = await evaluate(`(() => {
      const labels = [...document.querySelectorAll('.lobby-sign')];
      return { viewport: [innerWidth,innerHeight], document: [document.documentElement.scrollWidth,document.documentElement.scrollHeight], labels: labels.map(label => {
        const r=label.getBoundingClientRect(), spot=label.closest('button'), b=spot.getBoundingClientRect();
        return { label: label.innerText.trim(), rect: [r.left,r.top,r.right,r.bottom], touch: [b.width,b.height], hit: spot.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) };
      }) };
    })()`)
    assert(bounds.document[0] <= width && bounds.labels.length === 4 && bounds.labels.every(({ rect, touch, hit }) => rect[0] >= 0 && rect[2] <= width && rect[1] >= 0 && rect[3] <= height && touch.every(dimension => dimension >= 44) && hit) && (width < 600 || bounds.document[1] <= height), `${width}×${height} 로비 공간과 터치 영역: ${JSON.stringify(bounds)}`)
    await shot(file)
  }
  await viewport(1280, 800)

  for (const [label,id,shotName] of [['감독님의 연습실','practice','12-practice'],['공연 기록실','archive','13-archive'],['감독 수첩','notebook','14-notebook']]) {
    await evaluate(`${button(label)}.focus()`)
    if (id === 'practice') {
      await key('keyDown', ' ', 'Space', 32)
      await key('keyUp', ' ', 'Space', 32)
    } else await fastClick(label)
    await waitFor(`document.querySelector('.opening--lobby').dataset.lobbyTarget === '${id}'`)
    await delay(280)
    assert(await evaluate(`(() => {
      const scene = document.querySelector('.lobby-scene').getBoundingClientRect();
      const camera = document.querySelector('.lobby-scene .sk-camera').getBoundingClientRect();
      return camera.left <= scene.left + 1 && camera.right >= scene.right - 1 && camera.top <= scene.top + 1 && camera.bottom >= scene.bottom - 1;
    })()`), `${label} 카메라가 이동할 때 배경이 화면을 채운다`)
    await shot(shotName + '-selected')
    await waitFor("document.querySelector('dialog[open]')?.innerText.includes('준비 중')")
    await delay(250)
    await shot(shotName + '-preview')
    await click('닫기', 'document.querySelector("dialog[open]")')
    await waitFor(`!document.querySelector('dialog[open]') && document.activeElement.getAttribute('aria-label') === ${JSON.stringify(label)}`)
    await delay(680)
  }

  await send('Page.reload')
  await waitFor(has('다시 오셨군요, 감독님'))
  assert.equal(await saved(guideKey), firstRecord)
  await delay(730)
  await shot('15-returning')

  const entry = await evaluate(`(() => { const r = ${button('동화 극장')}.querySelector('.lobby-sign').getBoundingClientRect(); return { x:r.x+r.width/2,y:r.y+r.height/2 } })()`)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  for (let i=0; i<2; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [entry] })
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await waitFor(has('동화 극장으로 들어가고 있어요'))
  await delay(250)
  await shot('16-stage-selected')
  await waitFor(has('공연 예매소'))
  await click('토끼와 거북이 공연 선택')
  await click('공연 예매하기')
  await click('티켓으로 입장')
  await waitFor(has('숲속의 두 친구'))
  const learning = await saved(learningKey)
  const profile = await saved(profileKey)
  assert(JSON.parse(learning).sessionId)
  await shot('17-existing-reading')

  // 검수 브라우저에서 안내 키만 지워, 학습 중인 기기의 최초 방문 건너뛰기를 재현한다.
  await evaluate(`localStorage.removeItem(${JSON.stringify(guideKey)})`)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await send('Page.reload')
  await step('title')
  await click('극장 시작하기')
  await step('envelope')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".opening-envelope")).animationName'), 'none')
  await click('초대장 봉투 열기')
  await step('invitation')
  assert.equal(await evaluate("document.querySelector('.sk-typewriter').dataset.complete"), 'true')
  await fastClick('건너뛰기')
  await openLobby()
  assert.equal(JSON.parse(await saved(guideKey)).outcome, 'skipped')
  assert.equal(JSON.parse(await saved(guideKey)).badgeEarned, false)
  assert.equal(await saved(learningKey), learning)
  assert.equal(await saved(profileKey), profile)
  await shot('18-skip-lobby-resume')
  const skipRecord = await saved(guideKey)
  await click('프롤로그 다시 보기')
  await step('title')
  await waitFor(has('초대장을 다시 열어 볼까요?'))
  await fastClick('건너뛰기')
  await openLobby()
  assert.equal(await saved(guideKey), skipRecord)
  await click('이어 읽기')
  await waitFor(has('숲속의 두 친구'))
  assert.equal(await saved(learningKey), learning)
  assert.equal(await saved(profileKey), profile)
  console.log('Chrome: 최초·재방문·다시 보기·건너뛰기, 입장 중복 차단, 네 공간, 미등록 음원, 움직임 줄이기, 가로·세로 태블릿과 휴대폰, 기존 학습·저장 복원 통과')
}
