'use strict'
const langs={ru:'Русский',en:'English',es:'Español',pt:'Português',de:'Deutsch',fr:'Français',zh:'简体中文',ja:'日本語'}
const themes=['studio','paper','orbit','glass'], styles=['auto','metal','pill','line','dial']
const prefs={theme:'studio',style:'auto',lang:'ru',start:4,icons:true}
try{
  const saved=JSON.parse(localStorage.getItem('appearance')||'{}')
  if(themes.includes(saved.theme))prefs.theme=saved.theme
  if(styles.includes(saved.style))prefs.style=saved.style
  if(Object.keys(langs).includes(saved.lang))prefs.lang=saved.lang
  if([0,1,2,3,4,5].includes(saved.start))prefs.start=saved.start
  if(saved.icons===false)prefs.icons=false
}catch{}
const style=prefs.style==='auto'?['metal','line','dial','pill'][themes.indexOf(prefs.theme)]:prefs.style
document.documentElement.dataset.theme=prefs.theme
document.documentElement.dataset.control=style
document.documentElement.lang=prefs.lang
function t(text){
  if(prefs.lang==='ru')return text
  return translations[text]?.[Object.keys(langs).indexOf(prefs.lang)-1]||text
}
function localize(root){
  const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  while(tree.nextNode()){
    const n=tree.currentNode, value=n.nodeValue.trim()
    if(value&&t(value)!==value)n.nodeValue=n.nodeValue.replace(value,t(value))
  }
  for(const el of root.querySelectorAll('[aria-label],[title],[placeholder],[alt]'))
    for(const attr of ['aria-label','title','placeholder','alt'])if(el.hasAttribute(attr))el.setAttribute(attr,t(el.getAttribute(attr)))
}
function initSettings(){
  localize(document.body)
  document.querySelector('#prefs').onclick=()=>{
    const d=modal(`<div class="sheetHead"><h2>Настройки</h2><button class="close" aria-label="Закрыть">×</button></div>
      <form class="fields appearance">
      <label>Язык<select name="lang"></select></label>
      <label>Тема</label><div class="themes"></div>
      <label>Регуляторы<select name="style"></select></label>
      <label>При запуске<select name="start"></select></label>
      <label class="iconChoice">Значки Windows<input type="checkbox" name="icons"></label>
      <label>Режим ожидания<select name="timeout"></select></label>
      <label class="lighting">Подсветка и анимации<select name="motion"></select></label>
      <button type="button" class="customizeLook">Свои темы и обои</button>
      <button class="save">Применить</button></form>`)
    const f=d.querySelector('form')
    ambience.settings(d,f)
    for(const n of [0,1,3,5,10,15,30])f.elements.timeout.add(new Option(n?n+' '+t('мин'):t('Выключено'),n))
    f.elements.timeout.value=idleMinutes
    f.querySelector('.customizeLook').onclick=()=>editLook(theme,f.elements.namedItem('style').value)
    for(const i of [4,0,1,2,3,5])f.elements.start.add(new Option(document.querySelector('nav').children[i].textContent,i))
    f.elements.start.value=prefs.start
    f.elements.icons.checked=prefs.icons
    for(const [id,name] of Object.entries(langs))f.elements.lang.add(new Option(name,id))
    let theme=prefs.theme
    for(const id of themes){
      const b=document.createElement('button')
      b.type='button'
      b.innerHTML='<div class="sample '+id+'"><i></i><i></i><i></i></div>'+(id==='glass'?'Liquid Glass':id)
      b.onclick=()=>{theme=id; for(const key of f.querySelectorAll('.themes button'))key.classList.toggle('chosen',key===b)}
      b.classList.toggle('chosen',theme===id)
      f.querySelector('.themes').append(b)
    }
    const selectStyle=f.elements.namedItem('style')
    styles.forEach((id,i)=>selectStyle.add(new Option(t(['По теме','Вертикальные','Капсулы','Горизонтальные','Круговые'][i]),id)))
    selectStyle.value=prefs.style;f.elements.lang.value=prefs.lang
    f.onsubmit=e=>{
      e.preventDefault()
      try{
        localStorage.setItem('idleMinutes',f.elements.timeout.value)
        ambience.save(f)
        localStorage.setItem('appearance',JSON.stringify({theme,style:selectStyle.value,lang:f.elements.lang.value,start:Number(f.elements.start.value),icons:f.elements.icons.checked}))
      }
      catch{note(t('Не удалось сохранить'));return}
      location.reload()
    }
  }
}
