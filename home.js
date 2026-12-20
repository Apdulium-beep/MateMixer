'use strict'
// Home and monitor are deliberately demand-driven. Leaving either view stops
// its timers and prevents late responses from updating the next page.
const appImages=new Map()
async function appImage(container,id,replace=false){
  if(!prefs.icons || !key)return
  if(!appImages.has(id)){
    if(appImages.size>=192){
      const oldest=appImages.keys().next().value
      appImages.get(oldest).then(url=>{if(url)URL.revokeObjectURL(url)})
      appImages.delete(oldest)
    }
    const request=api('icon/'+encodeURIComponent(id))
      .then(blob=>blob.type==='image/png'?URL.createObjectURL(blob):null)
      .catch(()=>null)
    appImages.set(id,request)
  }
  const url=await appImages.get(id)
  if(!url||!container.isConnected)return
  const image=new Image()
  image.className='appIcon'
  image.alt=''
  image.onload=()=>{
    if(!container.isConnected)return
    if(replace)container.firstElementChild?.replaceWith(image)
    else container.prepend(image)
  }
  image.src=url
}

const widgetLabels={player:'Плеер',mix:'Микшер',mic:'Микрофон',pc:'Монитор',keys:'Команды',profiles:'Профили'}
const defaultWidgets=()=>Object.keys(widgetLabels).map(id=>({id,size:id==='profiles'?'off':id==='keys'?'wide':'normal'}))
let homeConfig=defaultWidgets(), favorites=[], keySlots=[], homeCleanup=[], homeChannels=()=>{}
let hiddenApps=[], appOrder=[]
try{
  const saved=JSON.parse(localStorage.getItem('widgets-v1')||'{}')
  if(Array.isArray(saved.widgets)&&saved.widgets.length===6&&
     new Set(saved.widgets.map(w=>w.id)).size===6&&
     saved.widgets.every(w=>Object.prototype.hasOwnProperty.call(widgetLabels,w.id)&&['off','small','normal','large','wide'].includes(w.size))&&
     saved.widgets.some(w=>w.size!=='off'))homeConfig=saved.widgets
  if(Array.isArray(saved.favorites))favorites=saved.favorites.slice(0,4)
  if(Array.isArray(saved.keySlots))keySlots=saved.keySlots.filter(Number.isInteger).slice(0,8)
  if(Array.isArray(saved.hiddenApps))hiddenApps=saved.hiddenApps
  if(Array.isArray(saved.appOrder))appOrder=saved.appOrder
}catch{}

function mixerChannels(){
  if(!favorites.length&&!appOrder.length&&!hiddenApps.length)return channels
  const priority=c=>{
    if(c.id==='out')return -2
    if(c.id==='mic')return -1
    const pin=favorites.indexOf(c.appName)
    if(pin>=0)return pin
    const index=appOrder.indexOf(c.appName)
    return index<0?Infinity:4+index
  }
  return channels.filter(c=>c.id==='out'||c.id==='mic'||!hiddenApps.includes(c.appName))
    .sort((a,b)=>priority(a)-priority(b))
}

function leaveHome(){
  homeCleanup.splice(0).forEach(stop=>stop())
  homeChannels=()=>{}
}
function startClock(){
  const time=$('#clock')
  const refresh=()=>{time.textContent=new Date().toLocaleTimeString(prefs.lang,{hour:'2-digit',minute:'2-digit',hour12:false})}
  refresh()
  const timer=setInterval(refresh,5000)
  homeCleanup.push(()=>clearInterval(timer))
}
function iconUse(id){
  return '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
}
function el(tag,css,text){
  const element=document.createElement(tag)
  element.className=css
  if(text!=null)element.textContent=text
  return element
}
function widgetRows(items){
  const rows=[]
  for(const entry of items.filter(x=>x.size!=='off')){
    const last=rows.at(-1)
    if(last?.length===1 && entry.size!=='wide' && last[0].size!=='wide')last.push(entry)
    else rows.push([entry])
  }
  return rows
}
function makeRows(host,items,build){
  const rows=widgetRows(items)
  const weight={small:.72,normal:1,large:1.42,wide:1}
  host.replaceChildren()
  host.classList.toggle('dense',rows.length>=5)
  host.style.gridTemplateRows=rows.map(row=>{
    const tall=row.some(w=>['player','mix'].includes(w.id))
    return 'minmax(0,'+(tall?(rows.length>=5?1.55:1.93):1)+'fr)'
  }).join(' ')
  for(const row of rows){
    const wrapper=el('div','widgetRow')
    wrapper.style.gridTemplateColumns=row.map(w=>'minmax(0,'+weight[w.size]+'fr)').join(' ')
    host.append(wrapper)
    for(const entry of row){
      const cell=el('section','widget '+entry.id+'Card')
      cell.dataset.type=entry.id
      wrapper.append(cell)
      build(cell,entry)
    }
  }
}

function openHome(root){
  root.className='homeBoard'
  startClock()
  $('#layoutEdit').onclick=editWidgets
  const readers=[]
  makeRows(root,homeConfig,(cell,{id})=>{
    if(id==='player'){
      const player=el('div','')
      cell.append(player)
      openPlayer(player)
      const cover=cell.querySelector('.coverBox')
      cover.onclick=()=>select(1)
      cover.title=t('Плеер')
    }
    if(id==='mix'||id==='mic')readers.push(quickMix(cell,id==='mic'))
    if(id==='pc'){
      const inner=el('button','miniStats')
      inner.setAttribute('aria-label',t('Монитор'))
      inner.onclick=()=>select(5)
      cell.append(inner)
      monitorView(inner,true)
    }
    if(id==='keys')quickKeys(cell)
    if(id==='profiles'){
      for(const name of ['Игры','Работа','Ночь']){
        button(cell,t(name),()=>applyProfile(name,false))
      }
    }
  })
  homeChannels=()=>readers.forEach(fn=>fn())
  homeChannels()
}

async function quickKeys(cell){
  const holder=el('div','deck quickKeys')
  cell.append(holder)
  try {
    const data=await api('deck')
    if(!cell.isConnected)return
    const entries=data.buttons??defaults()
    const active=keySlots.filter(i=>entries[i])
    const list=active.length?active.map(i=>entries[i]):entries.slice(0,6)
    if(!list.length){button(holder,t('＋ Добавить'),()=>select(3));return}
    const resize=()=>{
      const count=Math.max(1,Math.min(list.length,Math.floor(cell.clientWidth/84)))
      holder.style.gridTemplateColumns='repeat('+count+',minmax(0,1fr))'
      holder.replaceChildren()
      for(const entry of list.slice(0,count))drawButton(holder,entry,()=>runDeckEntry(entry))
    }
    resize()
    if(window.ResizeObserver){
      let lastWidth=cell.clientWidth
      const observer=new ResizeObserver(()=>{
        if(lastWidth===cell.clientWidth)return
        lastWidth=cell.clientWidth;resize()
      })
      observer.observe(cell)
      homeCleanup.push(()=>observer.disconnect())
    }
  }catch{holder.textContent=t('Нет связи с ПК')}
}
function quickMix(cell,mic){
  const list=el('div','quickMix')
  cell.append(list)
  let signature='',dragging=false, rows=[], limit=3
  function resized(){
    limit=clamp(1,Math.floor(list.clientHeight/clamp(48,innerHeight*.086,78)),5)
    if(!mic)homeChannels()
  }
  if(!mic){
    const head=el('div','mixHeader')
    const open=el('button','openMix')
    open.innerHTML=iconUse('mix')
    open.append(t('Микшер'))
    open.onclick=()=>select(0)
    head.append(open)
    const pin=el('button','pin',t('Закрепить'))
    pin.onclick=editPins
    head.append(pin)
    list.before(head)
    resized()
    if(window.ResizeObserver){
      const observer=new ResizeObserver(resized)
      observer.observe(cell)
      homeCleanup.push(()=>observer.disconnect())
    }
  }
  function create(c){
    const row=el('div','quickRow')
    list.append(row)
    const icon=el('button','quickMute')
    icon.onclick=()=>toggleMute(c.id)
    const track=el('div','quickTrack')
    const label=el('div','quickLabel',c.name)
    const value=el('strong','quickValue')
    const gauge=el('div','quickGauge')
    const meter=el('div','quickMeter')
    gauge.append(meter)
    const volume=el('input','quickVolume')
    volume.type='range'
    volume.min=0;volume.max=100;volume.step=1
    volume.setAttribute('aria-label',c.name)
    track.append(label,value,volume,gauge)
    row.append(icon,track)
    if(!mic && c.id!=='out')appImage(label,c.id)
    let held=false,last=-1,muted,level=0,stamp=performance.now()
    const draw=v=>{
      if(v===last)return
      value.textContent=v+'%'
      volume.style.setProperty('--value',v+'%')
      volume.value=v;last=v
    }
    volume.onpointerdown=()=>{held=dragging=true}
    volume.oninput=()=>{
      const next=+volume.value
      tick(last,next)
      draw(next);send(c.id,'volume',next)
    }
    volume.onchange=volume.onpointerup=volume.onpointercancel=volume.onlostpointercapture=()=>{held=dragging=false}
    return current=>{
      if(!current)return
      ambience.light(row,current)
      if(!held)draw(current.volume)
      if(muted!==current.mute){
        muted=current.mute
        row.classList.toggle('isMuted',muted)
        icon.innerHTML=iconUse(mic?(muted?'mic-off':'mic'):(muted?'silent':'speaker'))
        icon.setAttribute('aria-label',(muted?t('Включить'):t('Отключить'))+' · '+current.name)
        if(mic)label.textContent=muted?t('Микрофон выключен'):current.name
      }
      const now=performance.now()
      const db=current.peak>0?20*Math.log10(current.peak/100):-60
      level=clamp(0,Math.max(level-(now-stamp)*.085,(60+db)/.6),100)
      stamp=now
      meter.style.clipPath='inset(0 '+(100-level).toFixed(1)+'% 0 0)'
    }
  }
  return ()=>{
    const options=mixerChannels().filter(c=>mic?c.id==='mic':c.id!=='mic')
    const visible=options.slice(0,limit)
    const next=JSON.stringify(visible.map(c=>[c.id,c.name]))
    if(signature!==next&&(!dragging||!channels.length)){
      dragging=false
      signature=next
      list.replaceChildren()
      rows=visible.map(c=>({id:c.id,update:create(c)}))
      if(!visible.length)list.textContent=t('Устройство недоступно')
    }
    for(const row of rows)row.update(channels.find(c=>c.id===row.id))
  }
}

function saveWidgets(widgets,pins,slots,hidden=hiddenApps,order=appOrder){
  try{localStorage.setItem('widgets-v1',JSON.stringify({widgets,favorites:pins,keySlots:slots,hiddenApps:hidden,appOrder:order}))}
  catch{note(t('Не удалось сохранить'));return false}
  homeConfig=widgets;favorites=pins;keySlots=slots;hiddenApps=hidden;appOrder=order
  select(tab)
  return true
}

function editPins(){
  const d=modal('<div class="sheetHead"><h2>Каналы</h2><button class="close" aria-label="Закрыть">×</button></div>')
  const list=el('div','chooseList channelList')
  const selected=new Set(favorites)
  const hidden=new Set(hiddenApps)
  const available=channels.filter(c=>c.id!=='out'&&c.id!=='mic')
  const order=[...new Set([...favorites,...appOrder,...available.map(c=>c.appName),...hiddenApps])]
  d.append(el('p','tip',t('Закрепите до четырёх приложений. На главной первыми появятся те, для которых хватит места.')),list)
  function draw(){
    list.replaceChildren()
    const sorted=order.slice().sort((a,b)=>Number(selected.has(b))-Number(selected.has(a)))
    for(const [index,name] of sorted.entries()){
      const row=el('div','channelChoice')
      const b=el('button','',t(name))
      b.classList.toggle('chosen',selected.has(name))
      b.disabled=!selected.has(name)&&selected.size>=4
      b.setAttribute('aria-pressed',String(selected.has(name)))
      b.onclick=()=>{
        if(selected.has(name))selected.delete(name)
        else if(selected.size<4){selected.add(name);hidden.delete(name)}
        draw()
      }
      const visibility=el('button','',hidden.has(name)?t('Показать'):t('Скрыть'))
      visibility.onclick=()=>{
        if(hidden.has(name))hidden.delete(name)
        else{hidden.add(name);selected.delete(name)}
        draw()
      }
      row.append(b,visibility)
      for(const delta of [-1,1]){
        const change=el('button','',delta===-1?'↑':'↓')
        const other=sorted[index+delta]
        change.disabled=other==null||selected.has(other)!==selected.has(name)
        change.onclick=()=>{
          const i=order.indexOf(name), j=order.indexOf(other)
          ;[order[i],order[j]]=[order[j],order[i]]
          draw()
        }
        row.append(change)
      }
      list.append(row)
    }
  }
  draw()
  const save=el('button','save',t('Сохранить'))
  save.onclick=()=>{if(saveWidgets(homeConfig,order.filter(n=>selected.has(n)),keySlots,[...hidden],order))d.remove()}
  const reset=el('button','',t('Сбросить'))
  reset.onclick=()=>{if(saveWidgets(homeConfig,[],keySlots,[],[]))d.remove()}
  const footer=el('div','sheetFoot')
  footer.append(reset,save)
  d.append(footer)
}
async function editWidgets(){
  const d=modal(`<div class="sheetHead"><h2>Виджеты</h2><button class="close" aria-label="Закрыть">×</button></div>
    <div class="widgetEditor">
      <div class="layoutPreview"></div>
      <div class="customize">
        <label>Виджет<select id="pickWidget"></select></label>
        <label>Размер<select id="pickSize"></select></label>
        <div class="moveControls"><button id="earlier">←</button><button id="later">→</button></div>
        <small class="tip">Перетащите виджеты для перестановки</small>
      </div>
    </div>
    <details class="slotChoices"><summary>Быстрые команды</summary><div class="chooseList"></div></details>
    <div class="sheetFoot"><button id="widgetReset">Сбросить</button><button class="save">Сохранить</button></div>`)
  let widgets=homeConfig.map(w=>({...w})), slots=keySlots.slice()
  const pick=d.querySelector('#pickWidget'),size=d.querySelector('#pickSize')
  const preview=d.querySelector('.layoutPreview')
  for(const [id,title] of Object.entries(widgetLabels))pick.add(new Option(t(title),id))
  for(const [val,label] of Object.entries({small:'Компактный',normal:'Обычный',large:'Большой',wide:'Вся ширина',off:'Скрыть'}))
    size.add(new Option(t(label),val))
  function focus(id){
    pick.value=id
    const index=widgets.findIndex(w=>w.id===id)
    const active=widgets.filter(w=>w.size!=='off')
    const visibleIndex=active.findIndex(w=>w.id===id)
    size.value=widgets[index].size
    size.querySelector('[value=off]').disabled=active.length===1 && visibleIndex!==-1
    d.querySelector('#earlier').disabled=visibleIndex<1
    d.querySelector('#later').disabled=visibleIndex===-1||visibleIndex===active.length-1
    preview.querySelectorAll('.widget').forEach(cell=>cell.classList.toggle('picked',cell.dataset.type===id))
  }
  function swap(id,other){
    const from=widgets.findIndex(w=>w.id===id),to=widgets.findIndex(w=>w.id===other)
    if(from<0||to<0||from===to)return
    ;[widgets[from],widgets[to]]=[widgets[to],widgets[from]]
    renderPreview()
    focus(id)
  }
  function move(delta){
    const shown=widgets.filter(w=>w.size!=='off')
    swap(pick.value,shown[shown.findIndex(w=>w.id===pick.value)+delta]?.id)
  }
  function renderPreview(){
    makeRows(preview,widgets,(cell,entry)=>{
      cell.textContent=t(widgetLabels[entry.id])
      cell.setAttribute('role','button');cell.tabIndex=0
      cell.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')focus(entry.id)}
      cell.onpointerdown=e=>{
        if(!e.isPrimary)return
        focus(entry.id)
        cell.setPointerCapture(e.pointerId)
        const target=ev=>document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.layoutPreview .widget')
        const clear=()=>preview.querySelectorAll('.target').forEach(c=>c.classList.remove('target'))
        cell.onpointermove=ev=>{
          clear()
          const other=target(ev)
          if(other&&other!==cell)other.classList.add('target')
        }
        cell.onpointerup=ev=>{clear();swap(entry.id,target(ev)?.dataset.type);pulse(32)}
        cell.onlostpointercapture=()=>{clear();cell.onpointermove=cell.onpointerup=null}
      }
    })
    for(const opt of pick.options)opt.textContent=(widgets.find(w=>w.id===opt.value).size==='off'?'○ ':'')+t(widgetLabels[opt.value])
    focus(pick.value)
  }
  d.querySelector('#earlier').onclick=()=>move(-1)
  d.querySelector('#later').onclick=()=>move(1)
  pick.onchange=()=>focus(pick.value)
  size.onchange=()=>{
    if(size.value==='off' && widgets.filter(w=>w.size!=='off').length===1)return
    widgets.find(w=>w.id===pick.value).size=size.value
    renderPreview()
  }
  d.querySelector('#widgetReset').onclick=()=>{
    widgets=defaultWidgets();slots=[];pick.value='player';renderPreview()
    d.querySelectorAll('.chooseList .chosen').forEach(n=>n.classList.remove('chosen'))
  }
  d.querySelector('.save').onclick=()=>{if(saveWidgets(widgets,favorites,slots))d.remove()}
  renderPreview()
  try{
    const data=await api('deck')
    if(!d.isConnected)return
    const keys=data.buttons??defaults()
    slots=slots.filter(i=>keys[i])
    const list=d.querySelector('.slotChoices .chooseList')
    keys.forEach((entry,index)=>{
      const b=el('button','',entry.label)
      b.classList.toggle('chosen',slots.includes(index))
      b.onclick=()=>{
        if(slots.includes(index))slots=slots.filter(n=>n!==index)
        else if(slots.length<8)slots.push(index)
        b.classList.toggle('chosen',slots.includes(index))
      }
      list.append(b)
    })
  }catch{d.querySelector('.slotChoices').hidden=true}
}

const samples=[]
const sensorColors=['#68edce','#afabff','#ffc677','#ff96bc','#7dceff','#80eaa8','#ffac8c','#dbafff','#92daf6']
function renderSpeed(bytes){
  if(bytes==null)return '—'
  if(bytes<1024)return Math.round(bytes)+' B/s'
  if(bytes<1048576)return (bytes/1024).toFixed(1)+' KiB/s'
  return (bytes/1048576).toFixed(2)+' MiB/s'
}
function sensors(pc){
  const pct=n=>n==null?'—':Math.round(n)+'%'
  const unit=n=>n==null?'—':(n/1024).toFixed(1)
  const memory=(used,total)=>total&&used!=null?unit(used)+' / '+unit(total)+' GiB':'—'
  const ratio=(used,total)=>total&&used!=null?100*used/total:null
  const {cpu,cpuName,ramUsed,ramTotal,gpu,down,up,cpuTemp,cpuPower,fps}=pc
  const watts=v=>v==null?'—':Math.round(v)+' W'
  const ram=ratio(ramUsed,ramTotal),vram=ratio(gpu?.used,gpu?.total)
  return [
    ['CPU',pct(cpu),cpuName||'—',cpu],
    ['RAM',pct(ram),memory(ramUsed,ramTotal),ram],
    ['GPU',pct(gpu?.load),(gpu?.power!=null?watts(gpu.power)+' · ':'')+(gpu?.name||'—'),gpu?.load],
    ['VRAM',pct(vram),memory(gpu?.used,gpu?.total),vram],
    [t('Температура GPU'),gpu?.temperature==null?'—':gpu.temperature+' °C',t('Вентилятор')+' · '+pct(gpu?.fan),gpu?.temperature],
    [t('Сеть'),'↓ '+renderSpeed(down),'↑ '+renderSpeed(up),down,up],
    [t('Температура CPU'),cpuTemp==null?'—':Math.round(cpuTemp)+' °C','HWiNFO',cpuTemp],
    [t('Мощность'),(cpuPower!=null?'CPU '+watts(cpuPower):'GPU '+watts(gpu?.power)),cpuPower!=null?'GPU · '+watts(gpu?.power):'CPU · —',cpuPower??gpu?.power],
    ['FPS',fps==null?'—':Math.round(fps).toString(),'RTSS',fps]
  ]
}

function openMonitor(root){
  root.className='pcBoard'
  startClock()
  $('#sensorInfo').onclick=showSources
  monitorView(root,false)
}

function showSources(){
  const d=modal('<div class="sheetHead"><h2>Датчики</h2><button class="close" aria-label="Закрыть">×</button></div>')
  const sensors=samples.at(-1)?.values
  for(const [name,value,hint] of [
    ['CPU · RAM',sensors?.[1][1],'Данные Windows'],
    ['GPU · NVIDIA',sensors?.[2][2],'Мощность и температура зависят от драйвера NVML'],
    ['CPU · HWiNFO',sensors?.[6][1],'Включите Shared Memory Support в HWiNFO'],
    ['FPS · RTSS',sensors?.[8][1],'Запустите RTSS и откройте игру на ПК']
  ]){
    const row=el('div','sensorSource')
    row.append(el('strong','',name),el('span','',value||'—'),el('small','tip',t(hint)))
    d.append(row)
  }
}

function monitorView(container,mini){
  let active=true,timer
  const indices=mini?[0,1,2,4]:[0,1,2,3,4,5,6,7,8]
  const elements=indices.map(index=>{
    const item=el('div','metric')
    item.style.setProperty('--tone',sensorColors[index])
    const label=el('span','sensorName'),value=el('strong','sensorValue'),hint=el('small','sensorDetail')
    const graph=el('canvas','spark')
    graph.setAttribute('aria-hidden','true')
    item.append(label,value,graph,hint)
    container.append(item)
    return {item,label,value,hint,graph,index}
  })
  function plot(canvas,i){
    const scale=Math.min(2,window.devicePixelRatio||1)
    const w=canvas.width=Math.max(2,Math.round(canvas.clientWidth*scale))
    const h=canvas.height=Math.max(2,Math.round(canvas.clientHeight*scale))
    const ctx=canvas.getContext('2d')
    const last=samples.at(-1)?.time
    const peak=i===5?Math.max(1024,...samples.flatMap(s=>s.values[5].slice(3).map(v=>v??0))):
      i>6?Math.max(60,...samples.map(s=>s.values[i][3]??0)):100
    if(!mini){
      ctx.strokeStyle='#97a8c633'
      ctx.lineWidth=scale
      for(let j=1;j<=4;j++){ctx.beginPath();ctx.moveTo(0,j*h/4-1);ctx.lineTo(w,j*h/4-1);ctx.stroke()}
    }
    function line(column,color){
      ctx.strokeStyle=color
      ctx.lineWidth=2*scale
      ctx.lineJoin='round'
      const points=samples.filter(s=>s.values[i][column]!=null)
      if(!points.length)return
      const span=Math.min(60000,Math.max(8000,last-samples[0].time))
      const x=s=>w-(last-s.time)/span*w
      const y=s=>h-3*scale-clamp(0,s.values[i][column]/peak,1)*(h-6*scale)
      ctx.beginPath()
      for(const sample of points)ctx.lineTo(x(sample),y(sample))
      ctx.stroke()
      const end=points.at(-1)
      if(points.length>1){
        const shade=ctx.createLinearGradient(0,0,0,h)
        shade.addColorStop(0,color+'65')
        shade.addColorStop(1,color+'08')
        ctx.lineTo(x(end),h);ctx.lineTo(x(points[0]),h)
        ctx.fillStyle=shade;ctx.fill()
      }
      ctx.fillStyle=color;ctx.beginPath()
      ctx.arc(x(end)-2*scale,y(end),2.6*scale,0,Math.PI*2);ctx.fill()
    }
    line(3,sensorColors[i])
    if(i===5)line(4,sensorColors[1])
  }
  function paint(values){
    // On systems without NVML use the space for the readings we do have.
    const noGpu=[2,3,4].every(i=>values[i][3]==null)
    const more=!mini&&(values[6][3]!=null||values[8][3]!=null||values[7][1].startsWith('CPU '))
    container.classList.toggle('extended',more)
    container.classList.toggle('noGpu',noGpu)
    for(const {item,label,value,hint,graph,index} of elements){
      item.hidden=(noGpu&&index>=2&&index<=4)||(index>5&&!more)
      if(item.hidden)continue
      const metric=values[index]
      label.textContent=mini&&index===4?'GPU °C':metric[0]
      value.textContent=metric[1]
      hint.textContent=metric[2]
      item.classList.toggle('missing',metric[3]==null)
      plot(graph,index)
    }
  }
  async function poll(){
    if(!active)return
    if(!document.hidden){
      try{
        const data=await api('monitor')
        if(!active)return
        const values=sensors(data)
        if(samples.length&&(data.time<samples.at(-1).time||data.time-samples.at(-1).time>5000))samples.length=0
        if(!samples.length||samples.at(-1).time!==data.time)samples.push({time:data.time,values})
        while(samples.length>75 || samples[0].time<data.time-60000)samples.shift()
        paint(values)
      }catch{if(active){samples.length=0;paint(sensors({}))}}
    }
    if(active)timer=setTimeout(poll,1000)
  }
  paint(samples.at(-1)?.values||sensors({}))
  poll()
  homeCleanup.push(()=>{active=false;clearTimeout(timer)})
}
