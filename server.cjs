'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {Worker}=require('node:worker_threads')
const root=path.join(process.env.USERPROFILE||os.homedir(),'.codex')
if(process.platform!=='win32')throw Error('TokenScope supports Windows only.')
const port=Number(process.env.TOKENSCOPE_PORT||49231),host='127.0.0.1:'+port
const base='http://'+host
const map=new Map(),bad=new Set(),requests=new Map()
let seq=Date.now(),total=0,done=0,lastError=false,qid=0,detail,index
let titles=new Map(),dbTime=0
function names(){
  if(Date.now()-dbTime<6000)return
  dbTime=Date.now()
  const add=(id,t)=>{if(t)titles.set(id,String(t).replace(/\s+/g,' ').trim().slice(0,110).replace(/sk-[\w-]{10,}|gh[pousr]_[\w-]{12,}/g,'[已遮盖]'))}
  try{for(let row of fs.readFileSync(path.join(root,'session_index.jsonl'),'utf8').split('\n'))if(row){const d=JSON.parse(row);add(d.id,d.thread_name)}}catch{}
  let db
  try{
    const file=fs.readdirSync(root).filter(n=>/^state_\d+\.sqlite$/.test(n)).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}))[0]
    if(file){
      db=new (require('node:sqlite').DatabaseSync)(path.join(root,file),{readOnly:true})
      for(let row of db.prepare('select id,name,title from threads').all())add(row.id,row.name||titles.get(row.id)||row.title)
    }
  }catch{}finally{db?.close()}
  for(let [id,v] of map){let t=titles.get(id);if(t&&v.data.title!==t){v.data.title=t;v.seq=++seq}}
}
const experiments=require('./experiments.cjs')
let list=[],invalidSettings=false
try{list=experiments.load()}catch{invalidSettings=true}
function initial(){return {spec:list[0]||null,list,state:invalidSettings?'invalid':list.length?'starting':'idle',need:0,loaded:0}}
let tracker=null,trackingBusy=false,report=initial()
async function configure(req,res,send){
  if(req.headers.origin!==base||req.headers['x-tokenscope']!=='local'||req.headers['content-type']!=='application/json')return send({},403)
  if(invalidSettings)return send({},409)
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req){
    body+=chunk
    if(body.length>1024)return send({},413)
  }
  try{list=experiments.activate(list,JSON.parse(body))}
  catch(e){return send({},e instanceof RangeError||e instanceof SyntaxError?400:500)}
  if(tracker){tracker.removeAllListeners('message');tracker.terminate()}
  tracker=null;trackingBusy=false;report=initial()
  if(done)syncMonitor()
  return send(report)
}
function syncMonitor(){
  if(!list.length||trackingBusy||report.state==='done')return
  if(!tracker){
    const current=tracker=new Worker(path.join(__dirname,'reader.cjs'),{workerData:{mode:'tracking',root,spec:list[0]}})
    tracker.on('message',m=>{
      if(m.cached){report.data=m.cached;return}
      if(m.state)trackingBusy=false
      Object.assign(report,m)
    })
    tracker.on('error',()=>{if(current===tracker){tracker=null;trackingBusy=false;report.state='failed'}})
  }
  const t=Date.parse(list[0].changed)
  const files=[...map.values()].filter(x=>x.data.calls.some(c=>c[0]>=t-experiments.week&&c[0]<t+experiments.week)).map(x=>x.f)
  trackingBusy=true;report.need=files.length
  tracker.postMessage({files,ok:!lastError&&!bad.size&&map.size===total})
}
function boot(){
  index=new Worker(path.join(__dirname,'reader.cjs'),{workerData:{mode:'index',root}})
  index.on('message',m=>{
    if(m.removed){total=m.total;for(const id of m.removed){bad.delete(id);map.delete(id);seq++}for(const id of bad)if(!map.has(id))bad.delete(id);names()}
    if(m.failed)bad.add(m.failed)
    if(m.f){
      const {data,f}=m
      if(titles.has(f.id))data.title=titles.get(f.id)
      data.compressed=f.p.endsWith('.zst');data.archived=f.archive
      map.set(f.id,{f,data,seq:++seq});bad.delete(f.id)
    }
    if(m.done){done=Date.now();lastError=false;syncMonitor()}
    if(m.scanError)lastError=true
  })
  index.on('error',()=>{lastError=true;setTimeout(boot,4000)})
}
function readDetail(f,idx){
  if(!detail){
    detail=new Worker(path.join(__dirname,'reader.cjs'),{workerData:{mode:'detail',root}})
    detail.on('message',m=>{requests.get(m.qid)?.(m.data);requests.delete(m.qid)})
    detail.on('error',()=>{for(let fn of requests.values())fn();requests.clear();detail=null})
  }
  return new Promise(resolve=>{
    requests.set(++qid,resolve)
    detail.postMessage({f,idx,qid})
  })
}
function browser(){
  if(process.platform==='win32')require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler',base],{windowsHide:true,stdio:'ignore',detached:true}).unref()
}
const routes={'/monitor.js':['monitor.js','text/javascript'],'/monitor.css':['monitor.css','text/css'],'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/logo.svg':['logo.svg','image/svg+xml']}
const server=http.createServer(async(req,res)=>{
  const send=(d,code=200,mime='application/json')=>{res.writeHead(code,{'Content-Type':mime+'; charset=utf-8'});res.end(typeof d==='string'||Buffer.isBuffer(d)?d:JSON.stringify(d))}
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==base||!['GET','POST'].includes(req.method))return send({},403)
  try{
    const url=new URL(req.url,base),params=url.searchParams,r=url.pathname
    if(req.method==='POST'){
      if(r==='/api/experiment')return await configure(req,res,send)
      if(!req.headers.origin&&r==='/api/stop'&&req.headers['x-tokenscope']==='local'&&req.headers['x-tokenscope-process']===String(process.pid)){
        send({ok:true});setTimeout(()=>process.exit(0),100);return
      }
      return send({},403)
    }
    if(Object.hasOwn(routes,r))return send(fs.readFileSync(path.join(__dirname,'web',routes[r][0])),200,routes[r][1])
    if(req.headers['x-tokenscope']!=='local'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return send({},403)
    if(r==='/api/ping')return send({app:'TokenScope',pid:process.pid,dir:__dirname})
    if(r==='/api/monitor')return send(report)
    if(r==='/api/index'){
      let since=Number(params.get('since'))||0
      if(since>seq)since=0
      return send({seq,total,done,failed:bad.size,lastError,ids:[...map.keys()],updates:[...map.values()].filter(v=>v.seq>since).map(v=>v.data)})
    }
    const v=map.get(params.get('id'))
    if(!v)return send({},404)
    if(r==='/api/detail'||r==='/api/preview'){
      const idx=r==='/api/preview'?Number(params.get('idx')):null
      if(idx!==null&&(!Number.isInteger(idx)||idx<0))return send({},400)
      const data=await readDetail(v.f,idx)
      if(!data)return send({},500)
      if(idx===null)Object.assign(data,{title:v.data.title,log:v.f.p,compressed:v.data.compressed})
      return send(data)
    }
    return send({},404)
  }catch{return send({},500)}
})
server.on('error',async e=>{
  if(e.code==='EADDRINUSE'){
    try{const d=await (await fetch(base+'/api/ping',{headers:{'x-tokenscope':'local'},redirect:'error',signal:AbortSignal.timeout(1600)})).json()
      if(d.app==='TokenScope'&&d.dir===__dirname){if(process.argv.includes('--open'))browser();return}
    }catch{}
  }
  console.error('Port unavailable. Set TOKENSCOPE_PORT to a different number.');process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{
  console.log('TokenScope  '+base+'\nKeep this window open. Press Ctrl+C to stop.')
  boot()
  if(process.argv.includes('--open'))browser()
})
