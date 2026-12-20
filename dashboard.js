'use strict'

let dimmed=null,hidePreviews=false,syncInbox=()=>{},noticeSerial=0
try{hidePreviews=localStorage.getItem('hidePreviews')==='1'}catch{}
function privacy(hidden){
  hidePreviews=hidden
  try{localStorage.setItem('hidePreviews',hidden?'1':'0')}catch{}
  syncInbox()
  homeChannels()
}

// A manual volume change, a new output device or a disconnect cancels
// restoration. Never raise a different device or change its mute state.
function checkDim(){
  if(!dimmed)return
  const out=channels.find(c=>c.id==='out')
  if(!out||out.detail!==dimmed.device)dimmed=null
  else if(out.volume===dimmed.low)dimmed.pending=false
  else if(!dimmed.pending||out.volume!==dimmed.before||performance.now()>dimmed.until)dimmed=null
}
function dimOutput(){
  checkDim()
  const out=channels.find(c=>c.id==='out')
  if(!out)return
  if(dimmed){
    if(dimmed.pending)return
    send('out','volume',dimmed.before)
    dimmed=null
  }else if(out.volume>1&&!out.mute){
    dimmed={device:out.detail,before:out.volume,low:Math.max(1,Math.round(out.volume/4)),pending:true,until:performance.now()+1200}
    send('out','volume',dimmed.low)
  }
  homeChannels()
}

function quickAudio(cell){
  function control(id,action){
    const button=el('button','audioKey')
    button.dataset.key=id
    button.onclick=action
    const face=el('span','audioFace'),label=el('span','audioLabel')
    button.append(face,label)
    cell.append(button)
    let previous=''
    return (symbol,name,title,on,disabled,channel)=>{
      const state=[symbol,name,title,on,disabled].join('|')
      if(previous!==state){
        previous=state
        face.innerHTML=iconUse(symbol)
        label.textContent=name
        button.title=title
        button.setAttribute('aria-label',title)
        button.setAttribute('aria-pressed',String(!!on))
        button.disabled=!!disabled
      }
      if(channel){
        ambience.light(button,channel)
        if(button._volume!==channel.volume){
          button._volume=channel.volume
          face.style.setProperty('--volume',channel.volume+'%')
        }
      }
    }
  }
  const input=control('mic',()=>toggleMute('mic'))
  const output=control('out',()=>toggleMute('out'))
  const duck=control('dim',dimOutput)
  const eye=homeConfig.some(w=>w.id==='inbox'&&w.size!=='off')?control('privacy',()=>privacy(!hidePreviews)):null
  function device(render,c,icon,title){
    const action=c?t(c.mute?'Включить':'Отключить'):t('Устройство недоступно')
    const detail=c?' · '+c.detail+' · '+c.volume+'%':''
    render(icon+(c?.mute?'-off':''),t(title),action+' · '+t(title)+detail,c?.mute,!c,c)
  }
  return ()=>{
    const out=channels.find(c=>c.id==='out')
    device(input,channels.find(c=>c.id==='mic'),'mic','Микрофон')
    device(output,out,'headphones','Наушники')
    const label=dimmed?t('Вернуть')+' '+dimmed.before+'%':t('Приглушить')
    duck(dimmed?'restore':'duck',label,dimmed?label:t('Снизить громкость в 4 раза'),!!dimmed,
      !out||dimmed?.pending||(!dimmed&&(out.mute||out.volume<2)))
    const text=t(hidePreviews?'Показать текст':'Скрыть текст')
    eye?.(hidePreviews?'eye-off':'eye',text,text,hidePreviews,false)
  }
}

const noticeSources={pc:['computer','ПК'],tablet:['tablet','Планшет']}
function noticeStatus(state){
  return t(({ready:'Подключено',apps:'Только приложения',denied:'Нет разрешения',
    locked:'Экран заблокирован',busy:'Подключение…',apk:'Нужен APK 2.2',
    unavailable:'Устройство недоступно',offline:'Нет связи с ПК',update:'Обновите MateMixer на ПК'})[state]||'Выключено')
}
function normalizeNotices(source,data){
  const state=data?.state||'unavailable',items=[]
  if(['apps','ready'].includes(state)&&Array.isArray(data.items)){
    for(const n of data.items.slice(0,20)){
      if(!n||!Number.isFinite(n.time)||n.time<=0||n.time>8640000000000000)continue
      const app=String(n.app||'').trim().slice(0,74)||(source==='pc'?'Windows':'Android')
      const visible=state==='ready'&&!hidePreviews
      const title=visible?String(n.title||'').trim().slice(0,142):''
      const body=visible?String(n.body||'').trim().slice(0,422):''
      const text=[...new Set([title,body].filter(s=>s&&s!==app))].join(' · ')
      items.push({source,app,text,time:n.time,id:source+'-'+n.id+'-'+n.time})
    }
  }
  return {state,items}
}

function openInbox(cell){
  const android=typeof window.MateAndroid?.requestNotices==='function'
  const head=el('div','inboxHead')
  const expand=el('button','inboxTitle')
  expand.innerHTML=iconUse('bell')
  const count=el('span','noticeCount')
  expand.append(el('strong','',t('Уведомления')),count)
  expand.setAttribute('aria-label',t('Уведомления'))
  const tabs=el('div','sourceTabs')
  const options=el('button','inboxSettings')
  options.innerHTML=iconUse('sliders')
  options.setAttribute('aria-label',t('Источники уведомлений'))
  options.title=t('Источники уведомлений')
  const list=el('div','noticeList')
  head.append(expand,tabs,options)
  cell.append(head,list)
  let filter='all',capacity=3,dialog=null,selected='',setup=false
  let timer=0,waiting=0,serial=0,active=true,previous='',detailStamp=''
  let pc={state:'busy',items:[]},tablet={state:android?'busy':'apk',items:[]}
  const when=new Intl.DateTimeFormat(prefs.lang,{hour:'2-digit',minute:'2-digit',hour12:false})
  const date=new Intl.DateTimeFormat(prefs.lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false})
  const entered=Date.now()
  let latest=entered
  const filters={}
  for(const [id,label] of [['all','Все'],['pc','ПК'],['tablet','Планшет']]){
    const b=filters[id]=el('button','')
    b.setAttribute('aria-label',t(label))
    if(id!=='all')b.innerHTML=iconUse(noticeSources[id][0])
    b.append(el('span','',t(label)))
    b.onclick=()=>{filter=id;render()}
    tabs.append(b)
  }
  function all(){
    return (filter==='pc'?pc.items:filter==='tablet'?tablet.items:[...pc.items,...tablet.items])
      .slice().sort((a,b)=>b.time-a.time)
  }
  function badge(id){
    const icon=el('span','noticeIcon '+id)
    icon.innerHTML=iconUse(noticeSources[id][0])
    icon.setAttribute('aria-label',t(noticeSources[id][1]))
    return icon
  }
  function sources(parent){
    for(const [id,value] of [['pc',pc],['tablet',tablet]]){
      const row=el('div','noticeSource')
      const copy=el('div','')
      copy.append(el('strong','',t(noticeSources[id][1])+' · '+noticeStatus(value.state)))
      const hint=id==='pc'?'На ПК откройте MateMixer → Уведомления.':
        android?'Разрешите MateMixer читать уведомления в настройках планшета. Текст остаётся на планшете.':'Установите APK MateMixer для уведомлений планшета.'
      copy.append(el('p','tip',t(hint)))
      row.append(badge(id),copy)
      if(id==='tablet'&&android){
        const access=el('button','tabletAccess',t('Доступ'))
        access.onclick=()=>window.MateAndroid.noticeSettings()
        row.append(access)
      }
      parent.append(row)
    }
    const hide=el('button','privacyChoice',t(hidePreviews?'Показать текст':'Скрыть текст'))
    hide.onclick=()=>privacy(!hidePreviews)
    parent.append(hide)
  }
  function close(){
    dialog?.remove()
    dialog=null
    detailStamp=selected=''
    setup=false
  }
  function open(id){
    close()
    setup=!id
    selected=id||''
    dialog=modal('<div class="sheetHead"><h2></h2><button class="close" aria-label="Закрыть">×</button></div><div class="noticeDetail"></div>')
    dialog.classList.add('noticeSheet')
    dialog.querySelector('h2').textContent=t(setup?'Источники уведомлений':'Уведомления')
    const current=dialog
    current.addEventListener('close',()=>{if(dialog===current)close()})
    detail(all())
  }
  function detail(items){
    if(!dialog)return
    const index=items.findIndex(n=>n.id===selected)
    if(!setup&&index<0){close();return}
    const n=items[index]
    const stamp=JSON.stringify(setup?[pc.state,tablet.state,hidePreviews]:[index,items.length,n])
    if(stamp===detailStamp)return
    detailStamp=stamp
    const pane=dialog.querySelector('.noticeDetail')
    pane.replaceChildren()
    if(setup){sources(pane);return}
    const title=el('div','noticeBy')
    title.append(badge(n.source),el('strong','',n.app),el('time','',date.format(n.time)))
    const copy=el('p','noticeText',n.text||t('Нет предпросмотра'))
    const bar=el('div','noticePages')
    for(const delta of [-1,1]){
      const b=el('button','',delta===-1?'‹':'›')
      b.setAttribute('aria-label',t(delta===-1?'Предыдущая страница':'Следующая страница'))
      b.disabled=!items[index+delta]
      b.onclick=()=>{
        const next=all()
        const i=next.findIndex(row=>row.id===selected)
        if(i>=0&&next[i+delta]){selected=next[i+delta].id;detail(next)}
      }
      bar.append(b)
      if(delta===-1)bar.append(el('span','',(index+1)+' / '+items.length))
    }
    pane.append(title,copy,bar)
  }
  expand.onclick=()=>open(all()[0]?.id)
  options.onclick=()=>open()

  function render(){
    const items=all()
    detail(items)
    const shown=items.slice(0,capacity)
    const stamp=JSON.stringify([shown,items.length,filter,pc.state,tablet.state,hidePreviews])
    if(previous===stamp)return
    previous=stamp
    for(const [id,b] of Object.entries(filters)){
      b.setAttribute('aria-pressed',String(id===filter))
      const state=id==='pc'?pc:tablet
      if(id!=='all')b.title=t(noticeSources[id][1])+' · '+noticeStatus(state.state)
    }
    count.textContent=items.length||''
    list.replaceChildren()
    if(!shown.length){
      const empty=el('button','noticeEmpty')
      const sources=filter==='all'?[pc,tablet]:[filter==='pc'?pc:tablet]
      const ready=sources.some(s=>['ready','apps'].includes(s.state))
      const label=ready?'Пока нет уведомлений':sources.some(s=>s.state==='busy')?'Подключение…':'Настроить уведомления'
      empty.innerHTML=iconUse('bell')
      const summary=el('strong','',t(label))
      const info=el('small','',filter==='all'?
        t('ПК')+' · '+noticeStatus(pc.state)+'   /   '+t('Планшет')+' · '+noticeStatus(tablet.state):
        t(noticeSources[filter][1])+' · '+noticeStatus(sources[0].state))
      empty.append(summary,info)
      empty.onclick=()=>open()
      list.append(empty)
    }
    for(const n of shown){
      const row=el('button','noticeRow')
      if(n.time>latest)row.classList.add('arriving')
      row.dataset.source=n.source
      const copy=el('span','noticeCopy')
      const title=el('strong','',n.app)
      const message=el('span','',n.text||t('Нет предпросмотра'))
      title.dir=message.dir='auto'
      copy.append(title,message)
      const time=el('time','',when.format(n.time))
      row.append(badge(n.source),copy,time)
      row.onclick=()=>open(n.id)
      list.append(row)
    }
    if(shown.length)latest=Math.max(latest,shown[0].time)
  }
  function resize(){
    capacity=clamp(1,Math.floor(list.clientHeight/(cell.clientHeight<185?44:61)),5)
    render()
  }
  const visible=()=>active&&cell.isConnected&&!document.hidden&&!paused&&!window.nativeActive
  window.tabletSnapshot=(id,payload)=>{
    if(!visible()||id!==serial||!waiting)return
    clearTimeout(waiting);waiting=0
    try{tablet=normalizeNotices('tablet',JSON.parse(payload))}
    catch{tablet={state:'unavailable',items:[]}}
    render()
  }
  function refresh(){
    if(!visible())return
    const id=serial=++noticeSerial
    if(android){
      waiting=setTimeout(()=>window.tabletSnapshot?.(id,'{"state":"busy"}'),1800)
      try{window.MateAndroid.requestNotices(id,!hidePreviews)}
      catch{window.tabletSnapshot(id,'{"state":"unavailable"}')}
    }
    const finish=data=>{
      if(!visible()||serial!==id)return
      pc=normalizeNotices('pc',data)
      render()
      timer=setTimeout(refresh,2200)
    }
    api('notifications?preview='+!hidePreviews).then(finish,e=>finish({state:e.status===404?'update':'offline'}))
  }
  function sync(){
    clearTimeout(timer);clearTimeout(waiting);waiting=serial=0
    pc={state:'busy',items:[]}
    tablet={state:android?'busy':'apk',items:[]}
    if(!visible())close()
    render()
    refresh()
  }
  syncInbox=sync
  const observer=window.ResizeObserver?new ResizeObserver(resize):null
  observer?.observe(list)
  document.addEventListener('visibilitychange',sync)
  homeCleanup.push(()=>{
    active=false
    observer?.disconnect()
    document.removeEventListener('visibilitychange',sync)
    clearTimeout(timer);clearTimeout(waiting)
    close()
    delete window.tabletSnapshot
    syncInbox=()=>{}
  })
  resize()
  refresh()
}
