const {chromium}=require('playwright-core')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../panel.html')).href+'#demo'
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 const p=await b.newPage({viewport:{width:1280,height:760},hasTouch:true})
 p.setDefaultTimeout(4000)
 const errors=[]
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
 await p.addInitScript(icons=>{
 window.fetch=async url=>{
   const data=icons[({ch2:'discord',ch3:'spotify',ch4:'chrome'})[url.split('/').pop()]]
   return data?new Response(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png'}}):new Response('',{status:404})
 }
 window.WebSocket=class{constructor(){window.socketMock=this;this.readyState=1;setTimeout(()=>this.onopen(),0)}send(data){window.lastCommand=JSON.parse(data)}}
 window.demo=(n)=>socketMock.onmessage({data:JSON.stringify({channels:Array.from({length:n},(_,i)=>({
 id:['out','mic'][i]||'ch'+i,name:['Общий','Микрофон','Discord','Spotify','Chrome','Система','Studio','Voice'][i]||'Mix '+i,
 detail:['Headphones','USB Audio'][i]||'Приложение',volume:[72,89,55,61,34,12,75,46][i%8],mute:i===5,peak:[40,13,5,32,1,0,9,47][i%8]}))})})
 },require('./demo-icons.cjs')())
 await p.goto(url)
 fs.mkdirSync('docs',{recursive:true})
 for(const theme of ['studio','paper','orbit','glass']){
 for(const style of ['auto','metal','pill','line','dial']){
 await p.evaluate(({theme,style})=>localStorage.setItem('appearance',JSON.stringify({theme,style,lang:'en',start:0})),{theme,style})
 await p.reload()
 await p.evaluate(()=>demo(6))
 await p.waitForTimeout(80)
 if(style==='auto'){
   await p.evaluate(()=>{window.timer=setInterval(()=>demo(6),40)})
   await p.waitForTimeout(350)
   await p.screenshot({path:'docs/'+theme+'.png'})
   await p.evaluate(()=>clearInterval(window.timer))
 }
 await p.locator('#prefs').click()
 assert.equal(await p.locator('.sheet h2').textContent(),'Settings')
 await p.locator('.close').click()
 const box=await p.locator('.track').first().boundingBox()
 await p.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await p.mouse.down()
 await p.mouse.move(box.x+box.width*.8,box.y+box.height*.8);await p.mouse.up()
 assert.equal(await p.evaluate(()=>lastCommand.op),'volume')
 for(const [width,height] of [[960,480],[1280,760]]){
 await p.setViewportSize({width,height})
 for(const n of [4,7,12,16,24]){
 const bad=await p.evaluate(n=>{demo(n);const board=document.querySelector('main').getBoundingClientRect()
 return [...document.querySelectorAll('article,.mute,.meter,.track')].filter(el=>{const r=el.getBoundingClientRect();return r.width<2||r.height<2||r.bottom>board.bottom+2||r.right>board.right+2||r.top<board.top-2}).map(e=>e.className).slice(0,2)},n)
 if(bad.length)errors.push([theme,style,width,n,bad])
 }
 }
 }}
 for(const lang of ['ru','es','fr','de','pt','zh','ja','en']){
 await p.evaluate(lang=>localStorage.setItem('appearance',JSON.stringify({lang})),lang);await p.reload()
 await p.evaluate(()=>demo(6));assert.equal(await p.locator('html').getAttribute('lang'),lang)
 await p.locator('#prefs').click();await p.locator('[name=style]').selectOption('pill');await p.locator('.save').click()
 await p.waitForSelector('html[data-control=pill]')
 }
 console.log('Issues:',errors.length,errors.slice(0,10));assert.equal(errors.length,0)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

