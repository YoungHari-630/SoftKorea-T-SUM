import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const sessionKey = 'story-explorers-session-v2'
const profileKey = 'story-explorers-profile-v2'
const shots = process.env.THEATER_PERFORMANCE_SHOTS

/** 임시 Chrome 프로필에서 원본 동화로 실제 예매부터 두 결말, 필기, 점수를 확인한다. */
export async function verifyPerformance({ send, evaluate, waitFor, has, button, click, key, viewport, capture, beginVideo, saveVideo }) {
  const shot = (name) => capture(name, shots)
  const query = (selector) => 'document.querySelector(' + JSON.stringify(selector) + ')'
  const exists = (selector) => waitFor(query(selector))
  const saved = (name) => evaluate('JSON.parse(localStorage.getItem(' + JSON.stringify(name) + '))')
  const current = () => saved(sessionKey)
  const profile = () => saved(profileKey)
  const fast = (label) => evaluate('(() => { const el = ' + button(label) + '; el.click(); el.click(); el.click() })()')
  const press = async (label, code, virtual) => {
    await key('keyDown', label, code, virtual)
    await key('keyUp', label, code, virtual)
  }
  const phase = (name) => exists('.performance[data-phase="' + name + '"]')
  const scene = (name) => waitFor(query('.performance-scene h1') + '?.innerText === ' + JSON.stringify(name))
  const tablets = [[1024,640], [1280,800], [1024,768], [1366,768], [1920,1080]]
  async function inspectLayout(name, selectors, tall = false) {
    for (const [width, height] of tablets) {
      await viewport(width, height)
      await delay(100)
      const bounds = await evaluate(`(() => {
        const boxes = ${JSON.stringify(selectors)}.map(selector => {
          const item = document.querySelector(selector), r = item?.getBoundingClientRect();
          return r ? {selector,left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height} : null;
        });
        return {h:document.documentElement.scrollHeight,w:document.documentElement.scrollWidth,boxes};
      })()`)
      assert(bounds.w <= width + 1 && (tall || bounds.h <= height + 2) && bounds.boxes.every((box) => box && box.w > 10 && box.h > 10 && box.left >= -1 && box.right <= width + 1 && box.top >= -1 && box.bottom <= height + 2), `${name} · ${width}×${height} · ${JSON.stringify(bounds)}`)
      if (width === 1024 && height === 640) await shot(`${name}-1024x640`)
    }
    await viewport(1280, 800)
    await delay(130)
  }
  const next = async () => {
    await evaluate(query('.performance-next .sk-button--ticket') + '.click()')
    await waitFor(query('.performance') + '?.dataset.leaving === "false"')
  }

  await send('Emulation.setEmulatedMedia', { features: [] })
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await viewport(1280, 800)
  await evaluate('localStorage.clear()')
  await send('Page.reload')
  await exists('.opening[data-opening-step="title"]')
  await click('극장 시작하기')
  await exists('.opening[data-opening-step="envelope"]')
  const envelope = query('.opening-envelope-button')
  assert.equal(await evaluate(envelope + '.innerText.trim()'), '')
  assert.equal(await evaluate('getComputedStyle(' + envelope + '.querySelector(".opening-envelope")).animationName'), 'envelope-invite')
  await waitFor(envelope + '?.querySelector("img")?.naturalWidth > 0')
  await delay(440)
  await shot('01-envelope')
  await inspectLayout('envelope', ['.opening-envelope-button', '.opening-envelope-instruction', '.opening-skip'])
  // 로드 오류를 같은 DOM에 전달하여 대체 봉투에서도 다음 단계로 갈 수 있는지 확인한다.
  await evaluate(envelope + '.querySelector("img").dispatchEvent(new Event("error"))')
  await exists('.opening-envelope-fold')
  await evaluate(envelope + '.focus()')
  await press(' ', 'Space', 32)
  await exists('.opening[data-opening-step="invitation"]')
  await click('전체 문장 보기')
  await exists('.sk-typewriter[data-complete="true"]')
  await inspectLayout('invitation', ['.opening-letter', '.opening-letter .sk-button--primary'])
  await fast('건너뛰기')
  await exists('.opening--lobby')
  await click('동화 극장')
  await exists('.booking-poster img')
  await waitFor(query('.booking-poster img') + '.naturalWidth > 0')
  assert.equal(await current(), null)
  assert.equal(await evaluate('document.querySelectorAll(".booking-poster").length'), 1)
  assert.equal(await evaluate(query('.poster-nav')), null)
  assert.equal(await evaluate(query('.booking-slip')), null)
  assert.equal(await evaluate(has('흥부와 놀부')), false)
  await beginVideo(shots, process.env.THEATER_PERFORMANCE_VIDEO)
  await delay(560)
  assert(await evaluate(`(() => {
    const left = document.querySelector('.booking-transition .sk-curtain-left').getBoundingClientRect();
    const right = document.querySelector('.booking-transition .sk-curtain-right').getBoundingClientRect();
    return left.right <= 1 && right.left >= innerWidth - 1;
  })()`), '열린 커튼은 예매소 조작을 가리지 않는다.')
  await shot('02-box-office')
  await inspectLayout('posters', ['.poster-exhibit[aria-current=true]', '.poster-instruction'])
  await click('토끼와 거북이 공연 선택')
  await exists('[data-booking-step="detail"]')
  await click('공연 포스터로')
  await exists('[data-booking-step="posters"]')
  await click('토끼와 거북이 공연 선택')
  await exists('[data-booking-step="detail"]')
  await delay(640)
  await shot('02b-details')
  await inspectLayout('details', ['.booking-selection .booking-poster', '.booking-actions .sk-button--ticket'])
  await click('읽기 설정')
  assert.equal(await evaluate('document.querySelectorAll("dialog[open] select").length'), 1)
  await evaluate(`(() => { const field = document.querySelector('dialog[open] select'); field.value = '꽃잎길'; field.dispatchEvent(new Event('change', { bubbles:true })); })()`)
  await click('닫기', 'document.querySelector("dialog[open]")')
  await click('공연 예매하기')
  await waitFor(has('예매 완료'))
  assert.equal(await current(), null)
  await delay(660)
  await shot('03-ticket')
  await inspectLayout('ticket', ['.issued-ticket', '.booking-admit'])
  await fast('티켓으로 입장')
  await waitFor(has('공연이 곧 시작돼요'))
  await delay(270)
  await shot('04-ticket-curtain')
  await scene('숲속의 두 친구')
  await exists('.sk-typewriter[data-complete="false"]')
  assert.equal((await current()).questionLevel, '꽃잎길')
  assert.equal((await current()).readingMode, 'together')
  const runId = (await current()).sessionId
  const scriptHeight = await evaluate(query('.performance-script') + '.getBoundingClientRect().height')
  await click('전체 문장 보기')
  await exists('.sk-typewriter[data-complete="true"]')
  assert.equal(await evaluate(query('.performance-script') + '.getBoundingClientRect().height'), scriptHeight)
  assert(await evaluate(`(() => {
    const stage = document.querySelector('.performance-stage').getBoundingClientRect();
    const font = parseFloat(getComputedStyle(document.querySelector('.performance-script-text')).fontSize);
    return stage.width === document.documentElement.clientWidth && font >= 22 && font <= 28 && document.documentElement.scrollHeight <= innerHeight + 1;
  })()`), '16:10에 무대와 대본·진행 조작이 같이 들어온다.')
  await click('대본 다시 듣기')
  const voiceObserved = await waitFor(query('.performance-voice-note') + ' || document.querySelector(".performance-tts").dataset.voiceState === "playing"')
  assert(voiceObserved)
  if (await evaluate('document.querySelector(".performance-tts").dataset.voiceState === "playing"')) {
    await click('음성 일시 정지')
    await exists('.performance-tts[data-voice-state="paused"]')
    await click('음성 이어서 재생')
    await exists('.performance-tts[data-voice-state="playing"]')
    await shot('08-voice-playback')
    console.log('Chrome: 한국어 음성 재생 시작, 일시 정지, 재개 상태 확인')
  } else {
    await waitFor(has('글로 계속 읽을 수 있어요.'))
    await shot('08-voice-fallback')
  }
  await click('음소거')
  await waitFor(query('button[aria-label="대본 다시 듣기"]') + '.disabled')
  await click('음소거')
  await waitFor('!document.querySelector(\'button[aria-label="대본 다시 듣기"]\').disabled')
  await delay(200)
  await shot('05-stage-16x10')
  await evaluate('window.readingPuppet = document.querySelector(".performance-stage [data-actor=rabbit]"); true')
  await fast('문제 만나기')
  await phase('quiz')
  const quiz = await current()
  const q = quiz.questionIds[quiz.questionIndex]
  assert.equal(quiz.sessionId, runId)
  assert.equal(quiz.sceneId, 'S01')
  await delay(660)
  assert(await evaluate(`(() => {
    const panel = document.querySelector('.performance-paper-panel').getBoundingClientRect();
    const cast = Array.from(document.querySelectorAll('.performance-stage [data-actor]')).map(el => el.getBoundingClientRect());
    const rows = Array.from(document.querySelectorAll('.answer-list button')).map(el => el.getBoundingClientRect());
    return window.readingPuppet === document.querySelector('.performance-stage [data-actor=rabbit]') &&
      cast.length === 2 && cast.every(el => el.left >= 0 && el.right <= innerWidth && (el.right <= panel.left + 1 || el.left >= panel.right - 1)) &&
      rows.length === 3 && rows.every((el,index) => el.height >= 44 && (!index || el.top > rows[index-1].bottom) && el.left === rows[0].left);
  })()`), '한 무대에서 인형은 양옆에, 선택지는 세로 한 열에 표시된다.')
  assert(await evaluate('!window.speechSynthesis?.speaking'), '이야기 음성은 문제판으로 넘어갈 때 멈춘다.')
  await shot('09-objective')
  await inspectLayout('question', ['.stage-question h1', '.stage-question .quiz-actions'])
  assert(await evaluate(`(() => {
    const choice = document.querySelector('.answer-list button span:nth-child(2)');
    const original = choice.textContent;
    const before = choice.parentElement.getBoundingClientRect().height;
    choice.textContent = (original + ' ').repeat(40);
    const panel = document.querySelector('.stage-question-scroll');
    const wrapped = choice.parentElement.getBoundingClientRect().height > before && panel.scrollHeight > panel.clientHeight && panel.scrollWidth <= panel.clientWidth + 1;
    choice.textContent = original;
    return wrapped;
  })()`), '긴 선택지는 가로로 잘리지 않고 여러 줄로 늘어나며 질문판에서만 스크롤한다.')
  const choices = '.answer-list button'
  await click('본문 단서 보기')
  const quizWithHint = await current()
  await click('본문 다시 보기')
  await phase('story')
  assert.deepEqual(await current(), quizWithHint)
  await click('진행 중인 문제로 돌아가기')
  await phase('quiz')
  assert.deepEqual(await current(), quizWithHint)
  await evaluate(`(() => { const answer = document.querySelectorAll('${choices}')[1]; answer.click(); answer.click(); })()`)
  await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).answers[${JSON.stringify(q)}]?.attemptCount === 1`)
  await evaluate(`document.querySelectorAll('${choices}')[0].click()`)
  await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).answers[${JSON.stringify(q)}]?.attemptCount === 2`)
  const firstAnswer = (await current()).answers[q]
  assert.deepEqual([firstAnswer.selectedAnswer, firstAnswer.lastSelectedAnswer], [1, 0])
  assert.equal(firstAnswer.isCorrect, true)
  await shot('10-retry-feedback')
  await fast('다음으로')
  await scene('달리기 시합')
  await waitFor(query('.performance-piece[data-actor="rabbit"][data-speaking="true"]'))
  await waitFor(query('.script-portrait[data-speaker="rabbit"] img') + '?.naturalWidth > 0')
  await shot('11-dialogue-puppet')
  await click('전체 문장 보기')
  assert(await evaluate('document.querySelectorAll(".sk-script-block").length === 4'))

  let sawHandwriting = false
  for (let steps = 0; steps < 40; steps += 1) {
    const state = await current()
    if (state.phase === 'result') break
    if (state.phase === 'story') {
      if (state.sceneId === 'S04') {
        await click('전체 문장 보기')
        await waitFor(query('.performance-piece[data-pose="rest"] img') + '?.naturalWidth > 0')
        await delay(250)
        await shot('11b-sleeping-puppet')
      }
      if (state.sceneId === 'S07-A') {
        await click('전체 문장 보기')
        await shot('15-ending')
      }
      await next()
      continue
    }
    if (state.phase === 'branch') {
      assert.equal(state.branchHistory.length, 0)
      assert.equal(await evaluate(query('.branch-page') + '.innerText.includes("정답이나 오답이 없어요")'), true)
      assert.equal(await evaluate('document.querySelectorAll(".branch-poster-art > img").length'), 2)
      assert.equal(await evaluate(query('.branch-page') + '.innerText.includes("결승선")'), false)
      await delay(650)
      await shot('14-branch')
      await inspectLayout('branch', ['.stage-branch .branch-poster:first-child', '.stage-branch .branch-poster:last-child'])
      await evaluate('(() => { const choice = document.querySelector(".branch-choices button"); choice.click(); choice.click(); })()')
      await phase('story')
      continue
    }
    if (await evaluate(query('.open-response-page') + ' !== null')) {
      await exists('.handwriting-canvas')
      const currentQuestion = state.questionIds[state.questionIndex]
      const canvas = await evaluate(`(() => { const el = document.querySelector('.handwriting-canvas'); el.scrollIntoView({ block:'center' }); const r=el.getBoundingClientRect(); return {x:Math.round(r.x+r.width*.4), y:Math.round(r.y+r.height*.45)}; })()`)
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [canvas] })
      await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: canvas.x+30, y: canvas.y-20 }] })
      await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: canvas.x+66, y: canvas.y+7 }] })
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await send('Emulation.setTouchEmulationEnabled', { enabled: false })
      await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).openResponses[${JSON.stringify(currentQuestion)}]?.handwritingSaved`)
      const stored = (await current()).openResponses[currentQuestion]
      assert.equal(typeof stored.handwritingRef, 'string')
      await click('마지막 획 되돌리기')
      await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).openResponses[${JSON.stringify(currentQuestion)}]?.handwritingRef == null`)
      await click('되돌린 획 다시 실행')
      await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).openResponses[${JSON.stringify(currentQuestion)}]?.handwritingSaved`)
      await click('지우개')
      assert(await evaluate(button('지우개') + '.classList.contains("is-active")'))
      const stroke = await evaluate(`(() => {const r = document.querySelector('.handwriting-canvas').getBoundingClientRect(); return { x:Math.round(r.left+r.width*.4),y:Math.round(r.top+r.height*.45)}})()`)
      for (const [type, x, y] of [['mousePressed',stroke.x,stroke.y],['mouseMoved',stroke.x+38,stroke.y-12],['mouseReleased',stroke.x+38,stroke.y-12]]) {
        await send('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',buttons:type==='mouseReleased'?0:1,clickCount:1,pointerType:'pen'})
      }
      await waitFor(has('2획 보관'))
      await click('마지막 획 되돌리기')
      await waitFor(has('1획 보관'))
      await click('펜')
      await delay(600)
      const preservedInk = (await current()).openResponses[currentQuestion]
      await shot('12-handwriting')
      await inspectLayout('open-question', ['.performance-paper-panel[data-task="open_ended"]', '.open-response-actions'], true)
      await evaluate(button('감독 수첩') + '.focus()')
      await click('감독 수첩')
      await waitFor(has('닫으면 보고 있던 장면이나 쓰던 답으로 돌아가요.'))
      await shot('13-notebook')
      await press('Escape', 'Escape', 27)
      await waitFor('!document.querySelector("dialog[open]")')
      assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'), '감독 수첩')
      assert.deepEqual((await current()).openResponses[currentQuestion], preservedInk)
      await click('도움 받아 쓰기')
      await exists('.form-label textarea')
      await evaluate(query('.form-label textarea') + '.focus()')
      await send('Input.insertText', { text: '나무에는 시원한 그늘이 있어요.' })
      await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).openResponses[${JSON.stringify(currentQuestion)}]?.text?.includes('시원한 그늘')`)
      await shot('12b-text-response')
      await click('말하기')
      await click('이 문장으로 답할게요')
      await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).openResponses[${JSON.stringify(currentQuestion)}]?.speechConfirmed`)
      await shot('12c-speech-confirmation')
      await click('손글씨')
      await exists('.handwriting-canvas')
      assert.equal((await current()).openResponses[currentQuestion].handwritingRef, stored.handwritingRef)
      await click('문자 인식 연결 확인')
      await waitFor(`JSON.parse(localStorage.getItem("${sessionKey}")).openResponses[${JSON.stringify(currentQuestion)}]?.ocrStatus === "not-connected"`)
      await click('답변 저장하기')
      await waitFor(has('답변을 이 기기에 저장했어요'))
      assert.equal((await current()).openResponses[currentQuestion].completed, true)
      await click('다음으로')
      sawHandwriting = true
    } else {
      await click('나중에 풀기')
    }
    await waitFor(query('.performance') + '?.dataset.leaving === "false"')
  }
  assert(sawHandwriting, '실제 꽃잎길 개방형 문항이 열렸는지 확인한다.')
  await phase('curtain')
  assert.equal(await evaluate(query('.performance-script')), null)
  await exists('.performance-stage[data-curtain-step="bow"]')
  await waitFor(`(() => {
    const puppets = [...document.querySelectorAll('.performance-stage [data-actor]')];
    return puppets.length === 2 && puppets.every(el => parseFloat(getComputedStyle(el).left) > innerWidth * .3 && parseFloat(getComputedStyle(el).left) < innerWidth * .7 &&
      getComputedStyle(el.querySelector('img')).animationName === 'show-curtain-bow');
  })()`)
  await delay(365)
  await shot('15b-curtain-bow')
  await exists('.performance-stage[data-curtain-step="closed"] .sk-curtain[data-closed="true"]')
  await delay(360)
  await shot('15c-curtain-closed')
  await phase('result')
  await waitFor(has('공연을 마쳤어요!'))
  assert.equal(await evaluate(query('.score-ring')), null)
  assert.equal(await evaluate(has('익명 기록 내보내기')), false)
  const endingRun = await current()
  assert.equal(endingRun.sessionId, runId)
  assert.equal(endingRun.reachedEndingId, 'S07-A')
  assert.equal(endingRun.branchHistory.length, 1)
  assert.equal(endingRun.keyAwardedThisRun, true)
  assert.deepEqual(endingRun.answers[q], firstAnswer)
  assert(Object.values(endingRun.answers).some((answer) => answer.selectedAnswer === null))
  const completedProfile = await profile()
  assert.deepEqual(completedProfile.stories['rabbit-and-turtle'].foundEndingIds, ['S07-A'])
  await shot('16-completion')
  await inspectLayout('complete', ['.show-complete h1', '.show-complete-actions'])
  await saveVideo(shots, 'booking-to-finale.webm')

  await send('Page.reload')
  await exists('.opening--lobby')
  await click('동화 극장')
  await exists('.poster-exhibit')
  await click('예매소 메뉴')
  await evaluate('document.querySelector("dialog[open] details").open = true')
  await click('최근 상세 학습 기록')
  await exists('.learning-record .score-ring')
  await exists('.record-responses')
  await delay(260)
  await shot('16b-learning-record')
  await evaluate(`(() => {
    const create = URL.createObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = (blob) => { window.savedExport = blob; return create(blob); };
    HTMLAnchorElement.prototype.click = function() { if (!this.download.startsWith('story-session-')) click.call(this); };
    window.restoreExport = () => { URL.createObjectURL = create; HTMLAnchorElement.prototype.click = click; };
  })()`)
  await click('익명 기록 내보내기')
  const report = await evaluate('window.savedExport.text().then(JSON.parse)')
  assert.deepEqual(report.session, endingRun)
  await evaluate('window.restoreExport()')
  await click('공연 예매소로')
  await click('극장 로비로')
  await click('지난 결과 보기')
  await phase('result')
  assert.deepEqual(await current(), endingRun)
  assert.deepEqual(await profile(), completedProfile)
  await click('다른 갈림길 탐험하기')
  await phase('branch')
  await evaluate('document.querySelectorAll(".branch-choices button")[1].click()')
  await phase('story')
  await scene('거북이가 토끼를 깨웠어요')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await exists('.sk-typewriter[data-complete="true"]')
  for (const [width,height,name] of [[1024,640,'stage-1024x640'], [1280,800,'stage-1280x800'], [1024,768,'stage-1024x768'], [1366,768,'stage-1366x768'], [1920,1080,'stage-1920x1080'], [1280,720,'stage-1280x720'], [768,1024,'17-stage-portrait'], [390,844,'18-stage-phone']]) {
    await viewport(width,height)
    await delay(110)
    const dimensions = await evaluate(`(() => {
      const stage = document.querySelector('.performance-stage').getBoundingClientRect();
      const text = document.querySelector('.performance-script-text');
      const nav = document.querySelector('.performance-next').getBoundingClientRect();
      const note = document.querySelector('.performance-voice-note')?.getBoundingClientRect();
      const paper = document.querySelector('.performance-script').getBoundingClientRect();
      return { viewport:document.documentElement.clientWidth, width: stage.width, stage:stage.height, font:parseFloat(getComputedStyle(text).fontSize), nav:nav.bottom,
        scroll:document.documentElement.scrollWidth, lines:[...text.querySelectorAll('.sk-script-block')].map(line=>line.getBoundingClientRect().bottom),
        voiceFits: !note || note.left >= paper.left && note.right <= paper.right && note.bottom <= paper.top };
    })()`)
    assert.equal(dimensions.width, dimensions.viewport)
    assert(dimensions.scroll <= width)
    assert(dimensions.voiceFits, JSON.stringify(dimensions))
    if (width >= 1024) {
      assert(dimensions.stage >= height * .45, JSON.stringify(dimensions))
      assert(dimensions.font >= 22 && dimensions.font <= 28, JSON.stringify(dimensions))
      assert(dimensions.nav <= height + 1 && dimensions.lines.every((bottom) => bottom <= height), JSON.stringify(dimensions))
    }
    await shot(name)
  }
  await viewport(1280,800)
  await next()
  await scene('함께 도착한 두 친구')
  for (let steps = 0; steps < 12 && (await current()).phase !== 'result'; steps += 1) {
    const state = await current()
    if (state.phase === 'story') await next()
    else await click(await evaluate(query('.open-response-page') + ' !== null') ? '건너뛰기' : '나중에 풀기')
    await waitFor(query('.performance') + '?.dataset.leaving === "false"')
  }
  assert.equal((await current()).reachedEndingId, 'S07-B')
  assert.equal((await current()).keyAwardedThisRun, false)
  assert.deepEqual((await profile()).stories['rabbit-and-turtle'].foundEndingIds.sort(), ['S07-A', 'S07-B'])
  await phase('curtain')
  await fast('공연 완료 화면으로')
  await phase('result')
  assert.equal((await profile()).keys, completedProfile.keys)
  await shot('19-second-completion')
  await click('같은 공연 다시 예매하기')
  await exists('.poster-exhibit')
  await click('극장 로비로')
  await exists('.opening--lobby')
  console.log('Chrome: 공연 티켓, 황색 대본, 발화자·인형, 음성·음소거, 손글씨·OCR 상태·수첩, 첫 응답·미응답·두 결말·복원, 세 가로 비율 및 세로 화면 통과')
}

