const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')
const results = path.join(__dirname,'results')
fs.mkdirSync(results,{recursive:true})

async function main() {
  const browser = await chromium.launch({channel:process.env.BROWSER || 'msedge',headless:true})
  try {
    const page = await browser.newPage({viewport:{width:1280,height:752},hasTouch:true,isMobile:true})
    page.setDefaultTimeout(4500)
    const errors = []
    page.on('pageerror',err => errors.push(err.message))
    await page.addInitScript(() => {
      localStorage.setItem('appearance',JSON.stringify({start:0}))
      window.commands = []
      window.pulses=[]
      window.controls=[]
      let config={programs:[{id:'pc_custom',label:'Новая программа'}],revision:0,buttons:null}
      window.trackData={track:'test',title:'Ночной экспресс',artist:'Электрический берег',album:'Встречный свет',
        position:73,duration:200,canSeek:true,min:0,max:200,rate:0,playingNow:true,hasCover:true,
        source:'Яндекс Музыка',sourceId:'one',sources:[{id:'one',name:'Яндекс Музыка'},{id:'two',name:'Chrome'}]}
      window.fetch=async (url,options)=>{
        if(options.headers['X-MateMixer']!=='test')throw Error('Missing header')
        if(url==='/api/deck'){
          if(options.method==='PUT')config={...config,buttons:JSON.parse(options.body).buttons,revision:config.revision+1}
          return Response.json(config)
        }
        if(url.startsWith('/api/cover')){
          const svg='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#131a3c"/><stop offset="1" stop-color="#fa967c"/></linearGradient></defs><rect width="600" height="600" fill="url(#a)"/><circle cx="340" cy="320" r="127" fill="#ffb693"/><path fill="#48284c" d="M0 315 80 265 350 433 600 340V600H0Z"/><path fill="#101d36" d="M0 430 170 480 530 314 600 325V600H0Z"/><text x="35" y="70" fill="white" font-size="32" font-family="Arial" letter-spacing="5">НОЧНОЙ ЭКСПРЕСС</text></svg>'
          return new Response(svg,{headers:{'Content-Type':'image/svg+xml'}})
        }
        if(options.method==='POST'){
          const cmd=JSON.parse(options.body);controls.push(cmd)
          if(cmd.action==='seek')trackData.position=cmd.seconds
          return new Response()
        }
        return Response.json({song:trackData})
      }
      Object.defineProperty(navigator,'vibrate',{configurable:true,value:ms=>{pulses.push(ms);return true}})
      window.WebSocket = class {
        constructor() { window.testSocket=this; this.readyState=1; setTimeout(()=>this.onopen(),0) }
        send(data) { window.commands.push(JSON.parse(data)) }
      }
      window.feed = (n, peaks, changes={}) => {
        const channels = Array.from({length:n}, (_,i) => ({
          id: ['out','mic'][i] || 'app'+i,
          name: ['Общий','Микрофон','Music','Система','Browser','Яндекс Музыка','Studio','Discord','Chrome'][i] || 'Приложение с длинным именем '+i,
          detail: ['Наушники (High Definition Audio Device)','Микрофон (USB Audio)'][i] || 'Приложение',
          volume: [82,94,55,26,10,75,60,100,0][i%9],
          mute: i===4, peak: peaks ? peaks[i] : [42,12,5,0,0,26,0,89,0][i%9],
          ...changes[i]
        }))
        testSocket.onmessage({data:JSON.stringify({channels})})
      }
    })
    await page.goto(pathToFileURL(path.resolve(__dirname,'../panel.html')).href+'#test')
    await page.waitForFunction(()=>window.testSocket)
    const shot = async name=>page.screenshot({path:path.join(results,name+'.png')})
    const frames = () => page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    async function checkPanel(name) {
      for(const [width,height] of [[1280,800],[1024,520],[960,480],[800,430],[740,360],[412,785]]){
        await page.setViewportSize({width,height})
        await frames()
        const issues=await page.evaluate(()=>{
          const issues=[]
          const board=document.querySelector('main').getBoundingClientRect()
          for(const node of document.querySelectorAll('.nowPlaying,.coverBox,.playerInfo,.transport,.deckBar,.deck button, .output, .sourceRow, .timeline')){
            const box=node.getBoundingClientRect()
            if(box.right>board.right+1||box.bottom>board.bottom+1||box.left<board.left-1||box.top<board.top-1)
              issues.push('outside '+node.className)
            if(!node.classList.contains('nowPlaying') && (node.scrollHeight>node.clientHeight+1||node.scrollWidth>node.clientWidth+1))
              issues.push('overflow '+node.className)
          }
          return [...new Set(issues)]
        })
        if(issues.length||width===800)await shot(name+'-'+width)
        if(issues.length)failed.push({name,width,height,issues})
      }
      await page.setViewportSize({width:1280,height:720})
      await frames()
    }
    const feed = (n, peaks) => page.evaluate(([n,peaks])=>feed(n,peaks),[n,peaks])
    const check = (n) => page.evaluate(n => {
      const bad = [], rect = el=>el.getBoundingClientRect()
      const articles = [...document.querySelectorAll('article')]
      if (articles.length!==n) bad.push('count '+articles.length)
      for (const el of document.querySelectorAll('html,body,header,nav,main,.bank,article,.mute,.grid,.grid button')) {
        if (el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1) bad.push('overflow '+(el.className || el.tagName)+' '+el.scrollWidth+'x'+el.scrollHeight+' in '+el.clientWidth+'x'+el.clientHeight)
      }
      const board=rect(document.querySelector('main'))
      const banks=[...document.querySelectorAll('.bank')]
      if (banks.length && Math.abs(rect(banks.at(-1)).bottom-board.bottom)>1) bad.push('bottom gap')
      for (const bank of banks) {
        const cards=Array.from(bank.children,rect)
        if (Math.abs(cards[0].left-board.left)>1 || Math.abs(cards.at(-1).right-board.right)>1) bad.push('side gap')
        if (Math.max(...cards.map(c=>c.width))-Math.min(...cards.map(c=>c.width))>1) bad.push('unequal widths')
      }
      for (const el of articles) {
        const a=rect(el), meter=rect(el.querySelector('.meter')), knob=rect(el.querySelector('.knob'))
        if (a.right>innerWidth+1 || a.bottom>innerHeight+1 || a.left<0 || a.top<0) bad.push('outside viewport')
        if (meter.height<25 || meter.width<6 || knob.right>=meter.left) bad.push('meter '+meter.width+'x'+meter.height)
        if (knob.height < 1.8*knob.width || knob.width<6) bad.push('handle '+knob.width+'x'+knob.height)
        for(const child of el.querySelectorAll('.knob,.scale span,.mute,.volume,.readout,.meter')) {
          const r=rect(child)
          if (r.width && (r.left<a.left || r.right>a.right || r.top<a.top || r.bottom>a.bottom)) bad.push('clipped '+child.className)
        }
        const ticks=[...el.querySelectorAll('.scale span')].map(rect).filter(r=>r.height)
        if(ticks.some((r,i)=>i && ticks[i-1].bottom>r.top+1))bad.push('ticks overlap')
      }
      return [...new Set(bad)]
    },n)
    let cases=0, failed=[]
    for (const [width,height] of [[1280,752],[1280,800],[1280,630],[1200,675],[1098,580],[1024,600],[960,480],[854,420],[800,430],[1920,1200],[600,960],[412,785],[740,360]]) {
      await page.setViewportSize({width,height})
      await frames()
      for (const n of [1,2,3,5,6,7,8,9,10,11,12,13,14,16,19,21,24,28,32]) {
        await feed(n)
        const bad=await check(n)
        cases++
        if(bad.length)failed.push({width,height,n,bad})
        if ((width===1280 && height===752 && [3,7,10,13].includes(n)) || (width===960 && [7,11,24].includes(n)) || (width===800 && [7,16].includes(n))) {
          await frames()
          await shot(width+'-'+n)
        }
      }
    }
    console.log(cases+' layout cases, '+failed.length+' errors',failed.slice(0,12))
    fs.writeFileSync(path.join(results,'layout.json'),JSON.stringify(failed,null,2))
    await page.setViewportSize({width:1280,height:720})
    await frames()
    await feed(0)
    await feed(7,[100,50,10,1,.2,0,null])
    await frames()
    assert.deepEqual(await page.locator('.db').allTextContents(),['0','−6','−20','−40','−54','−∞','—'])
    const bars=await page.locator('.signal').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).clipPath.slice(6))))
    assert.ok(bars.every((v,i)=>Math.abs(v-[0,10.03,33.33,66.67,89.97,100,100][i])<.1),JSON.stringify(bars))
    await feed(7,Array(7).fill(0))
    await page.waitForTimeout(240)
    assert.equal(await page.locator('.db').first().textContent(),'0')
    await page.waitForTimeout(2500)
    assert.ok((await page.locator('.db').allTextContents()).every(x=>x==='−∞'))
    const rail=await page.locator('.rail').first().boundingBox()
    // Grabbing either end of the handle retains its centre as the reference.
    for (const edge of ['top','bottom']) {
      await feed(7)
      const handle=await page.locator('.knob').first().boundingBox()
      const y=handle.y+(edge==='top'?3:handle.height-3), x=handle.x+handle.width/2
      await page.mouse.move(x,y)
      await page.mouse.down()
      assert.equal(await page.evaluate(()=>commands.length),0)
      await page.mouse.move(x,y+rail.height*.2)
      await page.mouse.up()
      assert.deepEqual(await page.evaluate(()=>commands.splice(0)),[{id:'out',op:'volume',value:62}])
    }
    await feed(7)
    await page.mouse.move(rail.x,rail.y+rail.height*.5)
    await page.mouse.down()
    await feed(13,[100])
    await frames()
    assert.equal(await page.locator('article').count(),7)
    assert.equal(await page.locator('.db').first().textContent(),'0')
    await page.mouse.move(rail.x,rail.y+rail.height*.9)
    await page.mouse.up()
    await frames()
    assert.equal(await page.locator('article').count(),13)
    assert.deepEqual(await page.evaluate(()=>commands.slice(-2)),[{id:'out',op:'volume',value:50},{id:'out',op:'volume',value:10}])
    await page.locator('article[data-id=mic] .mute').tap()
    assert.deepEqual(await page.evaluate(()=>commands.at(-1)),{id:'mic',op:'mute',value:1})
    for(const i of [1,2,3,0]){
      await page.locator('nav button').nth(i).tap()
      if(i===1){
        await page.waitForFunction(()=>document.querySelector('.coverBox img')?.naturalWidth)
        await shot('deck1')
        await checkPanel('player')
        assert.equal(await page.locator('#trackTitle').textContent(),'Ночной экспресс')
        assert.equal(await page.locator('#duration').textContent(),'3:20')
        assert.equal(await page.locator('.nowPlaying .deck').count(),0)
        await page.locator('[data-op=forward]').tap()
        assert.equal(await page.evaluate(()=>controls.at(-1).seconds),83)
        await page.waitForTimeout(330)
        const bounds=await page.locator('#seek').boundingBox()
        await page.touchscreen.tap(bounds.x+bounds.width/2,bounds.y+bounds.height/2)
        await page.waitForFunction(()=>controls.length===2)
        assert.ok(Math.abs((await page.evaluate(()=>controls.at(-1).seconds))-100)<2)
        await page.waitForTimeout(350)
        await page.locator('[data-op=toggle]').tap()
        assert.equal(await page.evaluate(()=>controls.at(-1).action),'toggle')
        await page.waitForTimeout(360)
        const before=await page.evaluate(()=>controls.length)
        await page.mouse.move(bounds.x+bounds.width*.4,bounds.y+bounds.height/2)
        await page.mouse.down()
        await page.evaluate(()=>{trackData.track='changed';trackData.title='Другая запись'})
        await page.waitForFunction(()=>document.querySelector('#trackTitle').textContent==='Другая запись')
        await page.mouse.move(bounds.x+bounds.width*.65,bounds.y+bounds.height/2)
        await page.mouse.up()
        await frames()
        assert.equal(await page.evaluate(()=>controls.length),before)
        await page.evaluate(()=>{trackData.canSeek=false;trackData.hasCover=false})
        await page.waitForFunction(()=>document.querySelector('#seek').disabled)
        assert.ok(await page.locator('.coverBox img').isHidden())
      }
      if(i===3){
        const keys=page.locator('.deck button')
        await keys.first().waitFor()
        await shot('deck3')
        await checkPanel('commands')
        assert.equal(await keys.count(),16)
        await keys.first().tap()
        assert.deepEqual(await page.evaluate(()=>commands.at(-1)),{id:'music',op:'launch',value:0})
        await page.locator('#addKey').tap()
        await page.locator('[name=action]').selectOption('pc_custom')
        await page.locator('[name=label]').fill('Студия')
        await page.locator('[name=symbol]').fill('🎧')
        await shot('editor')
        await page.locator('.save').tap()
        await page.locator('.sheet').waitFor({state:'hidden'})
        assert.equal(await keys.count(),1)
        await keys.first().tap()
        assert.equal(await page.evaluate(()=>commands.at(-1).id),'pc_custom')
        await page.locator('#editKeys').tap()
        await keys.first().tap()
        await page.locator('[name=label]').fill('Сцена')
        await page.locator('[name=position]').selectOption('0')
        await page.locator('.save').tap()
        await page.locator('.sheet').waitFor({state:'hidden'})
        assert.equal(await keys.first().locator('span').textContent(),'Сцена')
        await keys.first().tap()
        page.once('dialog',d=>d.accept())
        await page.locator('.delete').tap()
        await page.locator('.sheet').waitFor({state:'hidden'})
        assert.equal(await keys.first().locator('span').textContent(),'Яндекс Музыка')
      }
      assert.deepEqual(await check(i?0:13),[])
    }
    assert.ok(await page.evaluate(()=>pulses.includes(35)&&pulses.includes(48)))
    await page.locator('#vibration').tap()
    await page.locator('#testBuzz').tap()
    assert.deepEqual(await page.evaluate(()=>pulses.at(-1)),[300,180,300])
    await page.locator('#buzz').uncheck()
    await page.locator('.close').tap()
    await page.evaluate(()=>pulses.length=0)
    await page.locator('nav button').first().tap()
    assert.deepEqual(await page.evaluate(()=>pulses),[])
    await page.evaluate(()=>Object.defineProperty(navigator,'vibrate',{value:undefined}))
    await page.evaluate(()=>initTouch())
    await page.locator('#vibration').tap()
    assert.ok(await page.locator('#testBuzz').isDisabled())
    await page.locator('#clickSound').check()
    assert.equal(await page.evaluate(()=>localStorage.getItem('soundFeedback')),'on')
    await page.locator('.close').tap()
    await feed(7)
    await page.evaluate(()=>testSocket.onclose())
    assert.ok((await page.locator('.db').allTextContents()).every(x=>x==='—'))
    assert.deepEqual(errors,[])
    assert.deepEqual(failed,[])
    console.log('Meters, decay, drag, mute, navigation and disconnect OK')
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})




