const fs=require('node:fs')
const path=require('node:path')
module.exports=function demoIcons() {
  const icons={}
  for(const name of ['music','chrome','chat','telegram','discord','steam','spotify','code','files']){
    const file=path.join(__dirname,'results','icons',name+'.png')
    if(fs.existsSync(file))icons[name]=fs.readFileSync(file).toString('base64')
  }
  return icons
}
