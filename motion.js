'use strict'

// The shared dash length is normalized to one lap, even on very wide tiles.
function traceLauncher(button){
  const edge=document.createElement('i')
  edge.className='launchTrace'
  edge.setAttribute('aria-hidden','true')
  edge.innerHTML='<svg>'+'<rect width="100%" height="100%" pathLength="100"/>'.repeat(4)+'</svg>'
  edge.style.setProperty('--phase',((button.parentElement.children.length*.382)%1).toFixed(3))
  button.append(edge)
}

// Ignore the transparent margins. Choose a populated, vivid RGB cluster
// instead of averaging e.g. a red and green logo into brown.
const sampledTones=new Map()
function iconTone(image){
  if(sampledTones.has(image.src))return sampledTones.get(image.src)
  try{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=24
    const ctx=canvas.getContext('2d')
    ctx.drawImage(image,0,0,24,24)
    const data=ctx.getImageData(0,0,24,24).data
    const bins=new Map()
    let white=0
    for(let i=0;i<data.length;i+=4){
      const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3]
      if(a<120)continue
      const high=Math.max(r,g,b),chroma=high-Math.min(r,g,b)
      if(chroma<28||high<60){
        if(high>205)white++
        continue
      }
      const index=(r>>5)*64+(g>>5)*8+(b>>5)
      const bin=bins.get(index)||[0,0,0,0]
      const w=chroma*(high+64)*a/255
      bin[0]+=w;bin[1]+=w*r;bin[2]+=w*g;bin[3]+=w*b
      bins.set(index,bin)
    }
    const best=[...bins.values()].sort((a,b)=>b[0]-a[0])[0]
    let tone=white>8?'#ecf6ff':null
    if(best){
      const rgb=best.slice(1).map(v=>v/best[0])
      const scale=255/Math.max(...rgb)
      tone='rgb('+rgb.map(v=>Math.round(20+v*scale*.92)).join(',')+')'
    }
    if(sampledTones.size>=192)sampledTones.delete(sampledTones.keys().next().value)
    sampledTones.set(image.src,tone)
    return tone
  }catch{return null}
}

// Ambient light is decorative. Only real Windows samples drive the meters.
const ambience=(()=>{
  const levels={off:0,soft:.44,live:.78,vivid:1}
  let mode='live',gain=0,request=0,clock=0,previous=0,peak=0,lastSignal=0,energy=0
  let ribbon,horizon,surface,ctx,width=0,height=0,standby=false,ready=false
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const palette={
    glass:['#66ffe3','#79d5ff','#b3acff','#ff9fe4'],
    studio:['#44eab9','#78f7f5','#7fcbff','#9baaff'],
    orbit:['#ff96c3','#cb95ff','#a2bcff','#67ffd6'],
    paper:['#006459','#128678','#eb6534','#c6531e']
  }
  try{
    const selected=localStorage.getItem('lighting')
    if(Object.prototype.hasOwnProperty.call(levels,selected))mode=selected
  }catch{}
  function sync(){
    if(!ready)return
    cancelAnimationFrame(request)
    const root=document.documentElement
    gain=reduce.matches?0:levels[mode]
    root.dataset.motion=gain?mode:'off'
    root.style.setProperty('--glow',gain)
    const active=gain>0&&!document.hidden&&!paused&&!window.nativeActive
    root.classList.toggle('lightingPaused',!active)
    ribbon.hidden=!gain||standby
    horizon.hidden=!gain||!standby
    previous=0
    surface=null
    if(!active)return
    surface=standby?horizon:ribbon
    ctx=surface.getContext('2d')
    resize()
  }
  function resize(){
    if(!surface||!gain)return
    cancelAnimationFrame(request)
    width=surface.clientWidth;height=surface.clientHeight
    if(!width||!height)return
    const ratio=standby?1:Math.min(devicePixelRatio||1,2)
    surface.width=Math.round(width*ratio);surface.height=Math.round(height*ratio)
    ctx.setTransform(ratio,0,0,ratio,0,0)
    request=requestAnimationFrame(draw)
  }
  function draw(now){
    request=requestAnimationFrame(draw)
    const interval=standby||mode==='soft'?59:32
    const elapsed=previous?now-previous:interval
    if(elapsed<interval)return
    previous=now
    clock+=Math.min(elapsed,120)*.001*(mode==='soft'?.56:mode==='vivid'?1.25:.9)
    const time=clock
    const target=now-lastSignal<250?peak:0
    energy+=(target-energy)*(1-Math.exp(-elapsed/(target>energy?85:360)))
    ctx.clearRect(0,0,width,height)
    const theme=prefs.theme,colors=palette[theme]
    const paper=theme==='paper'&&!standby
    const grad=ctx.createLinearGradient(0,0,width,0)
    grad.addColorStop(0,'transparent')
    colors.forEach((color,i)=>grad.addColorStop(.14+i*.24,color))
    grad.addColorStop(1,'transparent')
    ctx.strokeStyle=ctx.fillStyle=grad
    const wave=(u,n)=>{
      const x=u*Math.PI*2
      const envelope=Math.sin(u*Math.PI)**1.35
      const swell=Math.sin(x*1.6-time*.83+n*.22)+.46*Math.cos(x*3.1+time*.64-n*.37)
      return height*(.5+envelope*(.135+.13*energy)*swell)
    }
    const lines=paper?3:theme==='studio'?5:8
    for(let n=0;n<lines;n++){
      ctx.beginPath()
      for(let j=0;j<=120;j++){
        const u=j/120
        ctx.lineTo(width*u,wave(u,n))
      }
      ctx.globalAlpha=gain*(n===1?.96:.19+.10*Math.sin(time+n))
      ctx.lineWidth=n===1?(standby?1.8:1.55):1
      ctx.stroke()
      if(!paper&&n===1){
        ctx.lineWidth=7;ctx.globalAlpha=gain*.09;ctx.stroke()
      }
    }
    const points=standby?24:theme==='orbit'?12:5
    for(let i=0;i<points;i++){
      const u=(i*.618+time*(.052+(i%4)*.009))%1
      const x=u*width,y=wave(u,i%lines)
      const size=(1+i%3*.45)*(standby?1.4:1)
      ctx.globalAlpha=gain*(.72+.28*Math.sin(time*1.8+i))
      ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fill()
      if(!paper){
        ctx.globalAlpha=gain*.12
        ctx.beginPath();ctx.arc(x,y,size*2.7,0,Math.PI*2);ctx.fill()
      }
    }
    ctx.globalAlpha=1
  }
  function init(){
    ribbon=document.getElementById('ribbon')
    horizon=document.createElement('canvas')
    horizon.id='horizon';horizon.setAttribute('aria-hidden','true')
    document.body.append(horizon)
    ready=true
    if(window.ResizeObserver){
      const size=new ResizeObserver(resize)
      size.observe(ribbon);size.observe(horizon)
    }else window.addEventListener('resize',resize)
    document.addEventListener('visibilitychange',sync)
    if(reduce.addEventListener)reduce.addEventListener('change',sync)
    else reduce.addListener(sync)
    sync()
  }
  function settings(dialog,form){
    const select=form.elements.motion,original=mode
    for(const [key,name] of Object.entries({off:'Выключено',soft:'Мягкая',live:'Живая',vivid:'Яркая'}))
      select.add(new Option(t(name),key))
    select.value=mode
    select.onchange=()=>{mode=select.value;sync()}
    dialog.addEventListener('close',()=>{mode=original;sync()},{once:true})
  }
  function page(i){
    const next=i===6
    if(standby!==next||window.nativeActive===true||(!paused&&!document.hidden&&gain&&document.documentElement.classList.contains('lightingPaused'))){
      standby=next;sync()
    }
  }
  function signal(list){
    const master=list.find(c=>c.id==='out')
    peak=master&&!master.mute?Math.sqrt(Math.min(100,master.peak||0)/100):0
    lastSignal=performance.now()
  }
  function light(node,c){
    if(!gain||window.nativeActive)return
    const value=c.mute?0:Math.round(Math.sqrt(Math.max(0,c.peak||0)/100)*10)/10
    if(node._shine!==value){
      node._shine=value
      node.style.setProperty('--signalLight',value)
    }
  }
  return {init,sync,settings,page,signal,light,intensity:()=>Math.round(gain*100),
    save:form=>localStorage.setItem('lighting',form.elements.motion.value)}
})()
