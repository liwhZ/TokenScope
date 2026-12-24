'use strict'
const fs=require('node:fs')
const path=require('node:path')
const folder=path.join(__dirname,'data')
const file=path.join(folder,'experiments.json')
const week=7*86400000
function makeSpec(input){
  const {limit,changed}=input||{}
  if(typeof changed!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(changed))throw new RangeError('Invalid change time')
  const ms=Date.parse(changed)
  if(!Number.isSafeInteger(limit)||limit<=0||!Number.isFinite(ms)||ms<=0||ms>Date.now()||new Date(ms).toISOString()!==changed)throw new RangeError('Invalid budget or time')
  return {version:1,id:ms+'-'+limit,changed:new Date(ms).toISOString(),days:7,limit}
}
function load(){
  if(!fs.existsSync(file))return []
  const raw=JSON.parse(fs.readFileSync(file,'utf8'))
  if(!Array.isArray(raw))throw new Error('Invalid experiments.json')
  return raw.map(makeSpec)
}
function activate(all,input){
  const next=input?.id?all.find(x=>x.id===input.id):makeSpec(input)
  if(!next)throw new RangeError('Unknown observation')
  const list=[next,...all.filter(x=>x.id!==next.id)]
  fs.mkdirSync(folder,{recursive:true})
  const tmp=file+'.'+process.pid+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(list,null,2)+'\n')
  fs.renameSync(tmp,file)
  return list
}
module.exports={load,activate,makeSpec,week}
