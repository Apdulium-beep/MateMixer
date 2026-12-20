'use strict'
const $ = s => document.querySelector(s)
const board = $('#board'), key = location.hash.slice(1)
const clamp = (lo, x, hi) => Math.min(hi, Math.max(lo, x))
let socket, channels = [], tab = 0, drag = null, timer
let paused=false,reconnectTimer=0
let signature = '', pendingLayout = false, animation = 0
const strips = new Map()

function note(text) {
  $('#msg').textContent = text
  $('#msg').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => { $('#msg').hidden = true }, 3500)
}

function send(id, op, value = 0) {
  if (socket?.readyState === 1) socket.send(JSON.stringify({id, op, value}))
  else note(t('Нет подключения'))
}

function connect() {
  if(paused)return
  clearTimeout(reconnectTimer)
  const status = $('#statusText')
  if (!key) {
    status.textContent = t('Отсканируйте QR-код на ПК')
    return
  }
  const live=socket = new WebSocket('ws://' + location.host + '/live', key)
  socket.onopen = () => {
    status.classList.add('online')
    status.textContent = t('В сети')
  }
  socket.onmessage = event => {
    if(live!==socket||paused)return
    const data = JSON.parse(event.data)
    channels = data.channels
    checkDim()
    for(const c of channels){
      c.appName=c.name
      c.name=t(c.name)
      c.detail=t(c.detail)
    }
    if(tab===1)updateMaster()
    ambience.signal(channels)
    if (data.error) {activeMacro?.cancel();note(prefs.lang==='ru'?data.error:t('Устройство недоступно'))}
    if (window.nativeActive)nativeFrame()
    else if (!tab) render()
    if(tab===4)homeChannels()
    if(tab===6)standbyChannels()
  }
  socket.onclose = () => {
    if(live!==socket)return
    activeMacro?.cancel()
    status.classList.remove('online')
    status.textContent = t('Нет связи · проверьте QR')
    drag = null
    channels = []
    checkDim()
    ambience.signal(channels)
    nativeFrame()
    if(tab===4)homeChannels()
    if(tab===6)standbyChannels()
    if(tab===1)updateMaster()
    for (const strip of strips.values()) {
      sample(strip, null, performance.now())
      ambience.light(strip.a,{peak:0})
    }
    if(!paused)reconnectTimer=setTimeout(connect,2500)
  }
}

function nativeFrame(){
  if(window.nativeActive&&window.MateAndroid)MateAndroid.volumes(JSON.stringify(mixerChannels()))
}
function suspendPanel(){
  paused=true
  syncInbox()
  ambience.sync()
  clearTimeout(reconnectTimer)
  activeMacro?.cancel()
  socket?.close()
  stopSpectrum()
}
function resumePanel(){
  if(!paused)return
  paused=false
  syncInbox()
  ambience.sync()
  connect()
  syncSpectrum()
}

// The slider is linear in Windows volume units. The meter is logarithmic
// in signal amplitude. Keep the two independent, including during a drag.
const floor = -60
function sample(s, percent, now) {
  if (!Number.isFinite(percent)) {
    s.level = s.held = floor
    s.db.textContent = '—'
    s.signal.style.clipPath = 'inset(100% 0 0)'
    s.marker.style.display = 'none'
    s.available = false
    return
  }
  const db = percent > 0 ? clamp(floor, 20 * Math.log10(percent / 100), 0) : floor
  if (s.held === floor) s.last = now
  s.available = true
  s.target = db
  s.time = now
  s.level = Math.max(s.level, db)
  if (db >= s.held) {
    s.held = db
    s.holdUntil = now + 650
  }
  if (s.held === floor) {
    if (s.db.textContent !== '−∞') s.db.textContent = '−∞'
  } else if (!animation) animation = requestAnimationFrame(animate)
}

function animate(now) {
  animation = 0
  let active = false
  for (const s of strips.values()) {
    if (!s.available || s.held <= floor) continue
    const elapsed = Math.max(0, now - s.last)
    s.last = now
    const target = now - s.time > 160 ? floor : s.target
    s.level = Math.max(target, s.level - elapsed * .045)
    if (now > s.holdUntil) {
      s.held = Math.max(s.level, s.held - Math.min(elapsed, now - s.holdUntil) * .032)
    }
    const cut = (100 * s.level / floor).toFixed(2)
    s.signal.style.clipPath = style==='line'?'inset(0 '+cut+'% 0 0)': 'inset(' + cut + '% 0 0)'
    s.marker.style.display = s.held > floor ? 'block' : 'none'
    if(style==='line')s.marker.style.left=(100-100*s.held/floor)+'%'
    s.marker.style.top = 'min(calc(100% - 3px),' + (100 * s.held / floor).toFixed(2) + '%)'
    const value = s.held <= floor ? '−∞' : String(Math.round(s.held)).replace('-', '−')
    if (s.db.textContent !== value) s.db.textContent = value
    if (s.held > floor) active = true
  }
  if (active) animation = requestAnimationFrame(animate)
}

function paintVolume(s, value) {
  if (s.volume === value) return
  s.volume = value
  s.percent.textContent = value + '%'
  s.fill.style.height = value + '%'
  s.a.style.setProperty('--amount',value)
  s.track.setAttribute('aria-valuenow', value)
}

function createStrip(c) {
  const a = $('#strip').content.firstElementChild.cloneNode(true)
  localize(a); a.dataset.id = c.id
  a.querySelector('.name').textContent = c.name
  if(c.id!=='out'&&c.id!=='mic')appImage(a.querySelector('.name'),c.id)
  const model = c.detail.match(/^Микрофон \((.+)\)$/)
  a.querySelector('.detail').textContent = model ? model[1] : c.detail
  a.title = c.name + ' · ' + c.detail
  const track = a.querySelector('.track'), mute = a.querySelector('.mute')
  if(style==='line')track.setAttribute('aria-orientation','horizontal')
  const s = {
    a, track, mute, fill: a.querySelector('.level'), percent: a.querySelector('.volume'),
    signal: a.querySelector('.signal'), marker: a.querySelector('.hold'), db: a.querySelector('.db'),
    level: floor, held: floor, last: performance.now()
  }
  track.setAttribute('aria-label', (t('Громкость')+' · ') + c.name)
  function change(v) {
    if (s.volume === v) return
    tick(s.volume,v); paintVolume(s, v)
    send(c.id, 'volume', v)
  }
  function move(e) {
    if (drag?.track !== track || drag.pointer !== e.pointerId) return
    const r = drag.bounds
    if(style==='line')return change(clamp(0, Math.round(100*(e.clientX-r.left-drag.offset)/r.width),100))
    if(style==='dial')return change(clamp(0,Math.round(drag.initial+100*(drag.y-e.clientY)/Math.max(100,r.height)),100))
    change(clamp(0, Math.round(100 * (r.bottom - e.clientY + drag.offset) / r.height), 100))
  }
  track.onpointerdown = e => {
    if (drag || e.button !== 0 || socket?.readyState !== 1) return
    // Grabbing the top or bottom of a vertical handle must not change its
    // setting until the finger moves. A tap outside it still jumps to level.
    const handle = a.querySelector('.knob').getBoundingClientRect()
    const grab = e.clientY >= handle.top && e.clientY <= handle.bottom &&
      Math.abs(e.clientX - handle.left - handle.width / 2) <= Math.max(22, handle.width / 2)
    const offset = grab ? (style==='line'?e.clientX-handle.left-handle.width/2:e.clientY - handle.top - handle.height / 2) : 0
    drag = {track, pointer:e.pointerId, bounds:a.querySelector('.rail').getBoundingClientRect(), offset,initial:s.volume,y:e.clientY}
    track.setPointerCapture(e.pointerId)
    if (!grab) move(e); else pulse(12)
  }
  track.onpointermove = move
  track.onlostpointercapture = e => {
    if (drag?.pointer !== e.pointerId) return
    drag = null
    if (pendingLayout) render()
  }
  track.onkeydown = e => {
    const v = {ArrowUp:s.volume+1, ArrowRight:s.volume+1, ArrowDown:s.volume-1, ArrowLeft:s.volume-1, Home:0, End:100}[e.key]
    if (v !== undefined) { e.preventDefault(); change(clamp(0,v,100)) }
  }
  mute.onclick = () => send(c.id, 'mute', s.muted ? 0 : 1)
  return s
}

function paintMute(s, c) {
  if (s.muted === c.mute) return
  s.muted = c.mute
  s.a.classList.toggle('muted', c.mute)
  const icon = c.id === 'mic' ? (c.mute ? 'mic-off' : 'mic') : (c.mute ? 'silent' : 'speaker')
  s.mute.querySelector('use').setAttribute('href', '#' + icon)
  const label = c.mute ? t('Включить') : t('Отключить')
  s.mute.querySelector('span').textContent = label
  s.mute.setAttribute('aria-label', label + ' · ' + c.name)
  s.mute.title = label + ' · ' + c.name
}

// Choose the fewest rows that leave both a usable touch width and fader
// travel. If space is tight, maximize the smaller of those two dimensions.
function rowCount(n, width, height, gap) {
  let best = 1, score = 0
  for (let rows = 1; rows <= n; rows++) {
    const w = (width + gap) / Math.ceil(n / rows) - gap
    const h = (height + gap) / rows - gap
    const fit = style==='line'? Math.min(w/590,h/75) : style==='dial'? Math.min(w/200,h/215) : Math.min(w / 110, h / 228)
    if (fit >= 1 && style!=='dial') return rows
    if (fit > score) { best = rows; score = fit }
  }
  return best
}

function sizeBank(bank, w, h) {
  const px = clamp(2, w * .065, 16), py = clamp(2, h * .029, 18)
  const inner = w - 2 * px - 2
  const knobH = clamp(14, h * .142, 76)
  const bar = clamp(7, inner * .116, 22)
  const mg = clamp(3, inner * .079, 16)
  const tick = clamp(9, Math.min(h / 18, inner / 8.5), 13)
  const scale = Math.ceil(1.95 * tick)
  const showScale = inner >= 72 && h >= 121
  const knobW = Math.min(74, inner - bar - mg - (showScale ? mg + scale : 0) - 2)
  const vars = {
    px, py, mg, bar, tick, scale,
    'knob-h': knobH, 'ruler-w': knobW, 'knob-w': Math.min(knobW, knobH * .49),
    rail:clamp(4, Math.min(knobW / 6, knobH / 4), 11),
    seg:clamp(4, h / 63, 10), round:clamp(7, Math.min(h / 14, w / 10), 20),
    space:clamp(1, h / 70, 9), name:clamp(11, Math.min(w / 7.55, h / 12), 21),
    vol:clamp(13, Math.min(w / 4.1, h / 9), 38), unit:clamp(10, w / 9, 15),
    button:clamp(22, h * .133, 50), label:clamp(11, Math.min(w / 9.5, h / 13), 16)
  }
  for (const [k,v] of Object.entries(vars)) bank.style.setProperty('--' + k, v.toFixed(2) + 'px')
  bank.classList.toggle('no-detail', h < 360 || w < 140)
  bank.classList.toggle('no-readout', h < 205 || inner < 62)
  bank.classList.toggle('no-text', inner < 106)
  bank.classList.toggle('no-scale', !showScale)
  bank.classList.toggle('few-ticks', h < 350)
  bank.classList.toggle('sparse', h < 185)
  bank.classList.toggle('tiny', h < 112)
}

function layout() {
  const visible=mixerChannels()
  if (tab || !visible.length) return
  if (drag) { pendingLayout = true; return }
  const width = board.clientWidth, height = board.clientHeight
  const gap = parseFloat(getComputedStyle(board).columnGap)
  const n = visible.length, rows = rowCount(n, width, height, gap)
  const banks = document.createDocumentFragment()
  let offset = 0
  for (let i = 0; i < rows; i++) {
    const count = Math.ceil((n - offset) / (rows - i))
    const bank = document.createElement('div')
    bank.className = 'bank'
    sizeBank(bank, (width + gap) / count - gap, (height + gap) / rows - gap)
    const w=(width+gap)/count-gap,h=(height+gap)/rows-gap
    bank.style.setProperty('--size',Math.max(8,Math.min(w*.67,h*.48,245))+'px')
    bank.style.setProperty('--rowH',h+'px')
    bank.style.setProperty('--rowW',w+'px')
    bank.classList.toggle('compact',w<340||h<56)
    for (let j = 0; j < count; j++) bank.append(strips.get(visible[offset++].id).a)
    banks.append(bank)
  }
  board.replaceChildren(banks)
  // Keep moderately long process names legible without widening a column.
  const titles = Array.from(board.querySelectorAll('.name'))
  titles.forEach(t => t.style.removeProperty('font-size'))
  const sizes = titles.map(t => {
    const font = parseFloat(getComputedStyle(t).fontSize)
    return Math.max(Math.min(12, font), font * t.clientWidth / Math.max(t.scrollWidth, 1))
  })
  titles.forEach((t,i) => { t.style.fontSize = sizes[i] + 'px' })
  pendingLayout = false
}

function render() {
  const visible=mixerChannels()
  const next = JSON.stringify([channels.length,visible.map(c => [c.id, c.name, c.detail])])
  if (signature !== next || pendingLayout) {
    if (drag) pendingLayout = true
    else {
      signature = next
      pendingLayout = false
      $('#count').textContent = (t('Каналы')+' · ') + visible.length+(visible.length===channels.length?'':' / '+channels.length)
      const previous = new Map(strips)
      strips.clear()
      for (const c of visible) {
        const old = previous.get(c.id)
        strips.set(c.id, old?.a.title === c.name + ' · ' + c.detail ? old : createStrip(c))
      }
      if (visible.length) layout()
      else {
        const msg = document.createElement('div')
        msg.className = 'empty'
        msg.textContent = socket?.readyState === 1 ? t('Нет доступных устройств Windows Audio') : t('Ожидание подключения')
        board.replaceChildren(msg)
      }
    }
  }
  const now = performance.now()
  for (const c of visible) {
    const s = strips.get(c.id)
    if (!s) continue
    if (drag?.track !== s.track) paintVolume(s, c.volume)
    sample(s, c.peak, now)
    paintMute(s, c)
    ambience.light(s.a,c)
  }
}

function button(parent, label, action) {
  const b = document.createElement('button')
  b.textContent = label
  b.onclick = action
  parent.append(b)
}

function applyProfile(name,showMixer=true) {
  const p = JSON.parse(localStorage.getItem('mix'+name) || 'null')
  if (!p) return note(t('Сначала сохраните профиль'))
  for (const c of channels) {
    const v = p.find(x => x.id === c.id) || p.find(x => x.name === c.name)
    if (!v) continue
    send(c.id, 'volume', v.volume)
    if (c.id !== 'mic' || v.mute) send(c.id,'mute',+v.mute)
  }
  if(showMixer)select(0)
  else note(t(name))
}
function select(i) {
  ambience.page(i)
  stopSpectrum()
  document.body.classList.remove('idle')
  standbyChannels=()=>{}
  leaveHome()
  leavePlayer(); leavePlayer=()=>{}
  tab = i
  signature = ''
  board.replaceChildren()
  strips.clear()
  drag = null
  Array.from($('nav').children).forEach((b,j) => b.classList.toggle('on', i === j))
  board.setAttribute('aria-label', $('nav').children[i].textContent)
  $('#count').hidden = i !== 0
  $('#sensorInfo').hidden=i!==5
  $('#layoutEdit').hidden=i!==4
  $('#clock').hidden=i!==4&&i!==5
  if (!i) { render(); return }
  const grid = document.createElement('div')
  grid.className = 'grid'
  board.append(grid)
  if (i === 1) {openPlayer(grid);playerSpectrum(grid)}
  if (i === 3) openDeck(grid)
  if (i === 4) openHome(grid)
  if (i === 5) openMonitor(grid)
  if (i === 2) openProfiles(grid)
}

Array.from($('nav').children).forEach((b,i) => { b.onclick = () => select(i) })
$('#full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { note(t('Полный экран недоступен')) }
}
document.addEventListener('fullscreenchange', () => {
  const expanded = !!document.fullscreenElement
  const label = expanded ? t('Свернуть') : t('На весь экран')
  $('#full use').setAttribute('href', expanded ? '#collapse' : '#expand')
  $('#full span').textContent = label
  $('#full').setAttribute('aria-label', label)
})
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(layout).observe(board)
else window.addEventListener('resize', layout)
$('#count').onclick=editPins
initSettings();initTouch();initPersonal();ambience.init();select(prefs.start);connect()





