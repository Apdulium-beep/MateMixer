const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const panel=require('node:url').pathToFileURL(path.resolve(__dirname,'../panel.html')).href+'#demo'
const {fixtures}=require('./home.cjs')
async function run(){
 const browser=await chromium.launch({channel:process.env.BROWSER||'msedge',headless:true})
 const p=await browser.newPage({viewport:{width:1280,height:760},hasTouch:true,isMobile:true})
 const errors=[]
 const shot=async(name,publish=false)=>{
   await p.waitForTimeout(320)
   await p.screenshot({path:(publish?'docs/':'tests/results/')+name+'.png'})
 }
 const onTab=i=>p.locator('nav button').nth(i).tap()
 const save=()=>p.locator('.sheet .save').last().tap()
 const close=()=>p.locator('.sheet .close').last().tap()
 try{
  p.setDefaultTimeout(5200)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.addInitScript(fixtures,require('./demo-icons.cjs')())
  await p.addInitScript(()=>{
    if(!localStorage.getItem('appearance'))localStorage.setItem('appearance',JSON.stringify({theme:'glass',lang:'en'}))
    Date.prototype.toLocaleDateString=()=>'Saturday, December 19'
  })
  await p.goto(panel)
  await p.waitForSelector('.quickVolume')
  await onTab(3)
  await p.locator('#addMacro').tap()
  await p.locator('[name=label]').fill('Studio mode')
  await p.locator('.stepAction').first().selectOption('volumeDown')
  await p.locator('.stepDelay').last().fill('200')
  await p.locator('.stepAction').last().selectOption('chrome')
  await p.locator('.addStep').tap()
  await p.locator('.stepAction').last().selectOption('obsScene')
  await p.locator('.stepScene').fill('Gameplay')
  await p.locator('.stepDelay').last().fill('130')
  await shot('macroEditor')
  await save()
  await p.waitForSelector('dialog',{state:'hidden'})
  await p.locator('.deck button').first().tap()
  await p.waitForFunction(()=>sent.length===3)
  assert.deepEqual(await p.evaluate(()=>sent.splice(0)),[{op:'volume',id:'out',value:69},{op:'launch',id:'chrome',value:0},{action:'scene',scene:'Gameplay'}])
  await p.locator('.deck button').first().tap()
  await p.locator('.stopMacro').tap()
  await p.waitForTimeout(460)
  assert.equal(await p.evaluate(()=>sent.length),1)
  await p.locator('#obsStudio').tap()
  await p.waitForSelector('.obsScenes button')
  await p.locator('.obsScenes button',{hasText:'Studio'}).tap()
  await p.waitForFunction(()=>obs.current==='Studio')
  await p.waitForSelector('.obsScenes .current')
  await shot('obs',true)
  p.once('dialog',d=>d.dismiss())
  await p.locator('#obsStream').tap()
  assert.equal(await p.evaluate(()=>obs.streaming),false)
  p.once('dialog',d=>d.accept())
  await p.locator('#obsStream').tap()
  await p.waitForFunction(()=>obs.streaming)
  await p.locator('#obsPause').tap()
  await p.waitForFunction(()=>obs.paused)
  await close()
  console.log('Macros, per-step delays, abort, OBS scene, stream confirmation and pause OK')
  await onTab(2)
  for(const [i,level] of [74,54,24].entries()){
    await p.evaluate(level=>channels.forEach((c,j)=>c.volume=j?Math.round((level+j*15)%91):level),level)
    p.once('dialog',dialog=>dialog.accept())
    await p.locator('.saveMix').nth(i).tap()
  }
  await p.evaluate(()=>{$('#msg').hidden=true;feed()})
  await shot('profiles',true)
  await p.locator('.autoSettings').tap()
  await p.locator('#ruleApp').fill('Game.exe')
  await p.locator('#ruleProfile').selectOption('game')
  await p.locator('#ruleAdd').tap()
  await save()
  await p.waitForSelector('dialog',{state:'hidden'})
  assert.deepEqual(await p.evaluate(()=>[auto.rules[0].app,auto.rules[0].mix[0].volume,auto.rules[0].enabled]),['Game',74,true])
  await p.locator('.autoSettings').tap()
  await p.locator('.autoRule input').uncheck()
  await save()
  assert.equal(await p.evaluate(()=>auto.rules[0].enabled),false)
  await onTab(1)
  await p.waitForFunction(()=>document.querySelector('.coverBox img')?.naturalWidth)
  await p.locator('.spectrumToggle').tap()
  await p.waitForFunction(()=>document.querySelector('.spectrum').width>300)
  await p.evaluate(()=>$('#msg').hidden=true)
  await shot('player',true)
  const signal=await p.evaluate(()=>{const canvas=$('.spectrum');return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(x=>x>0)})
  assert.ok(signal)
  await p.locator('#sleepNow').tap()
  await p.waitForFunction(()=>document.querySelector('.coverBox img')?.naturalWidth)
  await shot('standby',true)
  assert.equal(await p.locator('nav').isVisible(),false)
  await p.locator('.wake').tap()
  assert.ok(await p.locator('.spectrumToggle').isVisible())
  await onTab(5)
  assert.equal(await p.evaluate(()=>window.spectrumSocket.readyState),3)
  await p.evaluate(()=>{
    const sample=samplePoint
    window.samplePoint=i=>{
      const v=sample(i)
      v.gpu.power=76
      v.cpuTemp=61+5*Math.sin(i/2)
      v.fps=142+17*Math.sin(i*.68)+5*Math.cos(i*2)
      v.cpuPower=38+6*Math.cos(i*.32)
      return v
    }
    samples.length=0
    for(let i=0;i<=60;i++)samples.push({time:i*1000,values:sensors(samplePoint(i))})
    select(5)
  })
  await p.waitForSelector('.pcBoard.extended')
  assert.equal(await p.locator('.metric:visible').count(),9)
  await shot('monitor',true)
  await p.locator('#sensorInfo').tap()
  assert.equal(await p.locator('.sensorSource').count(),4)
  await close()
  console.log('Three profiles, auto rules, FFT graphics, standby, 9 telemetry widgets OK')
  await p.locator('#prefs').tap()
  await p.locator('[name=timeout]').selectOption('3')
  await p.locator('.customizeLook').tap()
  await p.locator('#skinName').fill('Custom')
  await p.locator('#wallFile').setInputFiles('docs/orbit.png')
  await p.waitForFunction(()=>document.querySelector('.lookPreview').style.getPropertyValue('--image').includes('jpeg'))
  await save()
  await p.waitForSelector('html.wallpaper .quickVolume')
  assert.equal(await p.evaluate(()=>idleMinutes),3)
  assert.equal(await p.evaluate(()=>savedLooks[0].name),'Custom')
  await p.evaluate(()=>lastTouch=-200000)
  await p.waitForSelector('.wake')
  await p.locator('.wake').tap()
  await p.locator('#prefs').tap()
  await p.locator('.customizeLook').tap()
  await p.locator('#resetSkin').tap()
  await p.waitForSelector('html:not(.personal) .quickVolume')
  await p.evaluate(()=>{
    window.MateAndroid={motor:()=>true,pulse:n=>window.androidPulse=n,volumes:s=>window.androidJson=JSON.parse(s),openMixer:()=>window.nativeActive=true}
    initPersonal()
  })
  await p.locator('#full').tap()
  await p.evaluate(()=>feed())
  assert.equal(await p.evaluate(()=>androidJson.length),6)
  assert.ok(await p.evaluate(()=>androidPulse>0))
  await p.evaluate(()=>{suspendPanel();resumePanel()})
  await p.waitForFunction(()=>socket.readyState===1&&channels.length)
  await p.evaluate(()=>{window.nativeActive=false;delete window.MateAndroid})
  console.log('Local wallpaper, custom theme, timed standby, Android bridge and lifecycle OK')
  const problems=[]
  for(const theme of ['glass','studio','paper','orbit']){
    await p.evaluate(theme=>localStorage.setItem('appearance',JSON.stringify({lang:'ru',theme})),theme)
    await p.reload()
    await p.waitForSelector('.quickVolume')
    for(const [width,height] of [[1280,800],[1024,600],[960,480],[740,360]]){
      await p.setViewportSize({width,height})
      for(const index of [1,2,3,5,6]){
        await p.evaluate(index=>index===6?startStandby():select(index),index)
        await p.waitForTimeout(180)
        const bad=await p.evaluate(()=>{
          const list=[]
          for(const node of document.querySelectorAll('body,header,nav,nav button,main,.profileBoard,.profileItem,.profileActions button,.deckBar,.deck button,.standbyBoard,.clockFace,.nowPlaying,.playerInfo,.obsButtons,.pcBoard,.pcBoard .metric')){
            if(!node.clientWidth||!node.clientHeight)continue
            if(node.scrollHeight>node.clientHeight+3||node.scrollWidth>node.clientWidth+3)
              list.push([node.className||node.tagName,node.clientWidth,node.scrollWidth,node.clientHeight,node.scrollHeight])
          }
          return list
        })
        if(bad.length){
          problems.push({theme,width,index,bad})
          await shot('overflow-'+theme+'-'+width+'-'+index)
        }
      }
      await p.evaluate(()=>select(4))
    }
    await p.setViewportSize({width:1280,height:760})
  }
  fs.writeFileSync('tests/results/v2.json',JSON.stringify(problems,null,2))
  console.log('80 layouts, issues',problems.length,JSON.stringify(problems.slice(0,3)))
  assert.deepEqual(errors,[])
  assert.equal(problems.length,0)
 }catch(e){await shot('v2-error');throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
