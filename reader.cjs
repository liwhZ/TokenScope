'use strict'
const fs=require('node:fs'), path=require('node:path'), zlib=require('node:zlib')
const {parentPort,workerData}=require('node:worker_threads')
const root=workerData.root
const tracking=workerData.mode==='tracking'?require('./tracking.cjs'):null
const isDetail=workerData.mode==='detail'||!!tracking
let encoder
if(isDetail) {
  const b=require('./tokenizer/o200k_base.json')
  encoder=new (require('./tokenizer/tiktoken.cjs').Tiktoken)(b.bpe_ranks,b.special_tokens,b.pat_str)
}
const safe=s=>String(s||'').replace(/(?:data:[^,\s]{1,120};base64,)?[A-Za-z0-9+/=_-]{500,}/g,'[二进制已省略]')
  .replace(/\b(?:sk-[\w-]{12,}|gh[pousr]_[\w-]{16,}|github_pat_[\w-]{12,}|AKIA[A-Z0-9]{16})\b/g,'[已遮盖]')
  .replace(/((?:bearer|password|passwd|api[-_]?key|access[-_]?token|authorization|secret|cookie)["']?\s*[:= ]\s*["']?)[^"'\n,;]{4,}/ig,'$1[已遮盖]')
const one=(s,n=120)=>safe(String(s||'').slice(0,500)).replace(/\s+/g,' ').trim().slice(0,n)
function classify(t) {
  if(/^(?:#\s*AGENTS\.md|<instructions>)/i.test(t))return 'rules'
  if(/^<skill[ >]/i.test(t))return 'skill'
  if(/^<(?:environment_context|app-context|permissions|turn_aborted|system-reminder|agents_instructions|collaboration_mode|local_context)/i.test(t))return 'env'
  return 'user'
}
function parts(v) {
  return (Array.isArray(v)?v:[v]).map(x=>typeof x==='string'?x:(x?.text??(x&&/image|audio|video/.test(x.type)?null:'')))
}
function measure(t) {
  if(!t)return 0
  // Bound the BPE work for pathological long strings, retaining head/middle/tail samples.
  let str=t,ratio=1
  if(t.length>96000) {
    str=t.slice(0,24000)+t.slice(t.length/2-12000,t.length/2+12000)+t.slice(-24000)
    ratio=t.length/str.length
  }
  let sum=0
  for(let i=0;i<str.length;i+=4096)sum+=encoder.encode_ordinary(str.slice(i,i+4096)).length
  return Math.round(sum*ratio)
}
function refsOf(str){
  const refs=new Set()
  for(let m of str.slice(0,50000).replace(/\\\\/g,'/').replace(/\\/g,'/').matchAll(/(?:[\w@~.\-:\u4e00-\u9fff]+\/)*[\w.\-\u4e00-\u9fff]+\.(?:md|txt|ps1|cjs|js|jsx|ts|tsx|mjs|py|toml|yaml|yml|jsonl?|csv|xlsx|docx|pdf|pptx|rs|css|html|vue|sql|xml|sh|java|go|log|png|jpe?g|webp)\b/ig)){
    refs.add(m[0].slice(-200));if(refs.size>=16)break
  }
  return [...refs]
}
function toolInfo(p){
  let raw=p.input??p.arguments??p.action??''
  if(typeof raw!=='string')raw=JSON.stringify(raw,null,2)
  if(p.arguments){try{const o=JSON.parse(raw);raw=typeof o.cmd==='string'?o.cmd:raw}catch{}}
  const names=[...new Set(Array.from(raw.slice(0,50000).matchAll(/\btools\.([\w]+)/g),m=>m[1]))]
  let name=names.slice(0,5).join(' + ')||p.name||p.type
  const refs=refsOf(raw)
  return {name:one(name,130),raw,refs}
}
function event(s,cat,label,t,line,info={}){
  const nt=measure(t), i=s.items.length
  const item={cat,label:one(label,160),n:nt,line,turn:s.turn,at:s.calls.length,epoch:s.epoch,chars:t.length,...info}
  if(t.length>96000)item.sample=true
  s.items.push(item)
  if(tracking){
    item.ms=s.atMs
    item.truncated=cat==='result'&&/\b(?:output truncated|tokens truncated|truncated output|output has been truncated)\b/i.test(t.slice(0,1500))
    if(cat!=='tool')item.label=''
    return i
  }
  const limit=Math.max(0,Math.min(32000,24000000-s.previewBytes))
  const excerpt=t.length>limit?t.slice(0,Math.floor(limit*.75))+'\n… [中间内容省略] …\n'+(limit?t.slice(-Math.floor(limit*.25)):''):t
  s.previews.push(limit?safe(excerpt):'本会话预览已达 2400 万字符上限。请按行号在原始日志查看。')
  s.previewBytes+=excerpt.length
  return i
}
function usage(s,p,ms,legacy=false){
  const u=p.usage
  if(!u)return
  const id=p.response_id
  if(id&&s.seen.has(id))return
  if(id)s.seen.add(id)
  if(p.turn_id)s.turn=p.turn_id
  const turn=s.tids[s.turn]??=Object.keys(s.tids).length
  const rec=[ms,turn,u.input_tokens||0,u.cached_input_tokens||0,u.output_tokens||0,u.reasoning_output_tokens||0,p.model||s.model,u.cache_write_input_tokens??null]
  if(legacy){s.old.push(rec);return}
  if(isDetail){
    for(const idx of s.pending){s.items[idx].at=s.calls.length+1;s.items[idx].generated=s.calls.length}
    s.pending=[]
    s.boundaries.push(s.epoch);s.rids.push(id||'')
  }
  s.calls.push(rec)
  if(p.thread_token_usage)s.report=p.thread_token_usage.total_tokens
}
function handle(s,r){
  const {type,payload:p}=r
  if(!p)return
  const ms=Date.parse(r.timestamp)||0
  if(tracking){
    s.atMs=ms
    if(type==='event_msg'&&p.type==='item_completed'){tracking.capture(s,p.item,ms);return}
    if(type==='response_item'&&!tracking.inside(ms)&&!['function_call','custom_tool_call','local_shell_call'].includes(p.type))return
  }
  if(type==='session_meta'){
    if(p.id&&p.id!==s.id){s.foreign=true;return}
    s.foreign=false;if(p.forked_from_id)s.inherited=true
    s.cwd=String(p.cwd||s.cwd).replace(/^\\\\\?\\/,'')
    if(typeof p.source==='object'&&p.source?.subagent)s.child=true
  } else if(type==='turn_context'||(type==='event_msg'&&p.type==='task_started')){
    if(p.turn_id)s.turn=p.turn_id
    if(p.model)s.model=p.model
    if(s.cwd===''&&p.cwd)s.cwd=p.cwd
  } else if(type==='token_usage_record'){
    if(p.thread_id&&p.thread_id!==s.id){s.inherited=true;return}
    usage(s,p,ms)
  } else if(type==='event_msg'&&p.type==='token_count'&&p.info?.total_token_usage&&!s.calls.length&&!s.foreign){
    const t=p.info.total_token_usage,prev=s.prev
    if(t.total_tokens>prev.total_tokens) {
      const u={}
      for(const k of ['input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens','cache_write_input_tokens'])u[k]=Math.max(0,(t[k]||0)-(prev[k]||0))
      usage(s,{usage:u},ms,true)
      s.prev=t
    }
  } else if(type==='compacted'){
    s.epoch++
    if(isDetail)s.pending=[]
  } else if(type==='response_item'){
    const t=p.type
    if(t==='message'&&p.role==='user'){
      for(const text of parts(p.content)){
        if(text===null){if(isDetail)event(s,'media','图片或媒体','',s.line);continue}
        if(!text)continue
        let cat=classify(text.trim())
        if(cat==='user'&&!s.foreign){
          if(!s.title)s.title=one(text,90)
          if(isDetail&&!s.prompts[s.turn])s.prompts[s.turn]=one(text,100)
        }
        if(isDetail){
          const label=cat==='rules'?'AGENTS.md · 指令':cat==='env'?'运行环境':cat==='skill'?'技能指令':one(text)
          event(s,cat,label,text,s.line)
        }
      }
    }else if(isDetail&&t==='message'&&p.role==='assistant'){
      for(const text of parts(p.content))if(text)s.pending.push(event(s,'reply',one(text),text,s.line))
    }else if(isDetail&&['custom_tool_call','function_call','web_search_call','local_shell_call','image_generation_call'].includes(t)){
      const {name,raw,refs}=toolInfo(p)
      const idx=event(s,'tool',name,raw,s.line,{refs,call:p.call_id||p.id,method:p.name||t})
      s.pending.push(idx)
      if(p.call_id)s.tools.set(p.call_id,idx)
    }else if(isDetail&&/call_output$/.test(t)){
      const idx=s.tools.get(p.call_id),src=s.items[idx]
      const all=parts(p.output),txt=all.filter(Boolean).join('\n')
      let cat='result'
      if(src){
        const names=src.refs||[]
        if(names.length&&names.every(n=>/SKILL\.md$/i.test(n)))cat='skill'
        if(names.length&&names.every(n=>/AGENTS\.md$/i.test(n)))cat='rules'
        if(/web__run|web_search/.test(src.label))cat='web'
      }
      const res=event(s,cat,src?.label||'工具返回',txt,s.line,{parent:idx,media:all.filter(v=>v===null).length})
      if(src)src.result=res
    }
  }
}
async function read(s,f){
  const compressed=f.p.endsWith('.zst')
  if(!f.size)return
  const base=s.pos
  const file=fs.createReadStream(f.p,{start:base,end:f.size-1,highWaterMark:512*1024})
  const stream=compressed?file.pipe(zlib.createZstdDecompress({chunkSize:256*1024})):file
  if(compressed)file.on('error',err=>stream.destroy(err))
  let tail=[],bytes=0
  function line(buf){
    s.line++
    if(!buf.length)return
    const h=buf.subarray(0,300).toString()
    if(!/"type"\s*:\s*"(session_meta|token_usage_record|turn_context|compacted|event_msg|response_item)"/.test(h))return
    if(h.includes('"event_msg"')&&!/task_started|token_count/.test(h)&&!(tracking&&h.includes('item_completed')))return
    if(h.includes('"response_item"')&&(!isDetail&&s.title||isDetail&&/^(?:.*?"payload":\{"type":"reasoning")/.test(h)))return
    if(!isDetail&&h.includes('"response_item"')&&!h.includes('"user"'))return
    let r
    try{r=JSON.parse(buf.toString('utf8'))}catch{s.errors++;return}
    handle(s,r)
  }
  for await(const chunk of stream){
    let from=0,i
    while((i=chunk.indexOf(10,from))>=0){
      const buf=chunk.subarray(from,i)
      if(tail.length){tail.push(buf);line(Buffer.concat(tail));tail=[]}else line(buf)
      s.pos=base+bytes+i+1
      from=i+1
    }
    if(from<chunk.length)tail.push(chunk.subarray(from))
    bytes+=chunk.length
  }
  if(tail.length) {
    const b=Buffer.concat(tail)
    try{JSON.parse(b.toString());line(b);s.pos=base+bytes}catch{if(compressed)s.errors++}
  }
  if(compressed)s.pos=f.size
  s.size=f.size;s.time=f.time
}
function init(id){
  return {id,model:'',title:'',cwd:'',pos:0,line:0,errors:0,report:null,turn:'default',tids:Object.create(null),seen:new Set(),prev:{total_tokens:0},epoch:0,calls:[],old:[],
    ...(isDetail?{items:[],tools:new Map(),prompts:{},boundaries:[],rids:[],previews:[],previewBytes:0,pending:[]}:{})}
}
function output(s){
  const legacy=!s.calls.length&&s.old.length>0
  const data={id:s.id,cwd:s.cwd,title:s.title,child:s.child,calls:legacy?s.old:s.calls,legacy,report:s.report,errors:s.errors,epochs:s.epoch,inherited:!!s.inherited,rev:s.size+'-'+s.time}
  if(isDetail){
    const keys=Object.keys(s.tids)
    for(let j=s.items.length-1;j>=0;j--){
      const item=s.items[j]
      if(typeof item.turn==='string')item.turn=s.tids[item.turn]??-1
      if(item.turn<0&&s.calls[item.at])item.turn=s.calls[item.at][1]
    }
    Object.assign(data,{items:s.items,prompts:keys.map(x=>s.prompts[x]||''),boundaries:s.boundaries,turnIds:keys,rids:s.rids})
  }
  return data
}
function fresh(f,s){return !s||f.size<s.size||f.size===s.size&&f.time!==s.time||f.p.endsWith('.zst')&&f.size!==s.size||s.path!==f.p}
let active,queue=Promise.resolve()
if(tracking){
  tracking.run({read,init,fresh,parentPort})
}else if(isDetail){
  parentPort.on('message',m=>{
    queue=queue.then(async()=>{
      const f=m.f
      if(active?.id!==f.id||fresh(f,active)){active=init(f.id);active.path=f.p}
      if(active.size!==f.size)await read(active,f)
      const data=m.idx==null?output(active):{text:active.previews[m.idx]??''}
      parentPort.postMessage({qid:m.qid,data})
    }).catch(()=>{active=null;parentPort.postMessage({qid:m.qid,error:true})})
  })
}else{
  const states=new Map()
  async function tick(){
    const files=new Map()
    for(const dir of ['sessions','archived_sessions']){
      let base=path.join(root,dir)
      if(!fs.existsSync(base))continue
      const walk=d=>{
        for(const item of fs.readdirSync(d,{withFileTypes:true})){
          const p=path.join(d,item.name)
          if(item.isDirectory()){walk(p);continue}
          let m=item.name.match(/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.jsonl(\.zst)?$/i)
          if(!m||!item.isFile())continue
          const id=m[1],st=fs.statSync(p,{throwIfNoEntry:false})
          if(!st||files.has(id)&&m[2])continue
          files.set(id,{p,id,size:st.size,time:Math.floor(st.mtimeMs),archive:dir==='archived_sessions'})
        }
      }
      walk(base)
    }
    const changes=[...files.values()].filter(f=>{let s=states.get(f.id);return !s||s.size!==f.size||s.time!==f.time||s.path!==f.p}).sort((a,b)=>b.time-a.time)
    const removed=[...states.keys()].filter(id=>!files.has(id))
    removed.forEach(id=>states.delete(id))
    parentPort.postMessage({total:files.size,removed})
    for(const f of changes){
      let s=states.get(f.id)
      if(fresh(f,s)){s=init(f.id);s.path=f.p}
      try{
        await read(s,f)
        states.set(f.id,s)
        parentPort.postMessage({f,data:output(s)})
      }catch{states.delete(f.id);parentPort.postMessage({failed:f.id})}
    }
    parentPort.postMessage({done:true})
  }
  async function loop(){try{await tick()}catch{parentPort.postMessage({scanError:true})}finally{setTimeout(loop,1800)}}
  loop()
}
