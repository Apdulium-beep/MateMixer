const apps = {
  music:[t('Яндекс Музыка'),'#ffcc42','M12 2v20M2 12h20M5 5l14 14M5 19 19 5M8 3l8 18M3 16l18-8'],
  chrome:['Chrome','#80bcff','M12 2a10 10 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0M12 8h9M8.5 14 4 6M15.5 14l-4.5 8'],
  chat:['ChatGPT','#67e3c3','M9 10V5a5 5 0 0 1 9 2l-9 5M15 14v5a5 5 0 0 1-9-2l9-5M9 5a5 5 0 0 0-5 8l5 3 6-4V8l5 3a5 5 0 0 1-5 8M4 13a5 5 0 0 0 2 4m12-10a5 5 0 0 1 2 4'],
  telegram:['Telegram','#57c8ff','M2 11 22 3l-4 18-7-6-4 3 1-5 9-6-11 5z'],
  discord:['Discord','#9d9aff','M8 5 5 6Q2 10 2 17l5 2 2-3m6 0 2 3 5-2q0-7-3-11l-3-1M6 8q6-3 12 0M7 16q5 2 10 0M8 12v1m8-1v1'],
  steam:['Steam','#74bafa','M2 12l7 3 4-6a4.5 4.5 0 1 1 4 4l-5 4a3 3 0 0 1-6 1M2 15l7 3M17 6a2 2 0 1 0 .1 0'],
  spotify:['Spotify','#58e695','M12 2a10 10 0 1 0 .01 0M5 9q7-2 14 1M6 12q6-2 12 1M7 15q5-1 9 1'],
  island:['Island','#63dfe7','M2 20q10-6 20 0M11 17q2-6 0-10M3 10q3-6 8-3 5-6 10-1M11 7q6-1 7 6M11 7q-4 0-5 6'],
  code:['VS Code','#62bcff','M16 3 3 15v3l13-9v7L3 6v3l13 12 5-2V5z'],
  obsidian:['Obsidian','#c794ff','M13 2 5 9 3 17l6 4 9-2 3-8-4-3zM13 2l-3 10 8 7M10 12l-1 9'],
  clash:['Clash Verge','#ff94bd','M4 10V4l5 3h6l5-3v6a9 8 0 1 1-16 0M8 12v2m8-2v2m-5 2h2'],
  files:[t('Проводник'),'#ffca68','M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 10h20'],
  sound:[t('Звук'),'#59e2ce','M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4'],
  settings:[t('Параметры'),'#9fbcde','M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4h4v4H9zM14 10h4v4h-4zM6 16h4v4H6z'],
  calc:[t('Калькулятор'),'#ffc280','M5 2h14v20H5zM8 6h8v3H8zM9 13h.2M15 13h.2M9 17h.2M15 17h.2'],
  notes:[t('Блокнот'),'#97cdfa','M5 3h14v18H5zM9 7h6m-6 5h6m-6 5h4']
}
function tile(parent,label,color,path,fn){
  const b=document.createElement('button')
  b.style.setProperty('--tone',color)
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg><span></span>'
  b.lastChild.textContent=label
  b.onclick=fn
  parent.append(b)
  return b
}

const functions = {
  toggle:[t('Пуск / пауза'),'#62efd0','M4 4v16l10-8zM17 5v14m4-14v14'],
  next:[t('Следующий трек'),'#a7bbff','M19 5v14M5 5l11 7-11 7z'],
  prev:[t('Предыдущий трек'),'#a7bbff','M5 5v14M19 5 8 12l11 7z'],
  stop:[t('Стоп'),'#ff929b','M5 5h14v14H5z'],
  volumeUp:[t('Громче на 5%'),'#73e4e6','M4 12h16M12 4v16'],
  volumeDown:[t('Тише на 5%'),'#73e4e6','M4 12h16'],
  mute:[t('Вкл. / выкл. звук'),'#fcbb7a','M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6'],
  micMute:[t('Вкл. / выкл. микрофон'),'#ff9991','M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6']
}
const advanced={
  macro:[t('Макрос'),'#6aecd2','M3 5h11l-3-3M14 5l-3 3M5 12h14M21 19H10l3-3M10 19l3 3'],
  obsRecord:[t('Запись OBS'),'#ff839c','M12 2a10 10 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0'],
  obsPause:[t('Пауза записи'),'#ffb998','M8 5v14M16 5v14'],
  obsStream:[t('Эфир OBS'),'#bd9cff','M8 7a6 6 0 0 0 0 10M16 7a6 6 0 0 1 0 10M5 4a10 10 0 0 0 0 16M19 4a10 10 0 0 1 0 16M12 10a2 2 0 1 0 .1 0'],
  obsScene:[t('Сцена OBS'),'#7ce4ff','M2 5h20v14H2zM9 5v14M9 12h13'],
  gameProfile:[t('Профили')+' · '+t('Игры'),'#ffac80','M3 17l2-9q1-3 4-2h6q3-1 4 2l2 9q0 3-3 1l-3-3H9l-3 3q-3 2-3-1M7 10h4M9 8v4M15 10h1'],
  workProfile:[t('Профили')+' · '+t('Работа'),'#88c1ff','M3 7h18v13H3zM8 7V4h8v3M3 12h18M12 11v3'],
  nightProfile:[t('Профили')+' · '+t('Ночь'),'#c8a9ff','M19 16A9 9 0 0 1 9 4a9 9 0 1 0 10 12z'],
  standby:[t('Режим ожидания'),'#9de2ed','M12 2a10 10 0 1 0 .1 0M12 6v6l4 2']
}
const icons={...apps,...functions,...advanced}
const defaults=()=>Object.entries(apps).map(([id,[label,color]])=>({action:id,icon:id,label,color,symbol:''}))
let pageIndex=0
function toggleMute(id){
  const c=channels.find(c=>c.id===id)
  if(c)send(id,'mute',+!c.mute)
  else note(t('Устройство недоступно'))
}
function execute(action){
  if(action==='mute'||action==='micMute')return toggleMute(action==='mute'?'out':'mic')
  if(action==='volumeUp'||action==='volumeDown'){
    const c=channels.find(c=>c.id==='out')
    if(c)send('out','volume',clamp(0,c.volume+(action==='volumeUp'?5:-5),100))
    return
  }
  const keyCode=({toggle:179,next:176,prev:177,stop:178})[action]
  if(keyCode)return send('','media',keyCode)
  send(action,'launch')
}
function modal(markup){
  const dialog=document.createElement('dialog')
  dialog.className='sheet'
  dialog.innerHTML=markup;localize(dialog)
  document.body.append(dialog)
  if(dialog.showModal)dialog.showModal()
  else dialog.setAttribute('open','')
  dialog.addEventListener('close',()=>dialog.remove())
  dialog.querySelector('.close').onclick=()=>dialog.close?dialog.close():dialog.remove()
  return dialog
}
function drawButton(parent,entry,handler){
  const b=tile(parent,entry.label,entry.color,(icons[entry.icon]||apps.commands||apps.files)[2],handler)
  const launcher=Object.prototype.hasOwnProperty.call(apps,entry.action)||entry.action.startsWith('pc_')
  if(launcher)traceLauncher(b)
  if(entry.symbol){
    const symbol=document.createElement('b')
    symbol.textContent=entry.symbol
    b.firstElementChild.replaceWith(symbol)
  }else if(entry.action===entry.icon||entry.action.startsWith('pc_')&&entry.icon==='files'){
    if(launcher)appImage(b,entry.action,true)
  }
  return b
}
async function openDeck(root){
  root.className='commandView'
  root.innerHTML=`
    <div class="deckBar">
      <button id="addKey">＋ Добавить</button>
      <button id="editKeys">Изменить</button>
      <button id="addMacro">Макрос</button>
      <button id="obsStudio"><i></i>OBS</button>
      <button id="resetKeys" hidden>Сбросить</button>
      <span id="pageLabel"></span>
      <button id="prevPage" aria-label="Предыдущая страница">‹</button>
      <button id="nextPage" aria-label="Следующая страница">›</button>
    </div><div class="deck"></div>`
  localize(root)
  const area=root.querySelector('.deck'), edit=$('#editKeys'), add=$('#addKey'), reset=$('#resetKeys')
  const prev=$('#prevPage'),next=$('#nextPage'), label=$('#pageLabel')
  let state, entries, editing=false
  const actions=new Map(Object.entries(icons).map(([id,v])=>[id,v[0]]))
  function refresh(data){
    state=data
    entries=state.buttons??defaults()
    for(const program of state.programs)actions.set(program.id,program.label)
    renderDeck()
  }
  function renderDeck(){
    const pages=Math.max(1,Math.ceil(entries.length/16))
    pageIndex=clamp(0,pageIndex,pages-1)
    prev.disabled=!pageIndex;next.disabled=pageIndex===pages-1
    prev.hidden=next.hidden=pages===1
    add.disabled=root.querySelector('#addMacro').disabled=entries.length>=128
    label.textContent=(editing?(t('Выберите кнопку')+' · '):'')+(pages===1?entries.length+' / 16':(pageIndex+1)+' / '+pages)
    edit.textContent=editing?t('Готово'):t('Изменить')
    reset.hidden=!editing
    area.classList.toggle('editing',editing)
    area.replaceChildren()
    const offset=pageIndex*16
    entries.slice(offset,offset+16).forEach((entry,i)=>{
      const b=drawButton(area,entry,()=>editing?editor(i+offset):runDeckEntry(entry))
      b.title=entry.label
    })
    if(!entries.length)area.textContent=t('＋ Добавить')
  }
  async function save(buttons,position,dialog){
    try{
      const data=await api('deck',{buttons,revision:state.revision},'PUT')
      if(position!==null)pageIndex=Math.floor(position/16)
      dialog?.remove()
      refresh(data)
    }catch(error){
      if(error.status===409){
        dialog?.remove()
        refresh(await api('deck'))
        note(t('Раскладка изменилась на другом устройстве. Повторите правку.'))
      }else if(dialog)dialog.querySelector('.tip').textContent=t('Ошибка сохранения. Проверьте подключение.')
      else note(t('Не удалось сохранить'))
    }
  }
  async function editor(index,macro=false){
    const fresh=index===entries.length
    try{
      const current=await api('deck')
      if(!root.isConnected)return
      if(current.revision!==state.revision){refresh(current);note(t('Раскладка обновилась. Выберите кнопку ещё раз.'));return}
      for(const p of current.programs)actions.set(p.id,p.label)
    }catch{note(t('Нет связи с ПК'));return}
    const first=macro?'macro':'music'
    const item=fresh?{label:'',icon:first,action:first,color:icons[first][1],symbol:''}:entries[index]
    const d=modal(`
      <div class="sheetHead"><h2>${fresh?t('Новая кнопка'):t('Изменить кнопку')}</h2><button class="close" aria-label="Закрыть">×</button></div>
      <form class="editor">
        <div class="preview deck"></div>
        <div class="fields">
          <label>Действие<select name="action"></select></label>
          <label>Название<input name="label" maxlength="48" required autocomplete="off"></label>
          <div class="pair"><label>Значок<select name="icon"></select></label>
          <label>Свой символ<input name="symbol" maxlength="12" placeholder="🎮"></label></div>
          <div class="pair"><label>Цвет<input name="color" type="color"></label>
          <label>Позиция<select name="position"></select></label></div>
        </div>
        <small class="tip">Для другой программы нажмите «Добавить программу» в окне MateMixer на ПК, затем откройте редактор заново.</small>
        <div class="sheetFoot"><button type="button" class="delete">Удалить</button><button type="submit" class="save">Сохранить</button></div>
      </form>`)
    const form=d.querySelector('form'), f=form.elements, preview=d.querySelector('.preview')
    const action=f.namedItem('action'),caption=f.namedItem('label'),color=f.namedItem('color')
    const icon=f.namedItem('icon'),symbol=f.namedItem('symbol'),position=f.namedItem('position')
    for(const [id,title] of actions)action.add(new Option(title,id))
    for(const [id,info] of Object.entries(icons))icon.add(new Option(info[0],id))
    for(let i=0;i<entries.length+(fresh?1:0);i++)position.add(new Option((i+1)+' · '+(entries[i]?.label||t('В конец')),i))
    action.value=item.action;caption.value=item.label||actions.get(item.action)
    color.value=item.color;icon.value=item.icon;symbol.value=item.symbol;position.value=index
    const extra=editorActions(form,action,actions,item)
    const read=()=>({action:action.value,icon:icon.value,label:caption.value.trim(),symbol:symbol.value.trim(),color:color.value,...extra.read()})
    function previewKey(){
      preview.replaceChildren()
      const b=drawButton(preview,read(),()=>{})
      b.type='button'; b.tabIndex=-1
    }
    let previousTitle=actions.get(action.value)
    action.onchange=()=>{
      if(!caption.value.trim()||caption.value===previousTitle)caption.value=actions.get(action.value).slice(0,48)
      previousTitle=actions.get(action.value)
      icon.value=icons[action.value]?action.value:'files'
      color.value=icons[icon.value][1]
      extra.show()
      previewKey()
    }
    form.oninput=previewKey
    previewKey()
    const remove=d.querySelector('.delete')
    remove.hidden=fresh
    remove.onclick=()=>{
      if(confirm(t('Удалить')+' · '+item.label+'?'))save(entries.filter((_,i)=>i!==index),null,d)
    }
    form.onsubmit=async e=>{
      e.preventDefault()
      const entry=read()
      if(!entry.label){caption.focus();return}
      if(!extra.valid())return
      const updated=entries.slice()
      if(!fresh)updated.splice(index,1)
      updated.splice(Number(position.value),0,entry)
      const submit=d.querySelector('.save')
      submit.disabled=true
      await save(updated,Number(position.value),d)
      submit.disabled=false
    }
  }
  prev.onclick=()=>{pageIndex--;renderDeck()}
  next.onclick=()=>{pageIndex++;renderDeck()}
  add.disabled=edit.disabled=prev.disabled=next.disabled=true
  root.querySelector('#addMacro').disabled=true
  root.querySelector('#addMacro').onclick=()=>editor(entries.length,true)
  root.querySelector('#obsStudio').onclick=openObs
  add.onclick=()=>editor(entries.length)
  edit.onclick=()=>{editing=!editing;renderDeck()}
  reset.onclick=()=>{if(confirm(t('Вернуть 16 стандартных кнопок? Ваши изменения будут удалены.')))save(null,0)}
  try{
    const data=await api('deck')
    if(!root.isConnected)return
    edit.disabled=false
    refresh(data)
  }catch{label.textContent=t('Нет связи с ПК');edit.textContent=t('Повторить');edit.disabled=false;edit.onclick=()=>openDeck(root)}
}
let tactile=true, soundFeedback=false, lastPulse=-100, audioCtx
try {
  tactile=localStorage.getItem('tactile')!=='off'
  soundFeedback=localStorage.getItem('soundFeedback')==='on'
}catch{}
function clickSound(){
  try{
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)()
    if(audioCtx.state==='suspended')audioCtx.resume()
    const osc=audioCtx.createOscillator(), gain=audioCtx.createGain(), now=audioCtx.currentTime
    osc.frequency.setValueAtTime(930,now)
    osc.frequency.exponentialRampToValueAtTime(480,now+.03)
    gain.gain.setValueAtTime(.055,now)
    gain.gain.exponentialRampToValueAtTime(.0001,now+.033)
    osc.connect(gain);gain.connect(audioCtx.destination)
    osc.start(now);osc.stop(now+.035)
  }catch{note(t('Звуковой отклик недоступен'))}
}
function vibrate(pattern){
  if(window.MateAndroid){
    if(!MateAndroid.motor())return t('Нет вибромотора')
    MateAndroid.pulse(Array.isArray(pattern)?-1:pattern)
    return ''
  }
  if(typeof navigator.vibrate!=='function')return t('В этом браузере нет поддержки вибрации.')
  try{
    if(navigator.vibrate(pattern))return ''
  }catch{}
  return t('Браузер отклонил запрос вибрации.')
}
function pulse(ms){
  if(soundFeedback)clickSound()
  if(tactile)vibrate(Math.max(32,ms))
}
function tick(old,v){
  if(Math.floor(old/5)===Math.floor(v/5)&&v!==0)return
  if(performance.now()-lastPulse<75)return
  lastPulse=performance.now()
  pulse(v===0||v===100?65:35)
}
function initTouch(){
  const b=$('#vibration'), supported=window.MateAndroid?MateAndroid.motor():typeof navigator.vibrate==='function'
  const sync=()=>{
    b.setAttribute('aria-pressed',String((tactile&&supported)||soundFeedback))
    try{
      localStorage.setItem('tactile',tactile?'on':'off')
      localStorage.setItem('soundFeedback',soundFeedback?'on':'off')
    }catch{}
  }
  sync()
  b.onclick=()=>{
    const d=modal(`
      <div class="sheetHead"><h2>Отклик при касании</h2><button class="close" aria-label="Закрыть">×</button></div>
      <div class="feedback">
        <label>Вибрация кнопок и ползунков<input type="checkbox" id="buzz"></label>
        <button id="testBuzz">Проверить вибрацию</button>
        <p id="result" role="status"></p>
        <label>Тихий щелчок на планшете<input type="checkbox" id="clickSound"></label>
      </div>`)
    const buzz=$('#buzz'),audio=$('#clickSound'),result=$('#result'),test=$('#testBuzz')
    buzz.checked=supported&&tactile
    audio.checked=soundFeedback
    test.disabled=buzz.disabled=!supported
    result.textContent=supported?t('Тест отправляет два длинных импульса.'):t(window.MateAndroid?'Нет вибромотора':'Этот браузер не поддерживает вибрацию. Можно включить звуковой отклик.')
    buzz.onchange=()=>{tactile=buzz.checked;sync();if(tactile)vibrate(100);else vibrate(0)}
    audio.onchange=()=>{soundFeedback=audio.checked;sync();if(soundFeedback)clickSound()}
    test.onclick=()=>{
      result.textContent=vibrate([300,180,300])||(prefs.lang!=='ru'?t('Импульсы отправлены'):'Команда отправлена. Если отклика нет, проверьте режим «Не беспокоить», настройки вибрации и наличие вибромотора. Браузер не видит, сработал ли мотор.')
    }
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('button')&&!b.contains(e.target)&&!e.target.closest('.feedback'))pulse(48)
  },true)
}


