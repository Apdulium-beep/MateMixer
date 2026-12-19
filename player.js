'use strict'
async function api(path, body, method='GET') {
  const controller = new AbortController()
  const timer = setTimeout(()=>controller.abort(), 6500)
  try {
    const res = await fetch('/api/'+path, {
      method, signal:controller.signal, cache:'no-store',
      headers:{'X-MateMixer':key,...(body===undefined ? {} : {'Content-Type':'application/json'})},
      body:body===undefined ? undefined : JSON.stringify(body)
    })
    if(!res.ok) throw Object.assign(new Error('HTTP '+res.status), {status:res.status})
    if(path.startsWith('cover/')||path.startsWith('icon/'))return await res.blob()
    return method==='POST' ? null : await res.json()
  } finally {clearTimeout(timer)}
}
function durationText(n){
  const sec=Math.max(0,Math.floor(n||0)), h=Math.floor(sec/3600), m=Math.floor(sec/60)%60
  const pad=x=>String(x).padStart(2,'0')
  return (h?h+':'+pad(m):m)+':'+pad(sec%60)
}
function updateMaster(){
  const out=channels.find(c=>c.id==='out'), btn=$('#master')
  if(!btn)return
  const v=$('#outputVolume')
  btn.disabled=v.disabled=!out
  if(!out)return
  btn.setAttribute('aria-label',out.mute?t('Включить звук'):t('Отключить звук'))
  btn.querySelector('use').setAttribute('href',out.mute?'#silent':'#speaker')
  if(v.dataset.busy!=='1'&&Number(v.value)!==out.volume) v.value=out.volume
  const value=v.value+'%'
  if($('#volNow').textContent!==value)$('#volNow').textContent=value
  if(v.style.getPropertyValue('--fill')!==value)v.style.setProperty('--fill',value)
}
let leavePlayer=()=>{}
function openPlayer(root){
  root.className='nowPlaying'
  root.innerHTML=`
    <div class="backdrop"></div>
    <div class="coverBox">
      <div class="disc"><div>♫</div></div>
      <img alt="Обложка трека" hidden>
    </div>
    <div class="playerInfo">
      <div class="sourceRow"><span id="playStatus">Загрузка…</span><select id="source" aria-label="Источник воспроизведения"><option value="">Авто</option></select></div>
      <div class="metadata"><h1 id="trackTitle">Медиаплеер</h1><p id="artist"></p><small id="album"></small></div>
      <div class="timeline">
        <input id="seek" aria-label="Перемотка" type="range" min="0" max="1" value="0" step="0.1" disabled>
        <div class="times"><span id="elapsed">0:00</span><span id="seekInfo"></span><span id="duration">–:––</span></div>
      </div>
      <div class="transport">
        <button data-op="prev" aria-label="Предыдущий трек"><svg viewBox="0 0 24 24"><path d="M5 4v16M20 5 9 12l11 7z"/></svg></button>
        <button data-op="back" aria-label="Назад на 10 секунд" disabled>−10</button>
        <button data-op="toggle" aria-label="Воспроизвести"><svg viewBox="0 0 24 24"><path d="M6 3v18l15-9z"/></svg></button>
        <button data-op="forward" aria-label="Вперёд на 10 секунд" disabled>+10</button>
        <button data-op="next" aria-label="Следующий трек"><svg viewBox="0 0 24 24"><path d="M19 4v16M4 5l11 7-11 7z"/></svg></button>
      </div>
      <div class="output">
        <button id="master" aria-label="Звук"><svg><use href="#speaker"/></svg></button>
        <input type="range" id="outputVolume" aria-label="Общая громкость" max="100" value="0">
        <span id="volNow"></span>
        <button data-op="stop" aria-label="Стоп"><svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg></button>
      </div>
    </div>`
  localize(root)
  const seek=$('#seek'), source=$('#source'), volume=$('#outputVolume'), img=root.querySelector('img')
  let disposed=false, song=null, at=0, scrubbing=false, pending=false, seq=0, nextRead, scrubTrack=''
  let objectUrl='', imageKey='', choices='', manual=''
  try{manual=localStorage.getItem('mediaSource')||''}catch{}
  function clearCover(){
    if(objectUrl)URL.revokeObjectURL(objectUrl)
    img.hidden=true;img.removeAttribute('src')
    root.querySelector('.backdrop').style.removeProperty('--cover')
    objectUrl=imageKey=''
  }
  async function loadCover(id){
    if(imageKey===id)return
    clearCover()
    if(!id)return
    imageKey=id
    try{
      const data=await api('cover/'+id)
      if(disposed||imageKey!==id)return
      objectUrl=URL.createObjectURL(data)
      img.src=objectUrl
      img.hidden=false
      root.querySelector('.backdrop').style.setProperty('--cover','url("'+objectUrl+'")')
    }catch{if(imageKey===id)imageKey=''}
  }
  function position(){
    if(!song)return 0
    return clamp(0,song.position+(performance.now()-at)/1000*song.rate,song.duration||Infinity)
  }
  function drawTime(){
    const t=scrubbing?Number(seek.value):position()
    const max=song?.duration||0
    if(!scrubbing)seek.value=t
    seek.style.setProperty('--fill',(max?100*t/max:0)+'%')
    $('#elapsed').textContent=durationText(t)
    $('#duration').textContent=max?durationText(max):'–:––'
    seek.setAttribute('aria-valuetext',durationText(t))
  }
  function paint(data){
    if(data?.track!==song?.track && scrubbing) {
      scrubbing=false
      note(t('Трек сменился. Перемотка отменена.'))
    }
    song=data;at=performance.now()
    const list=data?.sources||[]
    const sig=JSON.stringify(list)
    if(choices!==sig){
      choices=sig
      source.replaceChildren(new Option(t('Авто'),''),...list.map(s=>new Option(t(s.name),s.id)))
      if(!list.some(s=>s.id===manual))manual=''
      source.value=manual
    }
    const playing=!!data?.playingNow
    $('#playStatus').textContent=data?(playing?t('Играет'):t('Пауза'))+' · '+t(data.source):t('Нет воспроизведения')
    $('#playStatus').classList.toggle('live',playing)
    $('#trackTitle').textContent=data?(data.title||t('Без названия')):t('Нет активного трека')
    $('#artist').textContent=data?data.artist:t('Включите музыку или видео на ПК')
    $('#album').textContent=data && data.album!==data.title ? data.album : ''
    const toggle=$('[data-op=toggle]')
    toggle.setAttribute('aria-label',playing?t('Пауза'):t('Воспроизвести'))
    toggle.querySelector('path').setAttribute('d',playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3v18l15-9z')
    seek.max=data?.duration||1
    seek.disabled=$('[data-op=back]').disabled=$('[data-op=forward]').disabled=!data?.canSeek
    $('#seekInfo').textContent=data&&!data.canSeek?t('Перемотка недоступна'):''
    loadCover(data?.hasCover?data.track:'')
    drawTime()
  }
  async function refresh(){
    if(disposed||pending)return
    clearTimeout(nextRead)
    const n=++seq
    try{
      const result=await api('media?source='+encodeURIComponent(manual))
      if(!disposed&&n===seq)paint(result.song)
    }catch{
      if(!disposed&&n===seq){paint(null);$('#playStatus').textContent=t('Нет связи с медиаплеером')}
    }finally{
      if(!disposed&&n===seq)nextRead=setTimeout(refresh,document.hidden?4000:1000)
    }
  }
  async function control(action,seconds=0){
    if(pending)return
    if(!song){
      if(action!=='seek')send('','media',({prev:177,next:176,toggle:179,stop:178})[action])
      return
    }
    ++seq;pending=true
    const target=clamp(song.min,seconds,song.max)
    if(action==='seek'){song.position=target;at=performance.now();drawTime()}
    try{
      await api('media',{track:song.track,sourceId:song.sourceId,action,seconds:target},'POST')
    }catch{
      if(!disposed)note(t('Плеер не принял команду. Обновляю данные.'))
    }finally{
      pending=false
      if(!disposed)nextRead=setTimeout(refresh,220)
    }
  }
  source.onchange=()=>{
    manual=source.value
    try{localStorage.setItem('mediaSource',manual)}catch{}
    refresh()
  }
  for(const btn of root.querySelectorAll('[data-op]'))btn.onclick=()=>{
    const op=btn.dataset.op
    if(op==='back'||op==='forward')control('seek',position()+(op==='back'?-10:10))
    else control(op)
  }
  seek.onpointerdown=()=>{scrubTrack=song?.track}
  seek.oninput=()=>{
    if(!scrubTrack)scrubTrack=song?.track
    if(song?.track!==scrubTrack)return
    scrubbing=true;drawTime()
  }
  seek.onchange=()=>{
    scrubbing=false
    const sameTrack=scrubTrack===song?.track
    scrubTrack=''
    if(!sameTrack){drawTime();return}
    control('seek',Number(seek.value));pulse(35)
  }
  seek.onpointercancel=()=>{scrubTrack='';scrubbing=false;drawTime()}
  $('#master').onclick=()=>toggleMute('out')
  volume.oninput=()=>{
    volume.dataset.busy='1'
    const out=channels.find(c=>c.id==='out')
    if(out)tick(out.volume,Number(volume.value))
    send('out','volume',Number(volume.value))
    updateMaster()
  }
  volume.onchange=volume.onpointercancel=()=>{volume.dataset.busy='0'}
  const timer=setInterval(drawTime,180)
  leavePlayer=()=>{disposed=true;clearInterval(timer);clearTimeout(nextRead);clearCover()}
  updateMaster()
  refresh()
}

