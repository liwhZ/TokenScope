
'use strict'
const $=s=>document.querySelector(s)
const paths={
  home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 3v-3H3V6a2 2 0 0 1 2-2ZM7 9h10M7 13h6',
  folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 11h18',
  compare:'M3 7h16m-4-4 4 4-4 4M21 17H5m4-4-4 4 4 4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.83c-.8.34-1 1-1 2.17M12 17h.01',
  up:'M12 20V4m-7 7 7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',arrow:'m9 6 6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',
  export:'M12 3v12m-4-4 4 4 4-4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  database:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  bolt:'M13 2 4 14h7l-1 8 10-13h-8z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15.5 15.5 21 21',
  x:'M6 6l12 12M6 18 18 6',menu:'M3 6h18M3 12h18M3 18h18',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  hide:'M3 3l18 18M8 5q8-3 14 7l-3 4M4 8l-2 4q5 9 14 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  chart:'M4 19v-5m5 5V8m6 11V4m5 15V9',copy:'M9 9h12v12H9zM15 5V3H3v12h2',
  pulse:'M2 12h5l3-9 4 18 3-9h5',filter:'M3 5h18l-7 8v6l-4 2v-8z',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h5',
  code:'M7 6l-5 6 5 6m10-12 5 6-5 6M14 4l-4 16',chev:'m6 9 6 6 6-6',
  sort:'m8 20 0-16-4 4m12-4v16l4-4'
}
const ico=(n,z=17)=>`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`
const E=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const N=n=>Math.round(n||0).toLocaleString('en-US')
function K(n,dp=2){
  const u=Math.abs(n)>=1e9?1e9:Math.abs(n)>=1e6?1e6:Math.abs(n)>=1e3?1e3:1
  return u===1?N(n):Number((n/u).toFixed(dp))+({1000:'K',1000000:'M',1000000000:'B'})[u]
}
const P=(n,d)=>!d?'—':n&&n/d<.0005?'<0.1%':(n/d*100).toFixed(1)+'%'
const pad=n=>('0'+n).slice(-2)
const day=t=>{let d=new Date(t);return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
const time=t=>new Date(t).toTimeString().slice(0,8)
const stamp=t=>t?day(t).slice(5).replace('-','/')+' '+time(t):'—'
const C=['#535bea','#14b7a1','#ffab42','#9172ea','#4095eb','#dc7290','#71b947','#a2acbf','#7484ba','#36b7d4']
const cats={result:'工具返回',user:'用户输入',rules:'AGENTS.md',skill:'技能文本',web:'网页返回',env:'环境信息',tool:'工具参数',reply:'助手回复',media:'多媒体',other:'未归因'}
const color=k=>C[Object.keys(cats).indexOf(k)]||C[7]
const navs={home:['用量概览','home'],list:['会话明细','list'],projects:['项目统计','folder'],compare:['配置对比','compare'],monitor:['优化跟踪','pulse']}
const M=new Map()
let target=location.hash.slice(1),seq=0,status={},connected=true,refreshing=false,detail=null,busy='',errorMsg='',pending=false,askPreview=0
const S={page:'home',period:7,project:'',q:'',sort:'last',dir:-1,pageNo:0,private:localStorage.getItem('private')==='1',unit:'total',id:'',tab:'turns',scope:-1,call:-1,order:'size',kind:'',filter:'',offset:0,sourceMode:'new',a:'',b:'',mode:'session',split:day(Date.now()-3*86400000),model:'',redraw:false}
const api=async s=>{let r=await fetch('/api/'+s,{headers:{'X-TokenScope':'local'}});if(!r.ok)throw Error(r.status);return r.json()}
let toastTime
function toast(s){$('#toast').hidden=false;$('#toast').textContent=s;clearTimeout(toastTime);toastTime=setTimeout(()=>$('#toast').hidden=true,2700)}
const btn=(a,i,title,v='',cls='icon')=>`<button class="${cls}" data-a="${a}" data-v="${E(v)}" title="${E(title)}" aria-label="${E(title)}">${ico(i)}</button>`
const act=(a,t,v='',cls='')=>`<button class="${cls}" data-a="${a}" data-v="${E(v)}">${t}</button>`
const seg=(a,arr,selected)=>`<div class="seg">${arr.map(([v,t])=>act(a,t,v,String(v)===String(selected)?'selected':'')).join('')}</div>`
const options=(opts,v)=>opts.map(([val,label])=>`<option value="${E(val)}" ${String(v)===String(val)?'selected':''}>${E(label)}</option>`).join('')
const select=(t,arr,v,cl='')=>`<select aria-label="${E(t)}" data-select="${t}" class="${cl}">${options(arr,v)}</select>`
const dot=c=>`<i class="dot" style="background:${c}"></i>`
const empty=t=>`<div class="empty">${ico('database',25)}<span>${E(t)}</span></div>`
const sum=calls=>{
  let input=0,cached=0,out=0,reason=0,first=Infinity,last=0,turns=new Set()
  for(const c of calls){input+=c[2];cached+=c[3];out+=c[4];reason+=c[5];turns.add(c[1]);first=Math.min(c[0],first);last=Math.max(c[0],last)}
  const write=calls.length&&calls.every(c=>c[7]!=null)?calls.reduce((a,c)=>a+c[7],0):null
  return {input,cached,out,reason,write,total:input+out,net:input-cached,rate:cached/(input||1),count:calls.length,turns:turns.size,last,first:first===Infinity?0:first}
}
function aggregate(rows){
  const a=sum(rows.flatMap(v=>v.rows))
  a.turns=rows.reduce((n,x)=>n+x.turns,0);a.sessions=rows.length
  return a
}
function pname(cwd){
  const name=cwd?.split(/[\\/]/).filter(Boolean).pop()||'未分类'
  return S.private?'项目 '+(Math.abs([...String(cwd)].reduce((a,b)=>a*31+b.charCodeAt(0)|0,0))%10000).toString().padStart(4,'0'):name
}
const title=x=>S.private?'会话 · '+x.id.slice(-8):x.title||(x.child?'子代理任务 ':'未命名会话 ')+x.id.slice(-6)
const fullRows=()=>Array.from(M.values(),s=>({...s,...s.stats,rows:s.calls}))
function since(){
  const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-S.period+1)
  return S.period?+d:0
}
function sliced(){
  const cutoff=since()
  return fullRows().filter(x=>!S.project||x.cwd===S.project).map(x=>{
    const rows=x.calls.filter(c=>c[0]>=cutoff&&(!S.model||c[6]===S.model))
    return {...x,...sum(rows),rows}
  }).filter(x=>x.count||!cutoff&&!S.model)
}
function showStatus(){
  const node=$('#connection')
  if(node)node.innerHTML=`<span class="live ${!connected||status.lastError?'bad':''}"><b></b>${!connected?'连接中断':status.lastError?'扫描失败':status.total>M.size+(status.failed||0)?'索引中':'实时更新'}</span><small>${connected?time(Date.now()):'自动重连'}</small>`
  const footer=$('#local')
  if(footer)footer.innerHTML=`${ico('database',17)}<div><strong>本地日志</strong><small>${M.size} / ${status.total||0} 个会话</small></div>`
  const n=$('#notice')
  const alerts=[]
  if(!connected)alerts.push('本机服务暂时无法连接，正在重试。')
  if(status.lastError)alerts.push('无法扫描日志目录，请检查本地访问权限。')
  if(status.failed)alerts.push(status.failed+' 份日志暂时读取失败，统计可能不完整。')
  if(status.total>M.size+(status.failed||0))alerts.push('正在建立本地索引，已读取 '+M.size+' / '+status.total+' 份日志。')
  if(status.done&&!status.total)alerts.push('未找到会话日志，请检查 Windows 默认目录 %USERPROFILE%\\.codex 下的 sessions 目录。')
  if(busy&&detail&&S.page==='detail')alerts.push('正在更新会话分析…')
  n.innerHTML=alerts.map(a=>`<div class="notice">${a}</div>`).join('')
}
function renderNav(){
  const recent=[...new Set(fullRows().sort((a,b)=>b.last-a.last).map(x=>x.cwd).filter(Boolean))].slice(0,4)
  $('#nav').innerHTML=`<div class="brand"><img src="/logo.svg" width="35" alt="">TokenScope</div>
  <div class="navlabel">工作台</div><nav>${Object.entries(navs).map(([k,[t,i]])=>act('go',ico(i,18)+t,k,(S.page===k||S.page==='detail'&&k==='list')?'current':'')).join('')}</nav>
  <div class="navgroup"><div class="navlabel">最近项目</div><nav>${recent.map((x,i)=>act('project',`<i class="square" style="background:${C[[0,1,2,3][i]]}"></i><span title="${E(S.private?'':x)}">${E(pname(x))}</span>`,x,S.project===x?'current':'')).join('')}</nav></div>
  <footer>${act('help',ico('help')+' 统计说明')}<div id="local"></div></footer>`
}
function head(){
  const d=S.page==='detail',cmp=S.page==='compare'||S.page==='monitor'
  $('#header').innerHTML=`<div class="hleft">${btn('menu','menu','导航','','icon mobile')}${d?btn('back','back','返回列表'):''}<h1>${d?'会话分析':navs[S.page][0]}</h1><div id="connection"></div></div>
    <div class="hright">${d||cmp?'':seg('period',[[1,'今天'],[7,'近 7 天'],[30,'近 30 天'],[0,'全部']],S.period)}
    ${btn('refresh','refresh','立即刷新')}${btn('privacy',S.private?'hide':'eye',S.private?'显示名称及内容':'隐藏名称及内容')}${cmp?'':act('export',ico('export',16)+'<span>导出 CSV</span>','','outline')}</div>`
}
function trendData(rows){
  let start=since()||Math.min(Date.now(),...rows.map(x=>x.first).filter(Boolean)),hour=S.period===1
  const dates=new Map(),d=new Date(start)
  d.setMinutes(0,0,0);if(!hour)d.setHours(0)
  for(let i=0;i<3660&&d<=new Date();i++){
    let key=hour?time(d).slice(0,2)+':00':day(d)
    dates.set(key,[]);if(hour)d.setHours(d.getHours()+1);else d.setDate(d.getDate()+1)
  }
  for(const r of rows)for(const c of r.rows){
    const key=hour?time(c[0]).slice(0,2)+':00':day(c[0]);dates.get(key)?.push(c)
  }
  return [...dates].map(([k,v])=>({label:hour?k:k.slice(5).replace('-','/'),long:k,...sum(v)}))
}
function linePath(vals,w,h,top=0,left=0,max=Math.max(1,...vals),smooth=true){
  let pts=vals.map((v,i)=>[left+(vals.length===1?.5:i/(vals.length-1))*w,top+h-v/max*h])
  let path=''
  for(let i=0;i<pts.length;i++){
    let [x,y]=pts[i],pr=pts[i-1]
    if(!i)path+=`M${x},${y}`
    else if(smooth){let mid=(pr[0]+x)/2;path+=` C${mid},${pr[1]} ${mid},${y} ${x},${y}`}
    else path+=` L${x},${y}`
  }
  return path
}
function spark(series,c,k){
  const p=linePath(series,94,30,3,1,Math.max(...series,.001),series.length<18)
  return `<svg class="spark" viewBox="0 0 96 37"><defs><linearGradient id="sp${k}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".21"/><stop offset="1" stop-color="${c}" stop-opacity=".01"/></linearGradient></defs>
  <path d="${p} L95,37H1Z" fill="url(#sp${k})"/><path d="${p}" stroke="${c}" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>`
}
function metrics(t,series){
  const cards=[['input','输入 Token','down',C[0],'未缓存',t.net],['out','输出 Token','up',C[1],'含推理',t.reason],['rate','缓存命中率','database',C[2],'已缓存',t.cached],['count','模型调用','bolt',C[3],'提问轮次',t.turns]]
  return `<div class="metrics">${cards.map(([k,text,i,c,desc,n])=>`<article class="card metric" style="--c:${c}">
    <div class="label"><span class="box">${ico(i,16)}</span>${text}</div>
    <div class="metricvalue" title="${k==='rate'?P(t.cached,t.input):N(t[k])}">${k==='rate'?P(t.cached,t.input):k==='count'?N(t[k]):K(t[k])}</div>
    <small title="${N(n)}">${desc} <b>${k==='count'?N(n):K(n)}</b></small>
    ${series.length>1?spark(series.map(x=>x[k]),c,k):''}
  </article>`).join('')}</div>`
}
let graphPoints=[]
function graph(data,isCall=false){
  graphPoints=data
  if(!data.length)return empty('暂无调用记录')
  const w=640,h=205,l=53,r=isCall?18:51,b=27,top=12,iw=w-l-r,ih=h-b-top
  const vals=data.map(d=>S.unit==='net'?d.net:d.input),outs=data.map(d=>d.out)
  function ceiling(a){const m=Math.max(1,...a),e=10**Math.floor(Math.log10(m));return Math.ceil(m/e*2)*e/2}
  const max=ceiling(vals),mx2=ceiling(outs),count=data.length
  const x=i=>l+iw*(count===1?.5:i/(count-1))
  let g=''
  for(let i=0;i<=4;i++){
    const y=top+ih*i/4
    g+=`<line x1="${l}" x2="${w-r}" y1="${y}" y2="${y}" stroke="#e7ebf2" stroke-dasharray="${i===4?'0':'4 4'}"/><text x="${l-10}" y="${y+4}" text-anchor="end">${K(max*(4-i)/4,1)}</text>`
    if(!isCall)g+=`<text x="${w-r+10}" y="${y+4}">${K(mx2*(4-i)/4,1)}</text>`
  }
  let ticks=Math.min(7,count)
  for(let j=0;j<ticks;j++){
    const i=Math.round(j*(count-1)/Math.max(ticks-1,1))
    g+=`<text x="${x(i)}" y="${h-4}" text-anchor="middle">${E(data[i].label)}</text>`
  }
  function plot(values,max,c,k,fill){
    const path=linePath(values,iw,ih,top,l,max,!isCall&&count<16)
    if(fill)g+=`<defs><linearGradient id="fill${k}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity=".015"/></linearGradient></defs><path d="${path} L${w-r},${h-b} H${l}Z" fill="url(#fill${k})"/>`
    g+=`<path d="${path}" fill="none" stroke="${c}" stroke-width="${count>100?1.4:2.5}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`
    if(count<21)g+=values.map((v,i)=>`<circle cx="${x(i)}" cy="${top+ih-v/max*ih}" r="3.4" stroke="${c}" fill="white" stroke-width="2"/>`).join('')
  }
  plot(vals,max,C[0],1,true);if(!isCall)plot(outs,mx2,C[1],2,false)
  if(isCall&&S.call>=0&&data.some(x=>x.idx===S.call)){
    const i=data.findIndex(x=>x.idx===S.call)
    g+=`<line x1="${x(i)}" x2="${x(i)}" y1="8" y2="${h-b}" stroke="${C[0]}" stroke-dasharray="4 3"/><circle cx="${x(i)}" cy="${top+ih-vals[i]/max*ih}" r="4" fill="${C[0]}"/>`
  }
  return `<svg class="graph" id="graph" data-w="${iw}" data-click="${isCall?1:0}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="${isCall?'逐次输入变化':'输入输出用量趋势'}">${g}<line id="cursor" y1="${top}" y2="${h-b}" stroke="#a6aec8" stroke-dasharray="3 3" opacity="0"/></svg>`
}
function donut(t){
  const pieces=[['缓存输入',t.cached,C[0]],['未缓存输入',t.net,C[1]],['模型输出',t.out,C[2]]]
  let a=0
  return `<article class="card dist"><div class="cardhead"><h2>Token 构成</h2>${btn('help','help','查看统计口径','','quiet')}</div>
    <div class="donutrow"><div class="ring">
    <svg viewBox="0 0 120 120"><circle fill="none" stroke="#f0f2f6" cx="60" cy="60" r="51" stroke-width="13"/>
    ${pieces.map(([label,v,c])=>{const b=v/(t.total||1)*100,offset=a;a+=b
    return `<circle fill="none" stroke="${c}" stroke-width="13" cx="60" cy="60" r="51" transform="rotate(-90 60 60)" pathLength="100" stroke-dasharray="${Math.max(0,b-Math.min(.34,b*.16))} 100" stroke-dashoffset="${-offset}"><title>${label} ${N(v)}</title></circle>`}).join('')}</svg>
    <div title="${N(t.total)}"><strong>${K(t.total)}</strong><small>总 Token</small></div></div>
    <div class="pieces">${pieces.map(([label,v,c])=>`<div title="${N(v)}">${dot(c)}<span>${label}</span><b>${K(v)}</b><em>${P(v,t.total)}</em></div>`).join('')}</div></div></article>`
}

function search(key,value,placeholder){
  return `<label class="search">${ico('search',16)}<input id="${key}" type="search" value="${E(value)}" placeholder="${placeholder}" aria-label="${placeholder}"></label>`
}
function table(head,body,cls=''){
  return `<div class="scroll"><table class="${cls}"><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`
}
function pagination(n,key,limit=12){
  const count=Math.ceil(n/limit),page=Math.min(S[key],Math.max(0,count-1))
  if(count<2)return ''
  return `<div class="pages">共 ${N(n)} 项 ${act(key,'上一页',Math.max(page-1,0))}<b>${page+1} / ${count}</b>${act(key,'下一页',Math.min(count-1,page+1))}</div>`
}
function slicePage(arr,key,limit=12){
  const offset=Math.min(S[key],Math.max(0,Math.ceil(arr.length/limit)-1))*limit
  return arr.slice(offset,offset+limit)
}
function filtered(rows){
  const q=S.q.toLowerCase().trim()
  return rows.filter(x=>[title(x),pname(x.cwd),x.id,S.private?'':x.cwd].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>(a[S.sort]-b[S.sort])*S.dir)
}
function renderSessions(rows,home=false){
  const ar=filtered(rows)
  const projects=[...new Set(fullRows().map(x=>x.cwd).filter(Boolean))].sort((a,b)=>pname(a).localeCompare(pname(b)))
  const models=[...new Set(fullRows().flatMap(x=>x.calls.map(c=>c[6])).filter(Boolean))]
  const sortH=(k,t)=>act('sort',t+ico(S.sort===k?(S.dir<0?'down':'up'):'sort',12),k)
  return `<article class="card tablecard"><div class="cardhead"><h2>${home?'最近会话':'会话列表'} <span class="badge">${ar.length}</span></h2><div class="tools">
  ${search('q',S.q,'搜索会话、项目或 ID')}
  ${select('项目',[['','全部项目'],...projects.map(x=>[x,pname(x)])],S.project)}
  ${home?act('go','查看全部 '+ico('arrow',14),'list','link'):select('模型',[['','全部模型'],...models.map(x=>[x,x])],S.model)}</div></div>
  ${!ar.length?empty(status.total>M.size?'正在读取本机日志…':'没有匹配的会话'):table(['会话 / 项目',sortH('input','输入'),...(home?[]:[sortH('cached','缓存输入'),sortH('net','未缓存')]),sortH('out','输出'),...(home?[]:[sortH('reason','推理')]),sortH('rate','缓存命中率'),sortH('count','调用'),sortH('last','最近活动'),''],
    (home?ar.slice(0,6):slicePage(ar,'pageNo',18)).map(x=>`<tr tabindex="0" data-a="open" data-v="${x.id}">
      <td><div class="sessionname"><span class="box">${ico(x.child?'code':'list',17)}</span><div><strong title="${E(title(x))}">${E(title(x))}</strong><small>${x.child?'子代理 · ':''}${E(pname(x.cwd))}${x.archived?' · 已归档':''}${x.legacy?' · 旧版':''}${!x.count?' · 无记录':''}</small></div></div></td>
      ${['input',...(home?[]:['cached','net']),'out',...(home?[]:['reason'])].map(k=>`<td title="${N(x[k])}">${x.count?home?K(x[k]):N(x[k]):'—'}</td>`).join('')}
      <td><div class="rate"><i><b style="width:${100*x.rate}%"></b></i>${P(x.cached,x.input)}</div></td><td>${N(x.count)}</td><td class="muted">${stamp(x.last).slice(0,-3)}</td><td>${ico('arrow',14)}</td></tr>`).join(''),'sessions')}
      ${home?'':pagination(ar.length,'pageNo',18)}</article>`
}
function overview(rows){
  const t=aggregate(rows),series=trendData(rows)
  return `${metrics(t,series)}<section class="twocol"><article class="card chartcard"><div class="cardhead"><h2>用量趋势</h2>${seg('unit',[['total','全部输入'],['net','未缓存']],S.unit)}</div>
    <div class="legend">${dot(C[0])}${S.unit==='net'?'未缓存输入':'输入'} · 左轴 ${dot(C[1])}输出 · 右轴</div>
    ${graph(series)}</article>${donut(t)}</section>${renderSessions(rows,true)}`
}
function projects(rows){
  const d=Object.groupBy(rows,x=>x.cwd)
  let ar=Object.entries(d).map(([cwd,g])=>({cwd,...aggregate(g)})).sort((a,b)=>b.input-a.input)
  const total=aggregate(rows).input
  return `<article class="card tablecard"><div class="cardhead"><h2>项目用量 <span class="badge">${ar.length}</span></h2><small>按输入量排序 · 点击项目查看会话</small></div>
  ${ar.length?table(['项目目录','会话','提问轮次','模型调用','输入','输入占比','未缓存','输出','缓存命中率'],slicePage(ar,'pageNo',18).map(x=>`<tr tabindex="0" data-a="project" data-v="${E(x.cwd)}"><td><div class="sessionname"><span class="box">${ico('folder')}</span><div><strong>${E(pname(x.cwd))}</strong><small title="${E(S.private?'':x.cwd)}">${E(S.private?'':x.cwd)}</small></div></div></td>
  <td>${x.sessions}</td><td>${x.turns}</td><td>${N(x.count)}</td><td>${N(x.input)}</td><td>${P(x.input,total)}</td><td>${N(x.net)}</td><td>${N(x.out)}</td><td>${P(x.cached,x.input)}</td></tr>`).join('')):empty('当前时间内没有项目')}
  ${pagination(ar.length,'pageNo',18)}</article>`
}
function compare(){
  const ar=fullRows().filter(x=>x.count).sort((a,b)=>b.last-a.last)
  if(!ar.length)return empty('等待会话记录')
  if(!M.has(S.b))S.b=ar[0].id
  if(!M.has(S.a))S.a=ar[1]?.id||ar[0].id
  let a,b,controls
  if(S.mode==='session'){
    let opt=ar.map(x=>[x.id,stamp(x.last).slice(0,11)+' · '+title(x)])
    controls=['a','b'].map((k,i)=>`<label>${i?'B　调整后':'A　调整前'}${select(k,opt,S[k])}</label>`).join('')
    a=ar.find(x=>x.id===S.a);b=ar.find(x=>x.id===S.b)
  }else{
    let split=+new Date(S.split+'T00:00:00')
    function range(l,h){return aggregate(ar.filter(x=>!S.project||x.cwd===S.project).map(x=>{const rows=x.calls.filter(c=>c[0]>=l&&c[0]<h);return {rows,...sum(rows)}}).filter(x=>x.rows.length))}
    a=range(split-7*864e5,split);b=range(split,split+7*864e5)
    controls=`<label>配置变更日期<input type="date" id="split" value="${S.split}"></label><label>项目范围${select('对比项目',[['','全部项目'],...[...new Set(ar.map(x=>x.cwd))].map(v=>[v,pname(v)])],S.project)}</label>`
  }
  const fields=[['提问轮次','turns'],['每轮平均未缓存输入','net',true],['每轮平均输出','out',true],['每轮平均调用次数','count',true],['缓存命中率','rate'],['总输入','input'],['缓存输入','cached'],['未缓存输入','net'],['总输出','out'],['推理输出','reason'],['模型调用次数','count']]
  const valid=a?.count&&b?.count
  return `<article class="card"><div class="cardhead"><h2>对比两组用量</h2>${seg('mode',[['session','选择会话'],['date','按变更日期']],S.mode)}</div>
    <div class="comparison">${controls}</div><p class="sub">${S.mode==='session'?'建议选取同一模型、相似任务的两段完整会话。':'A 为变更日前 7 天，B 从变更日开始计 7 天，未结束的日期按当前日志统计。'} 仅按所选样本比较，不会读取或修改配置文件。</p>
    ${S.mode==='session'&&S.a===S.b?'<div class="notice">请选择两个不同的会话。</div>':''}</article>
    <article class="card tablecard"><div class="cardhead"><h2>指标变化</h2><small>B 相对 A</small></div>${!valid?empty('所选时段缺少记录，请调整比较范围'):table(['指标','A · 调整前','B · 调整后','变化'],fields.map(([label,key,mean])=>{
      const f=x=>x[key]/(mean?x.turns:1),fmt=x=>key==='rate'?P(x.cached,x.input):mean?f(x).toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:2}):N(f(x))
      let d=f(b)-f(a)
      return `<tr><td>${label}</td><td>${fmt(a)}</td><td>${fmt(b)}</td><td class="${d===0?'muted':(key==='rate'?d>0:d<0)?'pos':'neg'}">${key!=='rate'&&!f(a)?'—':(d>0?'+':'')+(key==='rate'?(100*d).toFixed(2)+' 个百分点':(100*d/f(a)).toFixed(1)+'%')}</td></tr>`
    }).join(''))}</article>`
}

function sourceModel(d){
  const all=d.calls.map((c,i)=>({...sum([c]),idx:i,turn:c[1],label:'#'+(i+1),long:stamp(c[0])}))
  const scoped=all.filter(c=>S.scope<0||c.turn===S.scope),selected=scoped.filter(c=>S.call<0||c.idx===S.call)
  const filter=c=>!!c&&(S.scope<0||c.turn===S.scope)&&(S.call<0||c.idx===S.call)
  const selectedSum=sum(selected.map(c=>d.calls[c.idx]))
  const hist=S.sourceMode==='history'&&!d.legacy,weight=[],gain=[],added=[],amount=[],sources={}
  let media=0,samples=0,total=0,approx=0,other=0
  const visible=(x)=>d.boundaries[x.at]===x.epoch
  for(const x of d.items)if(visible(x))added[x.at]=(added[x.at]||0)+x.n
  for(let i=0,v=0;i<all.length;i++){
    if(d.boundaries[i]!==d.boundaries[i-1])v=0
    v+=added[i]||0
    if(filter(all[i])){gain[i]=v?Math.min(1,all[i].input/v):0;other+=Math.max(0,all[i].input-v)}
  }
  for(let i=all.length-1;i>=0;i--)weight[i]=(gain[i]||0)+(d.boundaries[i]===d.boundaries[i+1]?weight[i+1]||0:0)
  d.items.forEach((x,i)=>{
    const f=hist?(visible(x)?weight[x.at]||0:0):S.call>=0?(x.at===S.call&&visible(x)?1:0):S.scope<0||x.turn===S.scope?1:0
    amount[i]=f*x.n
    if(!f)return
    if(x.media||x.cat==='media')media+=x.media||1
    if(x.sample)samples++
    const n=amount[i]
    if(n){sources[x.cat]=(sources[x.cat]||0)+n;total+=n}
  })
  if(hist&&other){sources.other=other;total+=other}
  const list=Object.entries(sources).sort((a,b)=>b[1]-a[1])
  return {d,all,scoped,selected,selectedSum,amount,list,total,media,samples,hist}
}
function sourceCard(m){
  const {list,total,hist,d}=m
  return `<article class="card sourcecard"><div class="cardhead"><h2>来源占比 <span class="tag">估算</span></h2>${d.legacy?'':seg('sourceMode',[['new','新增文本'],['history','含历史']],S.sourceMode)}</div>
  <div class="sourcebar">${list.map(([k,n])=>`<i title="${cats[k]} ${P(n,total)}" style="width:${100*n/total}%;background:${color(k)}"></i>`).join('')}</div>
  <div class="sourcegrid">${list.map(([k,n])=>act(k==='other'?'help':'cat',`${dot(color(k))}<span>${cats[k]}</span><b title="${N(n)}">${K(n)}</b><em>${P(n,total)}</em>`,k,S.kind===k?'chosen':'')).join('')||'<small>暂无可分词文本</small>'}</div>
  <div class="hint">${hist?'按实测输入分摊，压缩后重新计算。':'按可见文本估算，每段只计一次。'}${m.media?' 含 '+m.media+' 项媒体，未分词。':''}${m.samples?' '+m.samples+' 项采样。':''} ${act('help','计算说明','','link')}</div></article>`
}
const numericHeader=['输入','缓存输入','未缓存','命中率','输出','其中推理','总计','缓存写入']
const numeric=x=>`<td>${N(x.input)}</td><td>${N(x.cached)}</td><td>${N(x.net)}</td><td>${P(x.cached,x.input)}</td><td>${N(x.out)}</td><td>${N(x.reason)}</td><td>${N(x.total)}</td><td>${x.write==null?'—':N(x.write)}</td>`
function turnList(m){
  const {all,d}=m
  let groups=Object.entries(Object.groupBy(all,c=>c.turn)).reverse()
  return table(['提问 / 开始时间','调用',...numericHeader,''],slicePage(groups,'offset',15).map(([id,a])=>{
    let t=sum(a.map(c=>d.calls[c.idx])),prompt=S.private?'':d.prompts[id]
    return `<tr data-a="turn" data-v="${id}" tabindex="0"><td><div class="nameblock"><strong title="${E(prompt)}">${E(prompt||'第 '+(1+Number(id))+' 轮')}</strong><small>${stamp(t.first)} · 第 ${+id+1} 轮</small></div></td><td>${t.count}</td>${numeric(t)}<td>${ico('arrow',14)}</td></tr>`
  }).join(''))+pagination(groups.length,'offset',15)
}
function callList(m){
  const {scoped,d}=m
  let ar=scoped.slice().reverse()
  return table(['调用 / 时间','轮次',...numericHeader,''],slicePage(ar,'offset',16).map(x=>{
    const c=d.calls[x.idx]
    return `<tr tabindex="0" data-a="call" data-v="${x.idx}" class="${S.call===x.idx?'active':''}"><td><div class="nameblock"><strong>#${x.idx+1}　${stamp(x.last)}</strong><small>${E(c[6]||'模型未标注')}</small></div></td><td>${x.turn+1}</td>${numeric(x)}<td>${ico('arrow',14)}</td></tr>`
  }).join(''))+pagination(ar.length,'offset',16)
}
function itemName(x){
  if(!x)return '—'
  if(S.private&&['user','reply','tool','result','web'].includes(x.cat))return cats[x.cat]
  return x.label||cats[x.cat]
}
function refText(x){
  return S.private?'':x?.refs?.join(' · ')||''
}
function itemTable(m,isTool){
  const {d,amount,total,hist}=m
  let ar=d.items.map((x,i)=>{
    const parent=d.items[x.parent],res=d.items[x.result],gen=x.generated??x.at
    const n=isTool?((amount[x.result]||0)+amount[i]):amount[i]
    const key=[itemName(x),refText(parent||x),x.call,cats[x.cat]].join(' ').toLowerCase()
    const match=S.call>=0?gen===S.call||res?.at===S.call:S.scope<0||x.turn===S.scope
    let show=isTool?x.cat==='tool'&&(match||hist&&n>0):(n>0||!x.n&&match)&&(!S.kind||x.cat===S.kind)
    return {i,x,n,res,gen,key,show,parent}
  }).filter(v=>v.show&&v.key.includes(S.filter.trim().toLowerCase()))
  if(S.order==='size')ar.sort((a,b)=>isTool?(b.res?.n||0)-(a.res?.n||0):b.n-a.n)
  else ar.reverse()
  const toolbar=`<div class="toolrow">${search('filter',S.filter,'搜索名称、文件或调用 ID')}${isTool?'':select('来源',[['','全部来源'],...Object.entries(cats).filter(([k])=>k!=='other')],S.kind)}
    ${seg('order',[['size',isTool?'返回量优先':'占比优先'],['time','最新优先']],S.order)}<small>${ar.length} 项</small></div>`
  return toolbar+(ar.length?table(isTool?['工具 / 关联文件','发起调用','参数估算','返回估算','合计占比','']:['内容 / 关联文件','类型','日志行','文本估算',hist?'含历史估算':'字符数','占比',''],
    slicePage(ar,'offset',14).map(({x,i,n,res,gen,parent})=>{
      const meta=refText(parent||x)
      const label=itemName(x)
      return `<tr data-a="preview" data-v="${i}" tabindex="0">
      <td><div class="nameblock wide"><strong title="${E(label)}">${E(label)}</strong><small title="${E(meta)}">${E(meta||('第 '+(x.turn+1)+' 轮 · '+(isTool?'L'+x.line:(x.at<d.calls.length?'关联 #'+(x.at+1):'尚未发起下次调用'))))}</small></div></td>
      ${isTool?`<td>${gen<d.calls.length?'#'+(gen+1):'—'}</td><td>${N(x.n)}</td><td>${res?N(res.n)+(res.media?' + 媒体':''):'—'}</td>`:`<td>${dot(color(x.cat))} ${cats[x.cat]}</td><td>${x.line}</td><td>${N(x.n)}</td><td>${hist?N(n):N(x.chars)}</td>`}
      <td><div class="rate"><i><b style="width:${total?n*100/total:0}%"></b></i>${P(n,total)}</div></td><td>${ico('arrow',14)}</td></tr>`
    }).join(''))+pagination(ar.length,'offset',14):empty('当前范围没有匹配的内容'))+`<p class="sub note">${isTool?'参数和返回列为原始文本分词估算，合计占比只包含选定范围内的成分。文件名来自调用参数，需查看返回确认读取结果。':'点击条目查看正文。'} 占比分母为${hist?'所选调用实测输入':'所选范围的可见文本估算总量'} ${N(total)} Token。</p>`
}
function submission(m){
  const {d}=m,i=S.call,c=d.calls[i]
  if(i<0){
    if(S.scope<0)return ''
    const parts=d.items.map((x,k)=>({x,k})).filter(o=>o.x.turn===S.scope)
    const q=parts.find(o=>o.x.cat==='user'),r=parts.filter(o=>o.x.cat==='reply').at(-1)
    return '<div class="submission"><span>第 '+(S.scope+1)+' 轮 · '+m.scoped.length+' 次调用</span>'+
      (q?act('preview',ico('list',14)+'查看本轮提问',q.k,'link'):'<small>此轮没有新增用户提问</small>')+
      (r?act('preview',ico('list',14)+'查看末条回复',r.k,'link'):'')+'</div>'
  }
  const generated=d.items.map((x,k)=>({x,k})).filter(({x})=>x.generated===i)
  return `<div class="submission">
    <span>${stamp(c[0])} · ${E(c[6])} · 第 ${c[1]+1} 轮</span>
    ${generated.map(({x,k})=>act('preview',ico(x.cat==='tool'?'code':'list',14)+(x.cat==='tool'?'工具参数与返回':'本次回复')+' · '+K(x.n)+' 估算',k,'link')).join('')}
    ${generated.length?'':'<small>无可预览输出</small>'}
    ${d.rids?.[i]?btn('rid','copy','复制响应 ID','','quiet'):''}
    </div>`
}
function detailPage(){
  if(!detail||detail.id!==S.id)return empty(errorMsg||'正在本地解析会话并估算文本 Token…')
  const d=detail,m=sourceModel(d),t=m.selectedSum,scope=S.call>=0?'调用 #'+(S.call+1):S.scope<0?'整个会话':'第 '+(S.scope+1)+' 轮'
  const gap=(d.report||0)-sum(d.calls).total
  const warnings=[
    d.inherited||d.report&&gap>0?'分支会话仅统计本日志中的调用。'+(gap>0?'已排除继承或缺失的累计差额 '+N(gap)+' Token。':''):'',
    d.errors?d.errors+' 行日志未能解析。':'',d.legacy?'旧版日志以累计差额估算，缺少逐次关联。':''
  ].filter(Boolean)
  const nums=[['输入',t.input],['缓存输入',t.cached],['未缓存',t.net],['命中率',P(t.cached,t.input)],['输出',t.out],['其中推理',t.reason],['总计',t.total],['缓存写入',t.write??'—']]
  return `<article class="card overview-detail"><div class="cardhead"><div class="detailname"><h2 title="${E(title(d))}">${E(title(d))}</h2><small>${E(pname(d.cwd))}　·　${d.calls.length} 次模型调用　·　${d.epochs} 次压缩　·　${E(d.id.slice(-8))}</small></div>
    <div class="tools">${btn('copy','copy','复制日志路径')}${act('compareThis','加入对比','','outline')}</div></div>
    ${warnings.map(t=>`<div class="notice">${t}</div>`).join('')}
    ${!d.calls.length?'<div class="notice">该会话没有已完成的用量记录。</div>':''}
    <div class="scope">${select('轮次',[[-1,'整个会话'],...[...new Set(m.all.map(x=>x.turn))].reverse().map(i=>[i,'第 '+(i+1)+' 轮'+(!S.private&&d.prompts[i]?' · '+d.prompts[i].slice(0,22):'')])],S.scope)}
      ${select('调用',[[-1,'全部调用'],...m.scoped.slice().reverse().map(x=>[x.idx,'#'+(x.idx+1)+' · '+stamp(x.last)])],S.call)}
      ${S.scope>=0||S.call>=0?act('reset','重置范围','','link'):''}<small>${scope} · 日志实测</small></div>
    <div class="strip">${nums.map(([k,v])=>`<div><small>${k}</small><strong>${d.calls.length?typeof v==='number'?N(v):v:'—'}</strong></div>`).join('')}</div>${submission(m)}</article>
    <section class="twocol detailcols"><article class="card chartcard"><div class="cardhead"><h2>上下文变化</h2>${seg('unit',[['total','全部输入'],['net','未缓存']],S.unit)}</div><div class="legend">${dot(C[0])}单次调用输入 · 点击曲线查看该次内容</div>${graph(m.scoped,true)}</article>${sourceCard(m)}</section>
    <article class="card tablecard" id="records">
    <div class="tabs">${[['turns','逐轮提问'],['calls','逐次调用'],['tools','工具调用'],['items','内容明细']].map(([k,v])=>act('tab',v,k,S.tab===k?'on':'')).join('')}</div>
    ${S.tab==='turns'?turnList(m):S.tab==='calls'?callList(m):itemTable(m,S.tab==='tools')}</article>`
}

function drawer(label,body){
  const p=$('#panel')
  p.innerHTML=`<div class="drawerhead"><h2>${E(label)}</h2>${btn('close','x','关闭')}</div><div class="drawerbody">${body}</div>`
  if(!p.open)p.showModal()
  p.scrollTop=0
}
function help(){
  drawer('统计说明',`<h3>数据与刷新</h3><p>仅扫描 Windows 默认路径 %USERPROFILE%\\.codex 中的 sessions 和 archived_sessions，支持 .jsonl 与 .jsonl.zst。界面每 3 秒检查变化，等待模型返回用量记录后更新。首次索引或大文件分词需要更多时间。</p>
    <h3>日志实测</h3><p>同一日志按 response_id 去重，累加 token_usage_record.usage。提问按 turn_id 归组。总计 = 输入 + 输出，缓存输入包含在输入内，未缓存 = 输入 − 缓存输入。推理已含在输出内。缓存写入按日志单列展示，不再加到总计中，缺失为横线。输入会多次包含历史，累计值不等于上下文窗口或费用。</p>
    <p>日期按本地调用时间统计。项目按工作目录归组。子代理单独列出，分支仅计本线程记录。列表遵守日期筛选，进入会话查看完整历史。旧日志回退到 token_count 正向差额。</p>
    <h3>新增文本 · 估算</h3><p>本地 o200k_base 对日志可见文本分词。整个会话或一轮包括用户、规则、环境、助手回复、工具参数和返回，每段计一次。选中单次调用时，只看前次调用之后新进入该次上下文的文本。媒体、不可见指令及推理正文不分词。超过 96,000 字符的条目采用首、中、尾抽样估算。</p>
    <h3>含历史 · 估算</h3><p>假设每条文本会在同一个压缩区间内重复进入后续调用，直到下一次压缩。对每次请求，可见量小于实测输入的差额列为未归因，较大时按比例缩放至实测输入。随后汇总所选范围。实际裁剪、媒体、工具协议和缓存归属不可从日志精确还原，不能当作逐项计费。</p>
    <h3>工具与文件</h3><p>按 call_id 配对参数和返回，名称和文件引用从调用文本提取。单个工具读取多个文件时无法准确拆分每个文件。工具的合计占比覆盖对应的参数与返回，不再与内容明细相加。调用编号按日志顺序关联。</p>
    <h3>隐私</h3><p>仅连接本机回环地址，无云端上传。名称与预览可能含私人信息，眼睛图标可隐藏。仅对常见密钥做有限遮盖。预览最长 32,000 字符，每会话最多 2400 万字符。CSV 仅导出计数和标识。不要在共享设备上向其他人开放本地端口。</p>`)
}
async function preview(i){
  if(S.private)return toast('当前为隐私模式，请先点击右上角眼睛图标。')
  const d=detail,x=d.items[i],ticket=++askPreview
  const idxs=x.parent!=null?[x.parent,i]:x.result!=null?[i,x.result]:[i]
  drawer('内容明细','<p>正在从本地日志读取…</p>')
  try{
    const bodies=await Promise.all(idxs.map(k=>api(`preview?id=${d.id}&idx=${k}`)))
    if(ticket!==askPreview||!$('#panel').open)return
    drawer(x.parent!=null||x.cat==='tool'?'工具调用明细':'内容明细',idxs.map((k,j)=>{
      const it=d.items[k]
      return `<div class="preview"><h3>${E(cats[it.cat])} · ${E(it.label.slice(0,90))}</h3>
      <div class="pills"><span>日志 L${it.line}</span><span>${N(it.n)} Token · ${it.sample?'采样':'估算'}</span><span>${N(it.chars)} 字符</span>${it.media?`<span>${it.media} 项媒体</span>`:''}</div>
      ${it.call?`<p class="idd">${E(it.call)}</p>`:''}${it.refs?.length?`<p>关联文件　${E(refText(it))}</p>`:''}
      <pre>${E(bodies[j].text||'无可预览文本')}</pre></div>`
    }).join(''))
  }catch{drawer('读取失败','<p>会话可能已更改，请刷新后重试。</p>')}
}
function csv(){
  const a=[['会话ID','开始时间（本地）','日志轮次','调用序号','模型','输入','缓存输入','未缓存输入','缓存命中率','输出','其中推理','总计','缓存写入','记录来源','响应 ID']]
  const ar=S.page==='detail'&&detail?[{...detail,rows:detail.calls.filter((c,i)=>(S.call<0||i===S.call)&&(S.scope<0||c[1]===S.scope))}]:S.page==='projects'?sliced():filtered(sliced())
  for(const s of ar){let seqs=new Map(s.calls.map((c,i)=>[c,i+1]));for(const c of s.rows)a.push([s.id,day(c[0])+' '+time(c[0]),c[1]+1,seqs.get(c),c[6],c[2],c[3],c[2]-c[3],P(c[3],c[2]),c[4],c[5],c[2]+c[4],c[7]??'',s.legacy?'旧版差额':'usage',s.rids?.[seqs.get(c)-1]||''])}
  const txt=a.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
  const url=URL.createObjectURL(new Blob(['\ufeff'+txt],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a');link.href=url;link.download='TokenScope-'+day(Date.now())+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function render(){
  const focus=document.activeElement,id=focus?.id,pos=focus?.selectionStart
  const sc=$('.scroll')?.scrollLeft
  renderNav();head();showStatus()
  const page=$('#page')
  if(S.page==='detail')page.innerHTML=detailPage()
  else if(S.page==='compare')page.innerHTML=compare()+act('go',ico('pulse')+' 查看优化跟踪 '+ico('arrow'),'monitor','link')
  else if(S.page==='monitor')page.innerHTML=monitorPage()
  else{
    const rows=sliced()
    page.innerHTML=S.page==='home'?overview(rows):S.page==='projects'?projects(rows):renderSessions(rows)
  }
  if(sc&&$('.scroll'))$('.scroll').scrollLeft=sc
  if(['q','filter'].includes(id)&&$('#'+id)){$('#'+id).focus({preventScroll:true});$('#'+id).setSelectionRange(pos,pos)}
  $('#tip').hidden=true
}
async function loadDetail(){
  const id=S.id
  if(!id||S.page!=='detail'||busy===id)return
  busy=id;errorMsg=''
  try{
    const d=await api('detail?id='+id)
    if(id===S.id)detail=d
  }catch{errorMsg='读取失败，请点击刷新重试。'}
  finally{
    if(busy===id)busy=''
    if(S.page==='detail'&&id===S.id)render()
  }
}
async function sync(force=false){
  if(refreshing)return
  refreshing=true
  try{
    const res=await api('index?since='+(force?0:seq))
    const changed=force||seq!==res.seq||status.total!==res.total||!connected
    seq=res.seq;status=res;connected=true
    for(const id of M.keys())if(!res.ids.includes(id))M.delete(id)
    for(const s of res.updates){s.stats=sum(s.calls);M.set(s.id,s)}
    if(S.page==='monitor')await refreshMonitor(force)
    if(target&&M.has(target)){const wanted=target;target='';action('open',wanted)}
    if(changed&&S.page!=='detail'){
      if(!force&&['SELECT','INPUT'].includes(document.activeElement.tagName))pending=true
      else render()
    }
    if(S.page==='detail'&&M.has(S.id)&&(force||detail?.rev!==M.get(S.id).rev||detail?.title!==M.get(S.id).title))loadDetail()
    if(force)toast('已更新本地索引')
  }catch(e){connected=false;console.warn(e.message)}finally{refreshing=false;showStatus()}
}
let returnPage='home',returnY=0
function resetDetail(){S.scope=-1;S.call=-1;S.tab='turns';S.offset=0;S.kind='';S.filter='';S.sourceMode='new'}
function showPage(v){
  S.page=v;S.project='';S.q='';S.model='';S.pageNo=0;S.sort='last';S.dir=-1;S.id='';detail=null;target='';history.replaceState(null,'',location.pathname+(v==='monitor'?'#monitor':''))
  if(v==='monitor')refreshMonitor(true)
  scrollTo(0,0)
}
function chooseCall(i){
  S.call=i;S.tab='items';S.kind='';S.offset=0;S.filter='';scrollTo(0,0)
}
function action(a,v){
  const p=$('#panel')
  if(a==='menu'){$('body').classList.toggle('navopen');return}
  $('body').classList.remove('navopen')
  if(a==='close'){p.close();return}
  if(a==='help')return help()
  if(a==='monsetup')return monitorSetup()
  if(a==='monsave')return saveMonitor()
  if(a==='monresume')return saveMonitor(v)
  if(a==='monhelp')return monitorHelp()
  if(a==='moncsv')return exportMonitor()
  if(a==='monperiod'){matchPeriod=v==='1';return render()}
  if(a==='moncohort'){freshOnly=v==='1';return render()}
  if(a==='montrend'){trendKey=v;return render()}
  if(a==='refresh')return sync(true)
  if(a==='privacy'){S.private=!S.private;localStorage.setItem('private',S.private?'1':'0');S.q=S.filter='';p.close()}
  if(a==='export')return csv()
  if(a==='preview')return preview(+v)
  if(a==='rid'){navigator.clipboard.writeText(detail.rids[S.call]).then(()=>toast('响应 ID 已复制')).catch(()=>toast('浏览器未允许复制'));return}
  if(a==='copy'){navigator.clipboard.writeText(detail.log).then(()=>toast('日志路径已复制')).catch(()=>toast('浏览器未允许复制'));return}
  if(a==='go'){const keep=S.page==='home'&&v==='list',q=S.q,project=S.project;showPage(v);if(keep){S.q=q;S.project=project}}
  if(a==='open'){
    history.replaceState(null,'','#'+v);returnPage=S.page;returnY=scrollY;S.page='detail';S.id=v;resetDetail();detail=null;scrollTo(0,0);loadDetail()
  }
  if(a==='back'){
    history.replaceState(null,'',location.pathname);S.page=returnPage;S.id='';detail=null;render();scrollTo(0,returnY);return
  }
  if(a==='project'){showPage('list');S.project=v}
  if(a==='compareThis'){S.b=S.id;S.a=fullRows().filter(x=>x.id!==S.id&&x.count).sort((a,b)=>b.last-a.last)[0]?.id;S.mode='session';showPage('compare')}
  if(a==='sort'){S.dir=S.sort===v?-S.dir:-1;S.sort=v;S.pageNo=0}
  if(a==='period'){S.period=+v;S.pageNo=0}
  if(['unit','order','mode','sourceMode'].includes(a)){S[a]=v;S.offset=0}
  if(['offset','pageNo'].includes(a))S[a]=+v
  if(a==='reset')resetDetail()
  if(a==='tab'){S.tab=v;S.kind='';S.filter='';S.offset=0}
  if(a==='turn'){S.scope=+v;S.call=-1;S.tab='calls';S.offset=0;scrollTo(0,0)}
  if(a==='call')chooseCall(+v)
  if(a==='cat'){S.tab='items';S.kind=v;S.filter='';S.offset=0}
  render()
  if(a==='cat')$('#records')?.scrollIntoView({block:'nearest'})
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-a]')
  if(el)return action(el.dataset.a,el.dataset.v)
  if(e.target.id==='shade')$('body').classList.remove('navopen')
  if(e.target===$('#panel')&&e.clientX<$('#panel').getBoundingClientRect().left)$('#panel').close()
  let g=e.target.closest('#graph')
  if(g&&g.dataset.click==='1')action('call',graphPoints[point(e,g)].idx)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.tagName==='TR')e.target.click()
  if(e.key==='Escape')$('body').classList.remove('navopen')
})
document.addEventListener('change',e=>{
  const el=e.target,k=el.dataset.select
  if(!k&&el.id!=='split')return
  const v=el.value
  if(k==='项目'||k==='对比项目')S.project=v
  if(k==='模型')S.model=v
  if(k==='来源')S.kind=v
  if(k==='轮次'){S.scope=+v;S.call=-1;S.tab=S.scope===-1?'turns':'calls';S.kind='';S.filter=''}
  if(k==='调用'){if(+v>=0)chooseCall(+v);else S.call=-1}
  if(k==='a'||k==='b')S[k]=v
  if(el.id==='split'&&v)S.split=v
  S.pageNo=S.offset=0;render()
})
let typing
document.addEventListener('input',e=>{
  if(!['q','filter'].includes(e.target.id)||e.isComposing)return
  S[e.target.id]=e.target.value;S.pageNo=S.offset=0
  clearTimeout(typing);typing=setTimeout(render,160)
})
function point(e,g){
  const b=g.getBoundingClientRect()
  return Math.max(0,Math.min(graphPoints.length-1,Math.round(((e.clientX-b.left)/b.width*640-53)/Number(g.dataset.w)*(graphPoints.length-1))))
}
document.addEventListener('pointermove',e=>{
  const g=e.target.closest('#graph'),tip=$('#tip')
  if(!g){tip.hidden=true;$('#cursor')?.setAttribute('opacity','0');return}
  const idx=point(e,g),row=graphPoints[idx]
  if(!row)return
  const x=53+Number(g.dataset.w)*(graphPoints.length===1?.5:idx/(graphPoints.length-1))
  const cursor=$('#cursor');cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);cursor.setAttribute('opacity','1')
  tip.innerHTML=`<strong>${row.idx!=null?'#'+(row.idx+1)+' · ':''}${row.long}</strong>`+[['输入',row.input],['缓存输入',row.cached],['未缓存',row.net],['输出',row.out],['推理',row.reason]].map(([k,v])=>`<div>${k}<b>${N(v)}</b></div>`).join('')
  tip.hidden=false;tip.style.left=Math.min(innerWidth-204,e.clientX+14)+'px';tip.style.top=Math.max(5,e.clientY-175)+'px'
})
$('#panel').addEventListener('close',()=>{$('#panel').innerHTML='';askPreview++})
document.addEventListener('focusout',()=>{if(pending){pending=false;setTimeout(render,200)}})
if(target==='monitor'){S.page='monitor';target=''}
window.addEventListener('hashchange',()=>{if(location.hash==='#monitor'){showPage('monitor');render()}})
render();sync();setInterval(sync,3000)
