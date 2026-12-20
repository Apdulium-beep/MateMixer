const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const panel=require('node:url').pathToFileURL(path.resolve(__dirname,'../panel.html')).href+'#demo'
const results=path.join(__dirname,'results')
fs.mkdirSync(results,{recursive:true})

function fixtures(icons){
  Date.prototype.toLocaleTimeString=()=>'16:24'
  window.errors=[]
  window.sent=[]
  const now=new Date().setHours(16,24,0,0)
  window.pcNotices={state:'ready',items:[
    {time:now-60000,id:10,app:'Discord',title:'Studio',body:'Sound check in five minutes'},
    {time:now-420000,id:12,app:'Windows',title:'Bluetooth',body:'Headphones connected'}
  ]}
  window.androidNotices={state:'ready',items:[
    {time:now-180000,id:11,app:'Calendar',title:'Team meeting',body:'Today at 17:00'}
  ]}
  window.demoAndroid={
    motor:()=>false,pulse:()=>{},openMixer:()=>{},
    requestNotices:(id,preview)=>{
      window.previewRequested=preview
      setTimeout(()=>window.tabletSnapshot?.(id,JSON.stringify(androidNotices)),15)
    },
    noticeSettings:()=>window.settingsOpened=true
  }
  if(localStorage.getItem('demoCompanion'))window.MateAndroid=demoAndroid
  window.samplePoint=i=>({
    time:i*1000,cpuName:'Desktop processor · 8 cores',cpu:Math.round(34+9*Math.sin(i/2)+11*Math.cos(i/3)+6*Math.sin(i*12)),
    ramUsed:Math.round(16812+800*Math.sin(i*.27)),ramTotal:32768,
    gpu:{name:'NVIDIA GeForce',load:Math.round(54+23*Math.sin(i/3)+10*Math.sin(i*2.7)),temperature:Math.round(58+5*Math.sin(i*.13)),
      used:Math.round(4217+320*Math.sin(i*.2)),total:8192,fan:42},
    down:810000+600000*Math.sin(i/3)+185000*Math.cos(i*23),up:160000+95000*Math.sin(i/5)
  })
  window.WebSocket=class{
    constructor(url){
      this.readyState=1
      if(url.endsWith('/spectrum')){
        window.spectrumSocket=this
        this.timer=setInterval(()=>this.onmessage?.({data:Uint8Array.from({length:32},(_,i)=>Math.round(136+65*Math.sin(i*.62)+36*Math.cos(i*3.4))).buffer}),40)
        return
      }
      window.mock=this;setTimeout(()=>{this.onopen();feed()},10)
    }
    close(){this.readyState=3;clearInterval(this.timer);this.onclose?.()}
    send(data){sent.push(JSON.parse(data))}
  }
  window.feed=()=>mock.onmessage({data:JSON.stringify({channels:['Общий','Микрофон','Discord','Chrome','Spotify','Система'].map((name,i)=>({
    name,id:['out','mic'][i]||'ch'+i,detail:i===0?'Headphones':i===1?'USB Audio':'Приложение',
    volume:[74,86,52,32,61,25][i],mute:i===3,peak:[32,12,8,0,26,0][i]
  }))})})
  const cover='<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#1b295a"/><stop offset=".68" stop-color="#ff988b"/><stop offset="1" stop-color="#ee8769"/></linearGradient></defs><rect width="560" height="560" fill="url(#sky)"/><circle cx="340" cy="290" r="118" fill="#ffcd9e"/><path fill="#705084" d="M0 245 75 275 95 258 350 403 560 302V560H0Z"/><path fill="#372958" d="M0 322 270 436 560 255V560H0Z"/><path fill="#121d3b" d="M0 355 172 421 214 415 290 455 560 382V560H0Z"/><text x="44" y="80" fill="white" font-size="32" font-family="Arial" letter-spacing="8">AFTERGLOW</text></svg>'
  window.fetch=async (url,options)=>{
    if(options.headers['X-MateMixer']!=='demo')throw Error('Missing header')
    if(url.startsWith('/api/notifications?')){
      window.inboxPolls=(window.inboxPolls||0)+1
      window.lastNotices=url
      return Response.json(pcNotices)
    }
    if(url.endsWith('/monitor')){
      window.polls=(window.polls||0)+1
      if(window.offline)return new Response('',{status:503})
      return Response.json({...samplePoint(60),...(window.noGpu?{gpu:null}:{})})
    }
    if(url.endsWith('/deck')){
      window.fakeDeck??={buttons:null,programs:[],revision:0}
      if(options.method==='PUT'){fakeDeck.buttons=JSON.parse(options.body).buttons;fakeDeck.revision++}
      return Response.json(fakeDeck)
    }
    if(url.endsWith('/profiles')){
      window.auto??={rules:[],revision:0,active:-1}
      if(options.method==='PUT'){auto.rules=JSON.parse(options.body).rules;auto.revision++}
      return Response.json(auto)
    }
    if(url.endsWith('/obs')){
      window.obs??={current:'Studio',scenes:['Studio','Gameplay','Starting soon','Break'],streaming:false,recording:true,paused:false}
      if(options.method==='POST'){
        const command=JSON.parse(options.body)
        sent.push(command)
        if(command.action==='scene')obs.current=command.scene
        if(command.action==='streamStart')obs.streaming=true
        if(command.action==='recordPause')obs.paused=true
        return new Response()
      }
      return Response.json(obs)
    }
    if(url.includes('/cover/'))return new Response(cover,{headers:{'Content-Type':'image/svg+xml'}})
    if(url.includes('/icon/')){
      const id=url.split('/').pop()
      const png=icons[({ch2:'discord',ch3:'chrome',ch4:'spotify'})[id]||id]
      return png?new Response(Uint8Array.from(atob(png),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png'}}):new Response('',{status:404})
    }
    if(options.method==='POST'){sent.push(JSON.parse(options.body));return new Response()}
    window.playerPolls=(window.playerPolls||0)+1
    return Response.json({song:{title:'Afterglow',artist:'Soft Meridian',album:'Horizon',track:'unique',sourceId:'one',source:'Music',
      position:82,duration:224,canSeek:true,min:0,max:224,playingNow:true,rate:0,hasCover:true,sources:[{id:'one',name:'Music'}]}})
  }
}
async function run(){
 const browser=await chromium.launch({channel:process.env.BROWSER||'msedge',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:760},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  p.setDefaultTimeout(5000)
  await p.addInitScript(fixtures,require('./demo-icons.cjs')())
  await p.goto(panel)
  const waitHome=async()=>{await p.waitForFunction(()=>document.querySelector('.noticeRow')&&document.querySelector('.quickVolume'))}
  const shot=async name=>p.screenshot({path:path.join(results,name+'.png')})
  await waitHome()
  assert.equal(await p.locator('.widget').count(),5)
  assert.equal(await p.locator('.nowPlaying').count(),0)
  assert.equal(await p.evaluate(()=>window.playerPolls||0),0)
  await p.locator('.audioKey[data-key=mic]').tap()
  assert.deepEqual(await p.evaluate(()=>sent.pop()),{id:'mic',op:'mute',value:1})
  await p.locator('.audioKey[data-key=out]').tap()
  assert.deepEqual(await p.evaluate(()=>sent.pop()),{id:'out',op:'mute',value:1})
  await p.locator('.mixCard .quickVolume').first().press('ArrowDown')
  assert.deepEqual(await p.evaluate(()=>sent.pop()),{id:'out',op:'volume',value:73})
  await p.locator('.quickKeys button').first().tap()
  assert.deepEqual(await p.evaluate(()=>sent.pop()),{id:'music',op:'launch',value:0})
  await p.locator('nav button').nth(1).tap()
  await p.locator('.transport [data-op=toggle]').tap()
  assert.equal(await p.evaluate(()=>sent.pop().action),'toggle')
  await p.locator('#homeTab').tap()
  await waitHome()
  await p.locator('#layoutEdit').tap()
  await p.locator('#later').tap()
  await p.locator('#pickWidget').selectOption('mix')
  await p.locator('#pickSize').selectOption('large')
  await p.locator('#pickWidget').selectOption('keys')
  await p.locator('#pickSize').selectOption('off')
  await p.locator('.sheet .save').tap()
  await p.reload()
  await waitHome()
  assert.equal(await p.locator('.widget').count(),4)
  assert.equal(await p.locator('.widget').first().getAttribute('data-type'),'mix')
  await p.locator('#layoutEdit').tap()
  await p.locator('#widgetReset').tap()
  await p.locator('.layoutPreview .inboxCard').dragTo(p.locator('.layoutPreview .mixCard'))
  assert.equal(await p.locator('.layoutPreview .widget').first().getAttribute('data-type'),'mix')
  await p.locator('#widgetReset').tap()
  await p.locator('.slotChoices summary').tap()
  await p.locator('.slotChoices button',{hasText:'Steam'}).tap()
  await p.locator('.sheet .save').tap()
  await waitHome()
  assert.deepEqual(await p.locator('.quickKeys button span').allTextContents(),['Steam'])
  await p.locator('#layoutEdit').tap()
  await p.locator('#widgetReset').tap()
  await p.locator('.sheet .save').tap()
  await waitHome()
  await p.locator('.pin').tap()
  await p.locator('.chooseList button',{hasText:'Spotify'}).tap()
  await p.locator('.sheet .save').tap()
  await waitHome()
  assert.equal(await p.locator('.quickLabel').nth(1).textContent(),'Spotify')
  await p.locator('.openMix').tap()
  await p.locator('#count').tap()
  await p.locator('.channelChoice',{hasText:'Chrome'}).locator('button').nth(1).tap()
  await p.locator('.sheet .save').tap()
  assert.equal(await p.locator('article').count(),5)
  assert.equal(await p.locator('article .name').nth(2).textContent(),'Spotify')
  await p.locator('#count').tap()
  await p.locator('.channelChoice',{hasText:'Chrome'}).locator('button').nth(1).tap()
  await p.locator('.sheet .save').tap()
  assert.equal(await p.locator('article').count(),6)
  await p.locator('#count').tap()
  await p.locator('.channelChoice',{hasText:'Система'}).locator('button').nth(1).tap()
  await p.locator('.sheet .save').tap()
  await p.locator('#prefs').tap()
  await p.locator('[name=lang]').selectOption('en')
  await p.locator('[name=start]').selectOption('0')
  await p.locator('[name=icons]').uncheck()
  await p.locator('.save').tap()
  await p.waitForSelector('html[lang=en] article')
  assert.equal(await p.locator('article').count(),5)
  assert.equal(await p.locator('article .appIcon').count(),0)
  assert.equal(await p.locator('article .name',{hasText:'System'}).count(),0)
  assert.equal(await p.evaluate(()=>prefs.icons),false)
  await p.evaluate(()=>localStorage.removeItem('widgets-v1'))
  const issues=[]
  for(const theme of ['glass','orbit','studio','paper']){
    await p.evaluate(theme=>localStorage.setItem('appearance',JSON.stringify({lang:'en',theme})),theme)
    await p.reload();await waitHome()
    for(const [width,height] of [[1280,760],[1280,800],[1024,600],[960,480],[800,430],[740,360]]){
      await p.setViewportSize({width,height})
      await p.waitForTimeout(140)
      const problems=await p.evaluate(()=>{
        const issues=[]
        for(const meter of document.querySelectorAll('.quickGauge')){
          if(!meter.clientWidth||!meter.clientHeight)issues.push(['missing gauge'])
        }
        for(const node of document.querySelectorAll('body,header,nav,nav button,main,.widget,.playerInfo,.quickMix,.quickRow,.quickKeys button')){
          if(node.scrollHeight>node.clientHeight+2||node.scrollWidth>node.clientWidth+2)
            issues.push([node.className||node.tagName,node.clientWidth,node.scrollWidth,node.clientHeight,node.scrollHeight])
        }
        return issues
      })
      if(problems.length)issues.push({theme,width,problems})
      if(theme==='glass'||width===1280)await shot(theme+'-home-'+width)
    }
    await p.setViewportSize({width:1280,height:760})
  }
  await p.evaluate(()=>{
    localStorage.setItem('demoCompanion','1')
    localStorage.setItem('appearance',JSON.stringify({theme:'glass',lang:'en'}))
  })
  await p.reload();await waitHome()
  await p.evaluate(()=>{
    samples.length=0
    for(let i=0;i<=60;i++)samples.push({time:i*1000,values:sensors(samplePoint(i))})
    select(4)
  })
  await waitHome()
  await p.waitForTimeout(350)
  await p.screenshot({path:'docs/home.png'})
  await p.locator('nav button').nth(1).tap()
  await p.waitForFunction(()=>document.querySelector('.coverBox img')?.naturalWidth)
  await p.waitForTimeout(300)
  assert.equal(await p.locator('#trackTitle').textContent(),'Afterglow')
  await shot('player-demo')
  await p.locator('nav button',{hasText:'Deck'}).tap()
  await p.waitForSelector('.commandView .deck button')
  await p.waitForTimeout(350)
  assert.equal(await p.locator('.commandView .deck button').count(),16)
  await p.screenshot({path:'docs/deck.png'})
  await p.locator('#homeTab').tap()
  await waitHome()
  await p.locator('.miniStats').tap()
  await p.waitForSelector('.pcBoard')
  await p.waitForTimeout(350)
  assert.equal(await p.locator('.metric:visible').count(),6)
  assert.ok((await p.locator('.sensorValue').first().textContent()).includes('%'))
  await shot('monitor-demo')
  await p.evaluate(()=>window.noGpu=true)
  await p.waitForSelector('.pcBoard.noGpu')
  assert.equal(await p.locator('.pcBoard .metric:visible').count(),3)
  await p.evaluate(()=>window.offline=true)
  await p.waitForFunction(()=>document.querySelector('.sensorValue').textContent==='—')
  assert.equal(await p.evaluate(()=>samples.length),0)
  await p.evaluate(()=>window.offline=false)
  await p.locator('#homeTab').tap()
  await waitHome()
  await p.waitForSelector('.miniStats.noGpu')
  assert.equal(await p.locator('.miniStats .metric:visible').count(),2)
  await p.evaluate(()=>window.noGpu=false)
  await p.waitForSelector('.miniStats:not(.noGpu)')
  assert.equal(await p.locator('.miniStats .metric:visible').count(),4)
  await p.locator('.openMix').tap()
  await p.waitForSelector('.track')
  const polls=await p.evaluate(()=>window.polls)
  await p.waitForTimeout(1200)
  assert.equal(await p.evaluate(()=>window.polls),polls)
  await p.locator('#homeTab').tap()
  await waitHome()
  await p.evaluate(()=>mock.onclose())
  assert.equal(await p.locator('.quickVolume').count(),0)
  await p.waitForSelector('.quickVolume')
  assert.ok(await p.locator('.audioKey[data-key=mic]').isEnabled())
  const variants=[]
  for(const [width,height] of [[1280,760],[1024,600],[960,480],[740,360]]){
    await p.setViewportSize({width,height})
    for(const shape of ['wide','mixed','narrow']){
      await p.evaluate(shape=>{
        const sizes={wide:['wide','wide','wide','wide','wide','wide'],mixed:['wide','small','large','small','large','wide'],narrow:['small','large','large','small','normal','normal']}
        homeConfig=defaultWidgets().map((entry,i)=>({...entry,size:sizes[shape][i]}))
        select(4)
      },shape)
      await waitHome()
      await p.waitForTimeout(220)
      const bad=await p.evaluate(()=>{
        const problems=[]
        for(const node of document.querySelectorAll('body,header,nav,main,.widget,.playerInfo,.quickMix,.quickRow,.quickKeys button,.miniStats,.metric,.profilesCard button')){
          if(node.scrollHeight>node.clientHeight+2||node.scrollWidth>node.clientWidth+2)
            problems.push([node.className||node.tagName,node.clientWidth,node.scrollWidth,node.clientHeight,node.scrollHeight])
        }
        return problems
      })
      if(width===740&&shape==='wide')await shot('dense-740')
      if(bad.length){
        variants.push({width,shape,bad})
        await shot('custom-'+shape+'-'+width)
      }
    }
  }
  console.log('Custom layout failures',variants.length,JSON.stringify(variants.slice(0,5)))
  fs.writeFileSync(path.join(results,'variants.json'),JSON.stringify(variants,null,2))
  assert.equal(variants.length,0)
  assert.deepEqual(errors,[])
  console.log('Home, editor, persistence, audio, media, monitor and shortcuts OK')
  fs.writeFileSync(path.join(results,'widgets.json'),JSON.stringify(issues,null,2))
  console.log('Layout failures',issues.length, JSON.stringify(issues.slice(0,3)))
  assert.equal(issues.length,0)
 }finally{await browser.close()}
}
module.exports={fixtures}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1})
