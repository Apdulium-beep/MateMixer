'use strict'
const profileNames={game:'Игры',work:'Работа',night:'Ночь'}
const obsErrors={403:'Проверьте пароль OBS на ПК',409:'Включите OBS в окне «Android и OBS» на ПК',422:'OBS отклонил команду'}
function obsError(error){return t(obsErrors[error.status]||'Нет подключения к OBS')}
async function obsControl(action,scene){
  if(['streamStart','streamStop','recordStart','recordStop'].includes(action)){
    const msg={recordStart:'Начать запись',recordStop:'Остановить запись',streamStart:'Начать эфир',streamStop:'Завершить эфир'}
    if(!confirm(t(msg[action])+'?'))return false
  }
  await api('obs',{action,scene},'POST')
  return true
}
function openObs(){
  const d=modal(`<div class="sheetHead"><h2>OBS Studio</h2><button class="close" aria-label="Закрыть">×</button></div>
    <div class="obsBadge" role="status"></div>
    <div class="obsButtons"><button id="obsRec"></button><button id="obsPause"></button><button id="obsStream"></button></div>
    <p class="tip">Сцена OBS</p><div class="obsScenes"></div>
    <button id="obsRefresh">Обновить</button>`)
  d.classList.add('obsSheet')
  const badge=d.querySelector('.obsBadge'),scenes=d.querySelector('.obsScenes')
  const buttons=d.querySelector('.obsButtons'),[rec,pause,stream]=buttons.children
  const retry=d.querySelector('#obsRefresh')
  const tip=d.querySelector('.tip')
  let timer=0, seq=0, busy=false
  const clear=()=>clearTimeout(timer)
  d.addEventListener('close',clear)
  const show=active=>{buttons.hidden=scenes.hidden=tip.hidden=!active;retry.hidden=active}
  show(false);badge.textContent=t('Подключение…')
  async function update(command,scene){
    if(busy||!d.isConnected)return
    busy=true;clear()
    const n=++seq
    try{
      if(command)await obsControl(command,scene)
      const state=await api('obs')
      if(n!==seq||!d.isConnected)return
      show(true)
      badge.textContent=[state.streaming?t('В эфире'):t('В сети'),state.recording?t(state.paused?'Пауза записи':'Идёт запись'):'',state.current].filter(Boolean).join('  ·  ')
      badge.classList.toggle('live',state.streaming||state.recording)
      const toggle=(button,label,active,action)=>{
        button.textContent=t(label)
        button.classList.toggle('active',active)
        button.onclick=()=>update(action)
      }
      toggle(rec,state.recording?'Остановить запись':'Начать запись',state.recording,state.recording?'recordStop':'recordStart')
      toggle(pause,state.paused?'Продолжить запись':'Пауза записи',state.paused,state.paused?'recordResume':'recordPause')
      pause.disabled=!state.recording
      toggle(stream,state.streaming?'Завершить эфир':'Начать эфир',state.streaming,state.streaming?'streamStop':'streamStart')
      const signature=JSON.stringify([state.current,state.scenes])
      if(scenes.dataset.signature!==signature){
        scenes.dataset.signature=signature
        scenes.replaceChildren()
        for(const name of state.scenes){
          const b=el('button',name===state.current?'current':'',name)
          b.onclick=()=>update('scene',name)
          scenes.append(b)
        }
      }
      timer=setTimeout(()=>update(),2500)
    }catch(error){
      if(!d.isConnected)return
      show(false);badge.textContent=obsError(error)
    }finally{busy=false}
  }
  retry.onclick=()=>update()
  update()
}

function editorActions(form,action,actions,item){
  const advancedBox=el('div','stepEditor')
  advancedBox.innerHTML=`<label class="standaloneScene">Сцена OBS<input maxlength="256" type="text"></label>
    <div class="macroEdit"><div class="stepHead"><strong>Последовательность</strong><span>Пауза до шага, мс</span></div>
    <div class="stepRows"></div><button type="button" class="addStep">＋ Шаг</button></div>
    <small class="stepError" role="status"></small>`
  localize(advancedBox)
  form.querySelector('.tip').before(advancedBox)
  const field=advancedBox.querySelector('.standaloneScene')
  const scene=field.querySelector('input')
  scene.value=item.scene||''
  const group=advancedBox.querySelector('.macroEdit')
  const rows=group.querySelector('.stepRows'),add=group.querySelector('.addStep')
  const warn=advancedBox.querySelector('.stepError')
  let steps=item.steps?.map(s=>({...s}))||[{action:'music',delay:0},{action:'toggle',delay:1000}]
  function draw(){
    rows.replaceChildren()
    const move=(i,j)=>{[steps[i],steps[j]]=[steps[j],steps[i]];draw()}
    steps.forEach((s,i)=>{
      const row=el('div','stepRow')
      row.append(el('span','stepIndex',i+1))
      const op=el('select','stepAction')
      op.setAttribute('aria-label',t('Действие')+' '+(i+1))
      for(const [key,name] of actions)if(key!=='macro')op.add(new Option(name,key))
      op.value=s.action
      op.onchange=()=>{s.action=op.value;delete s.scene;draw()}
      const wait=el('input','stepDelay')
      wait.type='number';wait.inputMode='numeric';wait.min=0;wait.max=5000;wait.step=1;wait.value=s.delay
      wait.setAttribute('aria-label',t('Пауза до шага, мс'))
      wait.oninput=()=>{s.delay=Number(wait.value)}
      row.append(op,wait)
      for(const [label,fn,disabled] of [['↑',()=>move(i,i-1),i===0],['↓',()=>move(i,i+1),i===steps.length-1],['×',()=>{steps.splice(i,1);draw()},steps.length<=2]]){
        const b=el('button','',label);b.type='button';b.disabled=disabled;b.onclick=fn
        row.append(b)
      }
      if(s.action==='obsScene'){
        const name=el('input','stepScene')
        name.maxLength=256;name.placeholder=t('Сцена OBS');name.value=s.scene||''
        name.oninput=()=>s.scene=name.value
        row.append(name)
      }
      rows.append(row)
    })
    add.disabled=steps.length>=12
  }
  add.onclick=()=>{steps.push({action:'volumeDown',delay:300});draw();rows.lastElementChild.scrollIntoView({block:'nearest'})}
  function show(){
    const macro=action.value==='macro'
    group.hidden=!macro
    field.hidden=action.value!=='obsScene'
    advancedBox.hidden=group.hidden&&field.hidden
    warn.textContent=''
    if(macro)draw()
    else rows.replaceChildren()
  }
  show()
  return {
    show,
    read(){
      if(action.value==='obsScene')return {scene:scene.value}
      if(action.value==='macro')return {steps}
      return {}
    },
    valid(){
      warn.textContent=''
      if(action.value==='macro'&&steps.reduce((n,s)=>n+s.delay,0)>20000)warn.textContent=t('Суммарная пауза до 20 секунд')
      if((action.value==='obsScene'&&!scene.value.trim())||(action.value==='macro'&&steps.some(s=>s.action==='obsScene'&&!s.scene?.trim())))
        warn.textContent=t('Укажите название сцены')
      return !warn.textContent
    }
  }
}

let activeMacro=null
async function runAction(entry,macro=false){
  const action=entry.action
  if(action==='standby'){startStandby();return true}
  if(action.endsWith('Profile')){
    const name=profileNames[action.slice(0,-7)]
    if(!name||!localStorage.getItem('mix'+name)){note(t('Сначала сохраните профиль'));return false}
    applyProfile(name,false);return true
  }
  if(action.startsWith('obs')){
    try{
      if(action==='obsScene')return await obsControl('scene',entry.scene)
      const state=await api('obs')
      if(action==='obsPause'&&!state.recording){note(t('Запись не запущена'));return false}
      const command={
        obsStream:state.streaming?'streamStop':'streamStart',
        obsRecord:state.recording?'recordStop':'recordStart',
        obsPause:state.paused?'recordResume':'recordPause'
      }[action]
      if(macro&&!activeMacro)return false
      return await obsControl(command)
    }catch(e){note(obsError(e));return false}
  }
  if(macro&&action==='micMute'&&channels.find(c=>c.id==='mic')?.mute&&!confirm(t('Включить микрофон')+'?'))return false
  execute(action)
  return true
}
async function runDeckEntry(entry){
  if(entry.action!=='macro')return runAction(entry)
  if(activeMacro||!entry.steps?.length)return
  const cancel=el('button','stopMacro')
  document.body.append(cancel)
  const token={cancel:()=>{activeMacro=null;cancel.remove();token.resume?.()}}
  activeMacro=token
  cancel.onclick=token.cancel
  try{
    for(const [index,step] of entry.steps.entries()){
      cancel.textContent='■   '+entry.label+'   ·   '+(index+1)+' / '+entry.steps.length
      if(step.delay||index){
        await new Promise(resolve=>{
          const timer=setTimeout(resolve,Math.max(index?100:0,step.delay||0))
          token.resume=()=>{clearTimeout(timer);resolve()}
        })
      }
      if(activeMacro!==token||socket?.readyState!==1||step.action==='macro')break
      if(!await runAction(step,true))break
    }
  }finally{if(activeMacro===token)token.cancel()}
}
function storedMix(name){
  try{
    const list=JSON.parse(localStorage.getItem('mix'+name)||'null')
    return Array.isArray(list)&&list.length?list:null
  }catch{return null}
}
function snapshotMix(profile){
  return storedMix(profileNames[profile])?.map(c=>({id:c.id,name:c.appName||c.name,volume:c.volume,mute:c.mute}))
}
function openProfiles(root){
  root.className='profileBoard'
  const group=el('div','profileCards')
  root.append(group)
  function render(){
    group.replaceChildren()
    for(const [id,name] of Object.entries(profileNames)){
      const item=el('section','profileItem')
      const data=storedMix(name)
      const [tag,color,shape]=advanced[id+'Profile']
      item.style.setProperty('--tone',color)
      item.innerHTML='<svg class="profileIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+shape+'"/></svg>'
      item.append(el('strong','',t(name)))
      const bars=el('div','profileBars')
      const list=data||channels
      bars.classList.toggle('emptyMix',!data)
      for(const c of list.slice(0,12)){
        const part=el('i','')
        part.title=c.name+' · '+c.volume+'%'
        part.style.setProperty('--pct',(c.mute?1:c.volume)+'%')
        bars.append(part)
      }
      item.append(bars,el('small','',data?t('Каналы')+' · '+data.length:t('Нет профиля')))
      const actions=el('div','profileActions')
      const apply=el('button','applyMix',t('Применить'))
      apply.onclick=()=>applyProfile(name)
      apply.disabled=!data
      const save=el('button','saveMix',t('Сохранить'))
      save.onclick=async()=>{
        if(!channels.length||socket?.readyState!==1)return note(t('Нет подключения'))
        if(!confirm(t('Сохранить')+' · '+t(name)+'?'))return
        try{localStorage.setItem('mix'+name,JSON.stringify(channels))}
        catch{return note(t('Не удалось сохранить'))}
        render()
        note(t('Сохранено'))
      }
      actions.append(apply,save)
      item.append(actions)
      group.append(item)
    }
  }
  render()
  const auto=el('button','autoSettings')
  auto.innerHTML=iconUse('profiles')
  auto.append(t('Автопрофили'))
  auto.onclick=editRules
  root.append(auto)
}

async function editRules(){
  const d=modal(`<div class="sheetHead"><h2>Автопрофили</h2><button class="close" aria-label="Закрыть">×</button></div>
    <p class="tip">Выберите приложение и сохранённый микс. Копия микса будет работать на ПК даже без планшета. Приоритет у активного окна.</p>
    <div class="newRule"><input id="ruleApp" list="appNames" maxlength="128" placeholder="Программа без пути"><datalist id="appNames"></datalist>
    <select id="ruleProfile"></select><button id="ruleAdd">＋ Добавить</button></div>
    <div class="ruleList"></div><p class="stepError" role="status"></p>
    <div class="sheetFoot"><button class="save">Сохранить</button></div>`)
  const list=d.querySelector('.ruleList'),app=d.querySelector('#ruleApp')
  const error=d.querySelector('.stepError'),add=d.querySelector('#ruleAdd')
  const pick=d.querySelector('#ruleProfile'),save=d.querySelector('.save')
  const options=d.querySelector('datalist')
  for(const name of new Set(channels.filter(c=>!['out','mic'].includes(c.id)&&c.appName!=='Система').map(c=>c.appName)))options.append(new Option(name,name))
  for(const [id,name] of Object.entries(profileNames)){
    const opt=new Option(t(name),id)
    opt.disabled=!storedMix(name)
    pick.add(opt)
  }
  pick.selectedIndex=Array.from(pick.options).findIndex(o=>!o.disabled)
  if(!pick.value)error.textContent=t('Сначала сохраните профиль')
  add.disabled=save.disabled=true
  let data
  try{data=await api('profiles')}
  catch{error.textContent=t('Нет связи с ПК');return}
  if(!d.isConnected)return
  const rules=data.rules,current=rules[data.active]
  function render(){
    list.replaceChildren()
    for(const [i,rule] of rules.entries()){
      const row=el('div','autoRule')
      const heading=el('span','',rule.app+'  →  '+t(profileNames[rule.profile]))
      if(rule===current)heading.prepend('● ')
      const enabled=el('input','')
      enabled.type='checkbox';enabled.checked=rule.enabled;enabled.setAttribute('aria-label',rule.app)
      enabled.onchange=()=>rule.enabled=enabled.checked
      const refresh=el('button','',t('Обновить'))
      refresh.disabled=!storedMix(profileNames[rule.profile])
      refresh.onclick=()=>{rule.mix=snapshotMix(rule.profile);refresh.textContent='✓'}
      const del=el('button','',t('Удалить'))
      del.onclick=()=>{rules.splice(i,1);render()}
      row.append(enabled,heading,refresh,del);list.append(row)
    }
    save.disabled=false
    add.disabled=!pick.value||rules.length>=24
  }
  add.onclick=()=>{
    const name=app.value.trim().replace(/\.exe$/i,'').trim()
    if(!name||/[\\/:*?"<>|\x00-\x1f]/.test(name)){error.textContent=t('Программа без пути');app.focus();return}
    error.textContent=''
    const next={app:name,profile:pick.value,enabled:true,mix:snapshotMix(pick.value)}
    if(!next.mix){error.textContent=t('Сначала сохраните профиль');return}
    const i=rules.findIndex(r=>r.app.toLowerCase()===name.toLowerCase())
    if(i===-1)rules.push(next);else rules[i]=next
    app.value='';render()
  }
  save.onclick=async()=>{
    if(app.value.trim()){add.click();if(app.value.trim())return}
    save.disabled=true
    try{await api('profiles',{revision:data.revision,rules},'PUT');d.remove();note(t('Сохранено'))}
    catch(e){error.textContent=e.status===409?t('Раскладка изменилась на другом устройстве. Повторите правку.'):t('Не удалось сохранить');save.disabled=false}
  }
  render()
}
