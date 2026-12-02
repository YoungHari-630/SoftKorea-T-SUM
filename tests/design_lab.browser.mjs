import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { verifyTheaterOpening } from './theater_opening.browser.mjs'
import { verifyPerformance } from './theater_performance.browser.mjs'
import { verifyCarousel } from './theater_carousel.browser.mjs'

const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((candidate) => candidate && existsSync(candidate))
assert(chrome, 'Chrome 또는 Chromium 실행 파일을 CHROME_PATH로 지정해 주세요.')
const base = process.env.DESIGN_LAB_URL ?? 'http://127.0.0.1:5174'
const output = process.env.DESIGN_LAB_SHOTS
const temp = resolve(tmpdir())
const profile = await mkdtemp(join(temp, 'softkorea-chrome-'))
const browser = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore', windowsHide: true })

async function eventually(check, description) {
  for (let attempts = 0; attempts < 100; attempts += 1) {
    const result = await check()
    if (result) return result
    await delay(70)
  }
  throw new Error(description)
}

let socket
try {
  const port = await eventually(async () => {
    try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0] } catch { return undefined }
  }, '브라우저 디버깅 연결을 열지 못했습니다.')
  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then((response) => response.json())
  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((accept, reject) => {
    socket.addEventListener('open', accept, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  let id = 0
  const pending = new Map()
  const loggedErrors = []
  const brokenAssets = []
  let videoFrames = null
  const openingOutput = process.env.THEATER_OPENING_SHOTS
  const recordVideo = Boolean(openingOutput && process.env.THEATER_OPENING_VIDEO)
  socket.addEventListener('message', ({ data }) => {
    const payload = JSON.parse(data)
    if (payload.id) {
      const pair = pending.get(payload.id)
      pending.delete(payload.id)
      if (payload.error) pair?.reject(new Error(payload.error.message))
      else pair?.accept(payload.result)
    }
    if (payload.method === 'Runtime.exceptionThrown') loggedErrors.push(payload.params.exceptionDetails.exception?.description ?? payload.params.exceptionDetails.text)
    if (payload.method === 'Runtime.consoleAPICalled' && payload.params.type === 'error') loggedErrors.push(payload.params.args.map((part) => part.value ?? part.description).join(' '))
    if (payload.method === 'Network.responseReceived' && payload.params.response.url.startsWith(base) && payload.params.response.status >= 400) brokenAssets.push(payload.params.response.url)
    if (payload.method === 'Page.screencastFrame') {
      if (videoFrames) videoFrames.push({ data: payload.params.data, time: payload.params.metadata.timestamp })
      void send('Page.screencastFrameAck', { sessionId: payload.params.sessionId })
    }
  })
  function send(method, params = {}) {
    const request = ++id
    return new Promise((accept, reject) => {
      pending.set(request, { accept, reject })
      socket.send(JSON.stringify({ id: request, method, params }))
    })
  }
  async function evaluate(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      .catch((cause) => { throw new Error(expression.slice(0, 280), { cause }) })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  const waitFor = (expr) => eventually(() => evaluate(`Boolean(${expr})`).catch((error) => {
    const cause = error.cause?.message ?? error.message
    // 새로고침 중 사라진 문서의 실행 문맥만 다음 검사 프레임에서 다시 조회한다.
    if (/Inspected target navigated|Execution context was destroyed|Cannot find context/.test(cause)) return false
    throw error
  }), expr)
  const has = (value) => `document.body.innerText.includes(${JSON.stringify(value)})`
  const button = (label, container = 'document') => `Array.from(${container}.querySelectorAll('button')).find(el => (el.getAttribute('aria-label') || el.innerText.trim()) === ${JSON.stringify(label)})`
  const click = (label, container) => evaluate(`${button(label, container)}.click()`)
  const key = (type, key, code, virtual) => send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: virtual })
  const viewport = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  async function capture(name, directory = output) {
    if (!directory) return
    await mkdir(directory, { recursive: true })
    const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(join(directory, `${name}.png`), Buffer.from(data, 'base64'))
  }
  async function beginVideo(directory, enabled) {
    if (!directory || !enabled) return
    videoFrames = []
    await send('Page.startScreencast', { format: 'jpeg', quality: 66, maxWidth: 960, maxHeight: 600, everyNthFrame: 2 })
  }
  async function saveVideo(directory, name) {
    if (!videoFrames) return
    await send('Page.stopScreencast')
    const frames = videoFrames
    videoFrames = null
    assert(frames.length >= 10, '공연 영상에 필요한 브라우저 프레임이 부족합니다.')
    await evaluate('window.__openingFrames = []; true')
    for (let index = 0; index < frames.length; index += 8) {
      await evaluate(`window.__openingFrames.push(...${JSON.stringify(frames.slice(index, index + 8))})`)
    }
    const encoded = await evaluate(`(async () => {
      const frames = window.__openingFrames;
      const canvas = document.createElement('canvas');
      canvas.width=960; canvas.height=600;
      const ctx=canvas.getContext('2d');
      const images=await Promise.all(frames.map(async f=>{const im=new Image();im.src='data:image/jpeg;base64,'+f.data;await im.decode();return im}));
      const stream=canvas.captureStream(25);
      const mime='video/webm;codecs=vp8';
      const chunks=[];
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000});
      const ended=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=reject});
      recorder.ondataavailable=(e)=>chunks.push(e.data);
      ctx.drawImage(images[0],0,0,960,600);
      recorder.start();
      for (let i=0;i<images.length;i++){
        ctx.drawImage(images[i],0,0,960,600);
        const interval=(frames[i+1]?.time-frames[i].time)*1000;
        await new Promise(r=>setTimeout(r,Number.isFinite(interval)?Math.min(750,Math.max(40,interval)):1100));
      }
      recorder.stop();
      await ended;
      stream.getTracks().forEach(t=>t.stop());
      delete window.__openingFrames;
      return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));});
    })()`)
    await writeFile(join(directory, name), Buffer.from(encoded, 'base64'))
  }
  const startVideo = () => beginVideo(openingOutput, recordVideo)
  const finishVideo = () => saveVideo(openingOutput, 'opening-to-lobby.webm')

  await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Network.enable')])
  await viewport(1024, 768)
  const navigation = await send('Page.navigate', { url: `${base}/design-lab` })
  assert.equal(navigation.errorText, undefined, '로컬 Design Lab 연결에 실패했습니다.')
  await waitFor("document.title === 'SoftKorea Design Lab' && document.querySelector('[data-stage]') && [...document.images].every(img => img.complete && img.naturalWidth > 0)")
  assert.equal(await evaluate('localStorage.length'), 0)
  assert.equal(await evaluate(`Math.round(${button('공연 시작')}.getBoundingClientRect().height) >= 44`), true)
  assert.equal(await evaluate(`${button('준비 중')}.getAttribute('aria-disabled')`), 'true')
  await capture('01-design-lab-4x3')
  await evaluate("document.querySelector('.lab-nav').scrollIntoView()")
  await capture('00-palette-and-buttons')
  const contrast = await evaluate(`(() => {
    const tokens = getComputedStyle(document.documentElement);
    const luminance = (name) => {
      const hex = tokens.getPropertyValue(name).trim().slice(1);
      return hex.match(/../g).map((pair,i) => {
        const c = parseInt(pair,16)/255;
        return (c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4) * [.2126,.7152,.0722][i];
      }).reduce((sum,n) => sum+n,0)
    };
    const pairs = [['--sk-ink','--sk-paper-light'],['--sk-ink','--sk-coral-light'],['--sk-ink','--sk-wood-deep'],['--sk-ink','--sk-gold'],['--sk-muted','--sk-page']];
    return pairs.map(pair => { const [low,high]=pair.map(luminance).sort((a,b)=>a-b); return (high+.05)/(low+.05); });
  })()`)
  assert(contrast.every((ratio) => ratio >= 4.5))
  await click('다시 듣기')
  await waitFor(has('보조 행동을 눌렀어요.'))
  await evaluate("document.querySelectorAll('.sk-option')[0].click()")
  await waitFor("document.querySelector('.sk-option[data-state=correct]') && document.querySelector('progress').value === 2")
  await evaluate(`${button('확인창 열기')}.focus(); ${button('확인창 열기')}.click()`)
  await waitFor("document.querySelector('dialog').open")
  await key('keyDown', 'Escape', 'Escape', 27)
  await key('keyUp', 'Escape', 'Escape', 27)
  await waitFor("!document.querySelector('dialog').open && document.activeElement.innerText.trim() === '확인창 열기'")
  await click('확인창 열기')
  await waitFor("document.querySelector('dialog').open")
  await evaluate(`const ok = ${button('확인','document.querySelector("dialog")')}; ok.click(); ok.click()`)
  await waitFor(has('확인 1회'))

  await click('움직임')
  await waitFor(has('무대 연출'))
  const motionSection = 'document.querySelector(".lab-motion-grid")'
  await click('커튼 닫기', motionSection)
  await waitFor(`${motionSection}.querySelector('.sk-curtain').dataset.closed === 'true'`)
  await click('커튼 열기', motionSection)
  await click('카메라 확대', motionSection)
  await waitFor(`${button('카메라 확대', motionSection)}.getAttribute('aria-pressed') === 'true'`)
  await click('카메라 확대', motionSection)
  await evaluate(`const move = ${button('장면 전환')}; move.click(); move.click(); move.click()`)
  await waitFor(`${button('장면 전환')}.getAttribute('aria-busy') === 'true'`)
  await click('전환 건너뛰기')
  await waitFor(has('완료된 전환 1회'))
  await delay(700)
  assert.equal(await evaluate(has('완료된 전환 1회')), true)
  await click('장면 전환')
  await waitFor(has('완료된 전환 2회'))
  await click('타자기 다시 재생')
  await waitFor("document.querySelector('.sk-typewriter').dataset.complete === 'false'")
  const lineHeight = await evaluate("document.querySelector('.sk-dialogue-motion').getBoundingClientRect().height")
  assert.equal(await evaluate("document.querySelector('.sk-script-word').disabled"), true)
  await click('전체 문장 보기')
  await waitFor("document.querySelector('.sk-typewriter').dataset.complete === 'true' && !document.querySelector('.sk-script-word').disabled && document.querySelector('.sk-script-word').innerText === '무대'")
  assert.equal(await evaluate("document.querySelector('.sk-dialogue-motion').getBoundingClientRect().height"), lineHeight)
  await click('무대')
  await waitFor("document.querySelector('dialog').open")
  await click('닫기', 'document.querySelector("dialog")')
  assert.equal(await evaluate(`import('/src/theater/motion.tsx').then(m => m.graphemes('한글👩‍🚀').length)`), 3)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await waitFor("document.querySelector('[data-sk-motion=reduced]')")
  await click('타자기 다시 재생')
  await click('장면 전환')
  await waitFor("document.querySelector('.sk-typewriter').dataset.complete === 'true' && document.body.innerText.includes('완료된 전환 3회')")
  assert.equal(await evaluate("parseFloat(getComputedStyle(document.querySelector('.sk-camera')).transitionDuration) <= .001"), true)
  await send('Emulation.setEmulatedMedia', { features: [] })
  await viewport(1280, 800)
  await evaluate("document.querySelector('.lab-nav').scrollIntoView()")
  await delay(240)
  await capture('02-motion-16x10')
  await click('조명 켜기', motionSection)
  await waitFor("getComputedStyle(document.querySelector('.lab-motion-grid .sk-stage-light')).opacity === '0'")
  await capture('12-stage-light-off')

  await click('소리')
  await waitFor(has('오디오 믹서'))
  await click('로비 배경 음악 재생')
  await waitFor(has('음원이 미등록 상태예요'))
  await evaluate("document.querySelector('.lab-nav').scrollIntoView()")
  await capture('03-audio-16x10')
  // 실제 엔진 검수에만 쓰는 메모리 WAV. 에셋이나 학습 데이터로 저장하지 않는다.
  await evaluate(`(() => {
    const fields = [...document.querySelectorAll('input[type=file]')];
    for (const [index, field] of fields.entries()) {
      const rate = 8000, length = rate * 3;
      const bytes = new ArrayBuffer(44 + length*2), view = new DataView(bytes);
      const str = (offset, text) => [...text].forEach((ch,i) => view.setUint8(offset+i,ch.charCodeAt(0)));
      str(0,'RIFF'); view.setUint32(4,bytes.byteLength-8,true); str(8,'WAVE'); str(12,'fmt ');
      view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
      view.setUint32(24,rate,true); view.setUint32(28,rate*2,true); view.setUint16(32,2,true); view.setUint16(34,16,true);
      str(36,'data'); view.setUint32(40,length*2,true);
      for(let i=0;i<length;i++) view.setInt16(44+2*i,Math.sin(i*2*Math.PI*(160+index*40)/rate)*900,true);
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], 'browser-check-'+index+'.wav', {type:'audio/wav'}));
      field.files = transfer.files; field.dispatchEvent(new Event('change',{bubbles:true}));
    }
  })()`)
  await evaluate(`${button('로비 배경 음악 재생')}.scrollIntoView({block:'center'})`)
  const point = await evaluate(`(() => { const r = ${button('로비 배경 음악 재생')}.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2} })()`)
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 })
  await waitFor(has('배경 음악 반복 재생'))
  await click('무대 배경 음악 재생')
  await waitFor(has('무대 배경 음악 · 재생을 시작했어요.'))
  await click('종이 효과음 재생')
  await waitFor(has('종이 효과음 · 재생을 시작했어요.'))
  await click('안내 음성 재생')
  await waitFor(has('이야기 음성 재생 · BGM 더킹'))
  await click('녹음 상태 모의 전환')
  await waitFor(has('녹음 상태 · 다른 오디오 차단'))
  await click('녹음 상태 모의 전환')
  await waitFor(has('배경 음악 반복 재생'))
  await click('음성 다시 듣기')
  await waitFor(has('이야기 음성 재생 · BGM 더킹'))
  await click('음성 정지')
  await waitFor(has('이야기 음성을 멈췄어요.'))
  await click('음소거')
  assert.equal(await evaluate(`${button('음소거')}.getAttribute('aria-pressed')`), 'true')
  await evaluate(`(() => { const field = document.querySelectorAll('input[type=file]')[2]; const transfer = new DataTransfer(); transfer.items.add(new File(['invalid'],'bad.wav',{type:'audio/wav'})); field.files = transfer.files; field.dispatchEvent(new Event('change',{bubbles:true})); })()`)
  await click('종이 효과음 재생')
  await waitFor(has('파일을 읽거나 재생하지 못했어요.'))

  await click('화면 비율')
  await waitFor(has('가로형 태블릿'))
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  const metrics = []
  const layoutRects = `(() => Object.fromEntries(['bar','stage','script','progress'].map((part) => {
    const { x,y,width,height } = document.querySelector('.sk-layout-'+part).getBoundingClientRect();
    return [part,{x,y,width,height}];
  })))()`
  for (const [width,height,ratio,file] of [[1024,768,'4:3','04-tablet-4x3'],[1280,800,'16:10','05-tablet-16x10'],[1280,720,'16:9','06-tablet-16x9']]) {
    await viewport(width,height)
    await click(ratio)
    await evaluate("document.querySelector('.lab-device').scrollIntoView({ block: 'center' })")
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('.lab-device')).aspectRatio === ${JSON.stringify(ratio.replace(':',' / '))}`), true)
    assert.equal(await evaluate("document.querySelector('.sk-layout-bar strong').innerText"), '토끼와 거북이')
    assert.equal(await evaluate("document.querySelector('.sk-stage-guide').inert && !document.querySelector('.lab-layout-stage .sk-rabbit-cutout')"), true)
    const before = await evaluate(layoutRects)
    assert(before.stage.width >= before.bar.width - 1)
    assert(before.stage.height > before.bar.height + before.script.height)
    await capture(file)
    if (ratio === '16:10') await capture('09-guide-before')
    await click('도움말')
    await waitFor("document.querySelector('.sk-stage-guide').dataset.open === 'true' && getComputedStyle(document.querySelector('.sk-stage-guide')).opacity === '1'")
    assert.deepEqual(await evaluate(layoutRects), before)
    assert.equal(await evaluate(`(() => {
      const g = document.querySelector('.sk-stage-guide').getBoundingClientRect();
      const stage = document.querySelector('.sk-layout-stage').getBoundingClientRect();
      const script = document.querySelector('.sk-layout-script').getBoundingClientRect();
      const actor = document.querySelector('.lab-layout-stage .lab-paper-turtle').getBoundingClientRect();
      const overlapsActor = g.left < actor.right && g.right > actor.left && g.top < actor.bottom && g.bottom > actor.top;
      return g.top >= stage.top && g.right <= stage.right && g.bottom <= script.top && !overlapsActor;
    })()`), true)
    if (ratio === '16:10') await capture('10-guide-open')
    await key('keyDown', 'Escape', 'Escape', 27)
    await key('keyUp', 'Escape', 'Escape', 27)
    await waitFor("document.querySelector('.sk-stage-guide').inert && document.activeElement.getAttribute('aria-label') === '도움말' && getComputedStyle(document.querySelector('.sk-stage-guide')).visibility === 'hidden'")
    assert.deepEqual(await evaluate(layoutRects), before)
    if (ratio === '16:10') await capture('11-guide-after')
    metrics.push(`${ratio} 무대 ${Math.round(before.stage.width)}×${Math.round(before.stage.height)} · 안내 전·중·후 동일`)
  }
  const surface = await evaluate(`(() => { const r = document.querySelector('.sk-swipe').getBoundingClientRect(); return {x: r.left+r.width*.6, y:r.top+r.height*.35} })()`)
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [surface] })
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...surface, x: surface.x - 100 }] })
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await waitFor("document.querySelector('.lab-layout-copy-label').innerText.includes('장면 2 / 3')")
  await click('이전 장면')
  await waitFor("document.querySelector('.lab-layout-copy-label').innerText.includes('장면 1 / 3')")
  await evaluate(`${button('감독 수첩')}.focus(); ${button('감독 수첩')}.click()`)
  await waitFor("document.querySelector('dialog').open")
  await click('닫기', 'document.querySelector("dialog")')
  await waitFor("document.activeElement.getAttribute('aria-label') === '감독 수첩'")
  for (const [width,height,file] of [[768,1024,'07-tablet-portrait'],[390,844,'08-mobile']]) {
    await viewport(width,height)
    if (width === 390) {
      await click('화면 비율')
      await waitFor("document.querySelector('.lab-device').clientWidth > 0")
      await click('도움말')
      await waitFor("document.querySelector('.sk-stage-guide').dataset.open === 'true'")
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
      await click('안내 닫기')
      await waitFor("document.querySelector('.sk-stage-guide').inert")
    }
    await click('기본 요소')
    await evaluate('window.scrollTo(0,0)')
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
    await capture(file)
  }
  assert.equal(await evaluate('localStorage.length'), 0)
  assert.deepEqual(loggedErrors, [])
  assert.deepEqual(brokenAssets, [])
  await verifyTheaterOpening({ base, send, evaluate, waitFor, has, button, click, key, viewport, capture, startVideo, finishVideo })
  await verifyPerformance({ send, evaluate, waitFor, has, button, click, key, viewport, capture, beginVideo, saveVideo })
  await verifyCarousel({ base, send, evaluate, waitFor, button, click, key, viewport, capture })
  if (process.env.DESIGN_LAB_PREVIEW_URL) {
    const production = await send('Page.navigate', { url: process.env.DESIGN_LAB_PREVIEW_URL + '/design-lab' })
    assert.equal(production.errorText, undefined)
    await waitFor("document.querySelector('.opening[data-opening-step=title]')")
    assert.notEqual(await evaluate('document.title'), 'SoftKorea Design Lab')
  }
  assert.deepEqual(loggedErrors, [])
  assert.deepEqual(brokenAssets, [])
  console.log('Chrome: 공용 버튼·확인창·초점, 중복 전환, 한글 타자기, OS 동작 줄이기, 실제 WAV 재생·더킹·오류, 스와이프·화면 비율, 학습 진입과 콘솔·에셋 검사 통과')
  console.log('주요 색상 조합 대비:', contrast.map((value) => value.toFixed(2)).join(', '))
  console.log(metrics.join('\n'))
} finally {
  socket?.close()
  browser.kill()
  if (dirname(resolve(profile)) === temp && basename(profile).startsWith('softkorea-chrome-')) {
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 120 }).catch((error) => console.warn('브라우저 임시 프로필 정리:', error.message))
  }
}

