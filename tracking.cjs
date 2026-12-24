'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const spec=require('node:worker_threads').workerData.spec
const pivot=Date.parse(spec.changed),day=86400000,week=spec.days*day,start=pivot-week,end=pivot+week
const inside=ms=>ms>=start&&ms<end
// A conservative count of read attempts. Only matching successful commands in one log count as repeats.
function capture(s,item,ms){
  if(!inside(ms)||item?.type!=='CommandExecution'||item.exit_code!==0)return
  const argv=item.command
  let raw=Array.isArray(argv)?(argv.length>1&&/^(?:powershell|pwsh|bash|zsh|sh)(?:\.exe)?$/i.test(path.basename(argv[0]))?argv.at(-1):argv.join(' ')):argv
  if(typeof raw!=='string')return
  raw=raw.trim().replace(/\r\n/g,'\n')
  if(!/(?:^|[\s;&|({=])(?:Get-Content|cat|head|tail|type(?=\s+["'.\w]))\b|(?:\breadFile(?:Sync)?\s*\(|\.read_text\s*\(|\]::ReadAll(?:Text|Lines)\s*\()/i.test(raw))return
  if(/\b(?:Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|New-Item|Copy-Item|apply_patch|writeFileSync|writeFile|write_text|unlinkSync|appendFileSync)\b|(?:^|\s)>{1,2}\s*["'$.\w]/i.test(raw))return
  const key=crypto.createHash('sha256').update(String(item.cwd||s.cwd)+'\n'+raw).digest('hex')
  ;(s.reads??=[]).push([ms,key])
}
function bucket(){
  return {sessions:0,turns:0,calls:0,input:0,cached:0,net:0,out:0,reason:0,tool:0,returns:0,visible:0,over:0,excess:0,hints:0,reads:0,repeat:0,media:0,sample:0,carry:0,legacy:0}
}
function period(states,lo,hi,prior=false,newOnly=false){
  const total=bucket(),days=Array.from({length:spec.days},bucket)
  for(const s of states.values()){
    let calls=s.calls.length?s.calls:s.old
    if(!calls.length)continue
    let first=calls[0][0],seen=new Set(),turns=new Set(),daily=days.map(()=>new Set())
    if(newOnly&&first<lo)continue
    for(let c of calls){
      if(c[0]<lo||c[0]>=hi)continue
      const i=Math.floor((c[0]-lo)/day)
      turns.add(c[1]);daily[i].add(c[1])
      for(let a of [total,days[i]]){
        a.calls++;a.input+=c[2];a.cached+=c[3];a.net+=c[2]-c[3];a.out+=c[4];a.reason+=c[5]
        if(!prior&&first<pivot)a.carry++
        if(!s.calls.length)a.legacy++
      }
    }
    if(!turns.size)continue
    total.sessions++;total.turns+=turns.size
    for(const [i,t] of daily.entries())if(t.size){days[i].turns+=t.size;days[i].sessions++}
    for(let x of s.items){
      if(x.ms<lo||x.ms>=hi)continue
      for(let a of [total,days[Math.floor((x.ms-lo)/day)]]){
        a.visible+=x.n
        if(x.cat==='result'){
          a.tool+=x.n;a.returns++
          if(x.n>spec.limit){a.over++;a.excess+=x.n-spec.limit}
          if(x.truncated)a.hints++
        }
        if(x.media||x.cat==='media')a.media+=x.media||1
        if(x.sample)a.sample++
      }
    }
    for(const [ms,key] of s.reads||[]){
      if(ms<lo||ms>=hi)continue
      for(let a of [total,days[Math.floor((ms-lo)/day)]]){
        a.reads++
        if(seen.has(key))a.repeat++
      }
      seen.add(key)
    }
  }
  return {lo,hi,total,days,...(newOnly?{}:{newOnly:period(states,lo,hi,prior,true)})}
}
function build(states,now=Date.now()){
  const until=Math.max(pivot,Math.min(now,end)),elapsed=until-pivot
  const before=period(states,start,pivot,true),after=period(states,pivot,until)
  const matched=until===end?before:period(states,start,start+elapsed,true)
  return {before,after,matched}
}
function save(file,obj){
  fs.mkdirSync(path.dirname(file),{recursive:true})
  const tmp=file+'.'+process.pid+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(obj,null,2)+'\n',{encoding:'utf8',mode:0o600})
  fs.renameSync(tmp,file)
}
function run({read,init,fresh,parentPort}){
  const states=new Map()
  const folder=path.join(__dirname,'data')
  const local=folder&&path.join(folder,spec.id+'.json')
  let snapshot=null,failSave=false,latest=null,lastComputed=0,lastSaved=0,failed=new Set()
  if(local&&fs.existsSync(local)){
    try{
      const obj=JSON.parse(fs.readFileSync(local,'utf8'))
      if(obj.version!==spec.version||obj.pivot!==pivot||obj.before?.lo!==start||obj.before?.hi!==pivot||!obj.before?.newOnly)throw Error()
      snapshot=obj
      parentPort.postMessage({cached:snapshot})
    }catch{failSave=true}
  }
  async function processBatch({files,ok}){
    if(snapshot?.final){
      parentPort.postMessage({data:snapshot,state:'done',need:0,loaded:0})
      return
    }
    let edits=false,errors=0
    const ids=new Set(files.map(f=>f.id))
    for(const id of states.keys())if(!ids.has(id)){states.delete(id);edits=true}
    failed=new Set()
    let loaded=0
    for(let f of files){
      let s=states.get(f.id)
      if(fresh(f,s)){s=init(f.id);s.path=f.p}
      try{
        if(f.size!==s.size){
          await read(s,f)
          states.set(f.id,s);edits=true
        }
        errors+=s.errors
        loaded++
      }catch{states.delete(f.id);failed.add(f.id)}
      if(edits&&loaded%4===0)parentPort.postMessage({loaded,need:files.length})
    }
    const now=Date.now()
    if(edits||!latest||now-lastComputed>15000||now>=end&&!latest.final||latest.incomplete!==(!ok||!!failed.size||errors>0)){
      const raw=build(states,now),incomplete=!ok||!!failed.size||errors>0
      const before=snapshot?.before||raw.before
      const mismatch=JSON.stringify(before)!==JSON.stringify(raw.before)
      const decreased=!!snapshot&&(raw.after.total.calls<snapshot.after.total.calls||raw.after.total.sessions<snapshot.after.total.sessions)
      const final=now>=end&&!incomplete&&!decreased&&!mismatch&&files.length>0
      latest={version:spec.version,pivot,start,end,computed:now,final,before,after:decreased?snapshot.after:raw.after,
        matched:mismatch||decreased?null:raw.matched,baselineAt:snapshot?.baselineAt||now,
        mismatch,decreased,incomplete,errors:errors+failed.size}
      lastComputed=now
      if(local&&!failSave&&!incomplete&&!decreased&&(edits||!snapshot||final||now-lastSaved>60000)){
        try{save(local,latest);snapshot=latest;lastSaved=now}catch{failSave=true}
      }
    }
    if(latest.final)states.clear()
    parentPort.postMessage({data:latest,loaded,need:files.length,state:latest.final?'done':'ready',failSave,transient:!local})
  }
  parentPort.on('message',b=>{processBatch(b).catch(()=>parentPort.postMessage({state:'failed'}))})
}
module.exports={spec,pivot,inside,build,run,capture,start,end}
