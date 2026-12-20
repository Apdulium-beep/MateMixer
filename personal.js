'use strict'
let idleMinutes=0, lastTouch=performance.now(), standbyChannels=()=>{}
let spectrumOn=false, spectrumStop=null, customLook=null, savedLooks=[]
try{
  idleMinutes=Number(localStorage.getItem('idleMinutes'))||0
  spectrumOn=localStorage.getItem('spectrum')==='on'
  customLook=JSON.parse(localStorage.getItem('customLook')||'null')
  savedLooks=JSON.parse(localStorage.getItem('savedLooks')||'[]')
  if(!Array.isArray(savedLooks))savedLooks=[]
}catch{}

function stopSpectrum(){
  spectrumStop?.()
  spectrumStop=null
}
function syncSpectrum(){
  stopSpectrum()
  const canvas=document.querySelector('canvas.spectrum')
  if(!canvas||!spectrumOn||!key||paused||document.hidden)return
  let ws,retry,frame,closed=false,stamp=0,prior=0
  const values=new Float32Array(32),levels=new Float32Array(32)
  function start(){
    if(closed)return
    ws=new WebSocket('ws://'+location.host+'/spectrum',key)
    ws.binaryType='arraybuffer'
    ws.onmessage=e=>{
      if(closed||e.data.byteLength!==32)return
      const bytes=new Uint8Array(e.data)
      for(let i=0;i<32;i++)levels[i]=bytes[i]/255
      stamp=performance.now()
    }
    ws.onclose=()=>{if(!closed)retry=setTimeout(start,2600)}
  }
  start()
  const ctx=canvas.getContext('2d')
  function animate(now){
    if(closed||!canvas.isConnected)return
    frame=requestAnimationFrame(animate)
    if(now-prior<25)return
    const elapsed=Math.min(100,now-prior)
    prior=now
    const ratio=Math.min(2,window.devicePixelRatio||1)
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
    if(w<2||h<2)return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const grad=ctx.createLinearGradient(0,0,w,0)
    grad.addColorStop(0,'#6bf8db');grad.addColorStop(.5,'#9ccfff');grad.addColorStop(1,'#e7abff')
    ctx.fillStyle=grad
    const step=w/32
    for(let i=0;i<32;i++){
      const target=now-stamp<240?levels[i]:0
      values[i]=Math.max(target,values[i]-elapsed*.002)
      const bh=Math.max(2*ratio,(h-2)*values[i])
      const bar=step*.68
      if(ctx.roundRect){
        ctx.beginPath();ctx.roundRect(i*step,h-bh,bar,bh,Math.min(bar,bh)/2);ctx.fill()
      }else ctx.fillRect(i*step,h-bh,bar,bh)
    }
  }
  frame=requestAnimationFrame(animate)
  spectrumStop=()=>{closed=true;cancelAnimationFrame(frame);clearTimeout(retry);ws?.close()}
}
function playerSpectrum(root){
  const button=el('button','spectrumToggle')
  button.title=t('Спектр')
  button.setAttribute('aria-label',button.title)
  button.innerHTML='<svg viewBox="0 0 24 24"><path d="M2 9v6m4-8v10m4-15v20m4-17v14m4-12v10m4-8v6"/></svg>'
  root.querySelector('.sourceRow').append(button)
  const canvas=el('canvas','spectrum')
  root.querySelector('.timeline').before(canvas)
  function update(){
    canvas.hidden=!spectrumOn
    button.setAttribute('aria-pressed',String(spectrumOn))
    root.classList.toggle('hasSpectrum',spectrumOn)
    syncSpectrum()
  }
  button.onclick=()=>{
    spectrumOn=!spectrumOn
    try{localStorage.setItem('spectrum',spectrumOn?'on':'off')}catch{}
    update()
  }
  update()
}

function startStandby(){
  if(tab===6||window.nativeActive)return
  const back=tab
  leaveHome();leavePlayer();leavePlayer=()=>{}
  stopSpectrum()
  tab=6
  drag=null;strips.clear()
  document.body.classList.add('idle')
  ambience.page(6)
  board.setAttribute('aria-label',t('Режим ожидания'))
  const root=el('div','standbyBoard')
  board.replaceChildren(root)
  const left=el('section','clockFace'),time=el('time',''),date=el('div','calendar')
  const mic=el('span','idleMic')
  const row=el('div','idleRow')
  const awake=el('button','wake',t('Вернуться'))
  const exit=()=>{lastTouch=performance.now();select(back)}
  awake.onclick=exit
  row.append(mic,awake)
  left.append(date,time,row)
  const player=el('div','')
  root.append(left,player)
  openPlayer(player)
  if(spectrumOn){
    player.querySelector('.metadata').after(el('canvas','spectrum'))
    syncSpectrum()
  }
  root.querySelector('.coverBox').onclick=exit
  function update(){
    const now=new Date()
    time.textContent=now.toLocaleTimeString(prefs.lang,{hour:'2-digit',minute:'2-digit',hour12:false})
    date.textContent=now.toLocaleDateString(prefs.lang,{weekday:'long',month:'long',day:'numeric'})
    root.style.setProperty('--shift',((now.getMinutes()%5)-2)*2+'px')
  }
  standbyChannels=()=>{
    const m=channels.find(c=>c.id==='mic')
    const value=!m?t('Нет связи с ПК'):m.mute?t('Микрофон выключен'):t('Микрофон')+' · '+m.volume+'%'
    if(mic.textContent!==value)mic.textContent=value
    mic.classList.toggle('muted',!m||m.mute)
  }
  standbyChannels()
  update()
  const timer=setInterval(update,5000)
  const keydown=e=>{if(e.key==='Escape')exit()}
  window.addEventListener('keydown',keydown)
  homeCleanup.push(()=>{clearInterval(timer);window.removeEventListener('keydown',keydown)})
}
function initPersonal(){
  applyLook(customLook)
  $('#sleepNow').onclick=startStandby
  if(window.MateAndroid){
    const native=$('#full')
    native.innerHTML=iconUse('mix')+'<span>Android</span>'
    native.setAttribute('aria-label',t('Микшер Android'))
    native.onclick=()=>{
      MateAndroid.lighting?.(ambience.intensity())
      MateAndroid.openMixer(tactile)
    }
  }
  const touched=()=>{lastTouch=performance.now()}
  for(const name of ['pointerdown','pointerup','keydown','input'])document.addEventListener(name,touched,true)
  document.addEventListener('visibilitychange',()=>{touched();syncSpectrum()})
  if(idleMinutes>0)setInterval(()=>{
    if(tab===6||paused||document.hidden||activeMacro||drag||window.nativeActive||document.querySelector('dialog[open]'))return
    if(performance.now()-lastTouch>=idleMinutes*60000)startStandby()
  },1000)
}
function wallpaper(value){
  return typeof value==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)?'url("'+value+'")':'none'
}
function applyLook(look){
  const root=document.documentElement
  if(!look||!/^#[0-9a-f]{6}$/i.test(look.accent))return
  root.classList.add('personal')
  root.classList.toggle('wallpaper',wallpaper(look.image)!=='none')
  root.style.setProperty('--customWall',wallpaper(look.image))
  root.style.setProperty('--dim',clamp(15,+look.dim,90)/100)
  root.style.setProperty('--curve',clamp(0,+look.radius,32)+'px')
  root.style.setProperty('--mint',look.accent)
  root.style.setProperty('--customAccent',look.accent)
  const rgb=[1,3,5].map(i=>parseInt(look.accent.slice(i,i+2),16))
  root.style.setProperty('--onAccent',rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>145?'#091521':'#fff')
}
async function resizeWallpaper(file){
  if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error()
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    await img.decode()
    if(!img.naturalWidth||!img.naturalHeight)throw Error()
    const canvas=el('canvas','')
    let scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight))
    for(let i=0;i<5;i++){
      canvas.width=Math.max(1,Math.floor(img.naturalWidth*scale))
      canvas.height=Math.max(1,Math.floor(img.naturalHeight*scale))
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
      const jpg=canvas.toDataURL('image/jpeg',.84)
      if(jpg.length<530000)return jpg
      scale*=.75
    }
    throw Error()
  }finally{URL.revokeObjectURL(url)}
}
function editLook(theme,style){
  const d=modal(`<div class="sheetHead"><h2>Свои темы и обои</h2><button class="close" aria-label="Закрыть">×</button></div>
    <div class="customLayout"><div class="lookPreview"><div><b>MateMixer</b><i></i><i></i><i></i></div></div>
      <div class="fields">
        <label>Мои темы<select id="chooseSkin"></select></label>
        <label>Название<input id="skinName" maxlength="24"></label>
        <div class="pair"><label>Акцент<input type="color" id="skinColor"></label><label>Скругление<input type="range" min="0" max="32" id="skinRadius"></label></div>
        <label>Затемнение<input type="range" min="15" max="90" id="skinDim"></label>
      </div>
    </div>
    <input id="wallFile" type="file" accept="image/jpeg,image/png,image/webp" hidden>
    <div class="skinActions"><button id="pickWall">Выбрать обои</button><button id="clearWall">Убрать обои</button><button id="delSkin">Удалить</button></div>
    <p class="tip">Фото хранится на этом устройстве. До пяти тем.</p>
    <div class="sheetFoot"><button id="resetSkin">Сбросить</button><button class="save">Сохранить</button></div>`)
  const name=d.querySelector('#skinName'),accent=d.querySelector('#skinColor'),radius=d.querySelector('#skinRadius')
  const dim=d.querySelector('#skinDim'),file=d.querySelector('#wallFile'),tip=d.querySelector('.tip')
  const preview=d.querySelector('.lookPreview'),list=d.querySelector('#chooseSkin'),del=d.querySelector('#delSkin')
  const save=d.querySelector('.save')
  const fresh={image:'',accent:'#78e8d2',radius:18,dim:55,name:'',theme,style}
  let choice={...fresh,...customLook,theme,style}
  function previewSkin(){
    preview.style.setProperty('--image',wallpaper(choice.image))
    preview.style.setProperty('--shade',dim.value/100)
    preview.style.setProperty('--radius',radius.value+'px')
    preview.style.setProperty('--accent',accent.value)
    preview.querySelector('b').textContent=name.value||'MateMixer'
  }
  function load(choice){
    name.value=choice.name;accent.value=choice.accent;radius.value=choice.radius;dim.value=choice.dim
    del.disabled=list.value==='-1'
    previewSkin()
  }
  function options(){
    list.replaceChildren(new Option(t('Новая тема'),'-1'))
    savedLooks.forEach((s,i)=>list.add(new Option(s.name+' · '+(s.theme==='glass'?'Liquid Glass':s.theme),i)))
    list.value=String(savedLooks.findIndex(s=>s.name===choice.name))
    load(choice)
  }
  options()
  list.onchange=()=>{choice={...(savedLooks[+list.value]||fresh)};load(choice)}
  for(const control of [name,accent,radius,dim])control.oninput=previewSkin
  d.querySelector('#pickWall').onclick=()=>file.click()
  d.querySelector('#clearWall').onclick=()=>{choice.image='';previewSkin()}
  file.onchange=async()=>{
    if(!file.files.length)return
    save.disabled=true
    try{choice.image=await resizeWallpaper(file.files[0]);previewSkin()}
    catch{tip.textContent=t('Выберите JPG, PNG или WebP до 20 МБ')}
    finally{file.value='';save.disabled=false}
  }
  del.onclick=()=>{
    if(+list.value<0||!confirm(t('Удалить')+' · '+choice.name+'?'))return
    const next=savedLooks.filter((s,i)=>i!==+list.value)
    try{
      localStorage.setItem('savedLooks',JSON.stringify(next))
      if(customLook?.name===choice.name){localStorage.removeItem('customLook');location.reload();return}
      savedLooks=next;choice={...fresh};options()
    }catch{tip.textContent=t('Не удалось сохранить')}
  }
  d.querySelector('#resetSkin').onclick=()=>{localStorage.removeItem('customLook');location.reload()}
  save.onclick=()=>{
    choice={...choice,accent:accent.value,dim:+dim.value,radius:+radius.value,name:name.value.trim()||'Mix '+(savedLooks.length+1)}
    const next=savedLooks.slice()
    const index=+list.value
    if(index===-1&&next.length>=5){tip.textContent=t('До пяти тем');return}
    if(index===-1)next.push(choice);else next[index]=choice
    try{
      localStorage.setItem('savedLooks',JSON.stringify(next))
      localStorage.setItem('customLook',JSON.stringify(choice))
      const appearance=document.querySelector('.appearance')
      localStorage.setItem('idleMinutes',appearance.elements.timeout.value)
      ambience.save(appearance)
      localStorage.setItem('appearance',JSON.stringify({...prefs,lang:appearance.elements.lang.value,icons:appearance.elements.icons.checked,
        start:+appearance.elements.start.value,theme:choice.theme,style:choice.style}))
      location.reload()
    }catch{tip.textContent=t('Не удалось сохранить')}
  }
}
