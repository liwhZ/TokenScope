
'use strict'
let freshOnly=false,monitoring=null,matchPeriod=false,trendKey='tool',monitorVersion=''
const hours=3600000
const local8=t=>new Date(t+8*hours).toISOString().slice(0,19).replace('T',' ')
const md=t=>local8(t).slice(5,16).replace('-','/')
const hms=ms=>ms<60000?'不足 1 分钟':(ms>=86400000?Math.floor(ms/86400000)+' 天 ':'')+(ms>=hours?Math.floor(ms%86400000/hours)+' 小时 ':'')+Math.floor(ms%hours/60000)+' 分钟'
const per=(a,n)=>n?a/n:null
const decimal=x=>x==null?'—':x.toLocaleString('zh-CN',{maximumFractionDigits:2,minimumFractionDigits:2})
const pc=x=>x==null?'—':(x*100).toFixed(2)+'%'
const num=x=>x==null?'—':N(x)
const metricSet=()=>[
  ['每轮工具返回','tool','turns','down',C[0],'Token',num],
  ['重复读取率','repeat','reads','copy',C[3],'',pc],
  ['每轮未缓存输入','net','turns','database',C[1],'Token',num],
  ['每轮模型调用','calls','turns','bolt','#d78b11','次',decimal]
]
function monitorRows(){
  const list=[
    ['活跃会话','sessions'],['提问轮次','turns'],['模型调用','calls'],['总输入','input'],['缓存输入','cached'],
    ['未缓存输入','net'],['输出','out'],['其中推理','reason'],['缓存命中率','cached','input','pct'],
    ['可见新增文本 · 估算','visible'],['工具返回 · 估算','tool'],['工具返回占比','tool','visible','pct'],
    ['每轮工具返回 · 估算','tool','turns'],['普通工具返回次数','returns'],['超过 '+monitoring.spec.limit+' 的返回','over'],['超过 '+monitoring.spec.limit+' 的比例','over','returns','pct'],
    ['含截断提示的返回','hints'],['截断提示率','hints','returns','pct'],
    ['成功读取命令','reads'],['重复读取次数','repeat'],['重复读取率','repeat','reads','pct'],
    ['每轮未缓存输入','net','turns'],['每轮模型调用','calls','turns','decimal'],['每轮输出','out','turns']
  ]
  return list.map(([label,key,denom,fmt])=>({label,key,denom,fmt,calc:x=>denom?per(x[key],x[denom]):x[key]}))
}
function delta(x,y,isRate=false){
  if(x==null||y==null||(!x&&!isRate))return '—'
  let v=isRate?(y-x)*100:(y/x-1)*100
  return (v>0?'+':'')+v.toFixed(2)+(isRate?' 个百分点':'%')
}
function monitorSetup(){
  const prior=monitoring.list||[]
  drawer('设置跟踪',`<h3>先在 Codex 中设置预算</h3>
    <p>打开 <code>%USERPROFILE%\\.codex\\config.toml</code>，在第一个 <code>[表名]</code> 之前新增或更新 <code>tool_output_token_limit = 6000</code>。保存后新开会话。</p>
    <h3>在这里记录同一笔变更</h3>
    <p>看板只记录预算和时间，不会读写配置文件。每次保存新的变更会切换跟踪，保留以前的记录。</p>
    <label class="monfield">工具输出预算（Token）<input id="budget" type="number" required min="1" step="1" value="${monitoring.spec?.limit||6000}"></label>
    <label class="monfield">变更时间（北京时间 UTC+8）<input id="changed" type="datetime-local" required step="1" value="${local8(Date.now()).replace(' ','T')}"></label>
    <p id="monerror" role="alert"></p>
    ${act('monsave','开始跟踪','','monstart')}
    ${prior.length?'<h3>切换跟踪记录</h3>':''}
    ${prior.map((s,i)=>'<div class="monhist">'+local8(Date.parse(s.changed))+' · '+N(s.limit)+' Token '+(i?act('monresume','切换',s.id,'link'):'<span class="tag">当前</span>')+'</div>').join('')}`)
}
let savingMonitor=false
async function saveMonitor(id){
  if(savingMonitor)return
  const error=$('#monerror')
  error.textContent=''
  const limit=$('#budget').valueAsNumber,ms=Date.parse($('#changed').value+'+08:00')
  if(!id&&(!Number.isSafeInteger(limit)||limit<=0||!Number.isFinite(ms)||ms<=0||ms>Date.now())){
    error.textContent='请输入正整数预算，并选择不晚于当前时刻的变更时间。'
    return
  }
  savingMonitor=true
  try{
    const res=await fetch('/api/experiment',{method:'POST',headers:{'x-tokenscope':'local','Content-Type':'application/json'},body:JSON.stringify(id?{id}:{limit,changed:new Date(ms).toISOString()})})
    if(!res.ok)throw Error()
    monitoring=await res.json()
    matchPeriod=false;freshOnly=false;monitorVersion=''
    $('#panel').close();render();refreshMonitor(true)
  }catch{error.textContent='未能保存。请检查输入、服务连接和 data 目录写入权限。'}
  finally{savingMonitor=false}
}
function monitorHelp(){
  const s=monitoring.spec
  drawer('基线与计算方法',`<h3>变更记录 · 北京时间</h3>
  <p>记录时间为 ${local8(Date.parse(s.changed))}，工具输出预算为 ${N(s.limit)} Token。看板按手动记录的变更时间对比，无法验证每次调用的实际配置。</p>
  <h3>正式基线</h3><p>以记录的变更时刻为分界，前后各取连续 168 小时，含起点、不含终点。按日志时间分配调用，跨界的会话和提问只统计区间内的部分。每日从变更时刻起算 24 小时，同一轮跨日可在两天出现，整周按会话和轮次去重。</p>
  <p>“仅新会话”按各窗口内首次出现模型调用筛选，减少此前打开的会话沿用旧设置的干扰，不能证明每次请求采用了哪项配置。</p>
  <p>“上周同期”把优化前的窗口截到相同星期、相同时间。优化后未满 7 天时，全周对照不计算累计量的涨跌。每轮指标也会受任务类型、未结束轮次和采样量影响。</p>
  <h3>实测和估算</h3><p>调用、输入、缓存、输出来自用量记录。未缓存输入为输入扣除缓存输入，每轮调用按模型调用数除以有用量的轮次计算。旧会话可能仍沿用旧设置。</p>
  <p>“工具返回”沿用会话页的新增文本口径，仅统计归类为普通工具返回的可见文本，不重复计算历史。单列的网页、技能及规则不在此项内。用 o200k_base 估算，超长输出采用抽样，媒体未计入。占比分母为可见新增文本总量。</p>
  <p>同一会话、同一窗口、同一工作目录里，成功执行相同读取命令从第二次起计为重复。只识别常见直接读取命令，忽略已识别的写入命令和失败执行。去除首尾空白并统一换行。不同写法不会合并，文件更新后的必要复查也可能记入。</p>
  <p>超过 ${N(s.limit)} 指分词估计超过预算。截断提示统计返回开头的常见英文截断标记。日志原文和实际传入历史的内容可能不同，标记也可能来自其他工具限制。两项都是排查线索。</p>
  <h3>自动更新</h3><p>本机服务运行时自动更新，下次启动会从仍保留的日志补算。保存两段时间的汇总与每日统计，不保存命令正文。观察期结束且读取完整后锁定结果。</p>`)
}
function monCards(a,b,final){
  return `<div class="metrics moncards">${metricSet().map(([label,k,den,icon,c,unit,fmt])=>{
    const x=per(a[k],a[den]),y=per(b[k],b[den]),diff=delta(x,y,k==='repeat')
    return `<article class="card metric" style="--c:${c}">
    <div class="label"><span class="box">${ico(icon,16)}</span>${label}${k==='tool'?'<span class="tag">估算</span>':''}</div>
    <div class="metricvalue">${fmt(y)} <small>${unit}</small></div>
    <div class="moncompare"><small>${matchPeriod?'上周同期':'优化前'} <b>${fmt(x)}</b></small><span class="${!final||diff==='—'||x===y?'muted':y<x?'pos':'neg'}">${diff.replace(' 个百分点',' pp')}</span></div></article>`
  }).join('')}</div>`
}
function monitorAdvice(d){
  const a=d.before.total,b=d.after.total
  if(d.decreased||d.incomplete||d.mismatch)return '数据完整性需要复核，请先查看下方提示。'
  if(!b.turns&&freshOnly)return d.final?'本周期没有首条调用在优化后出现的会话。':'暂无新会话。变更前已使用的会话仍计入“全部会话”。'
  if(!b.turns)return d.final?'观察期没有可用的调用记录，无法判断。':'正在等待优化后的首次模型调用。'
  if(b.calls===b.carry)return '优化后记录均来自变更前已使用的会话。优先观察新会话，暂不判断当前预算的效果。'
  if(!d.final)return '观察期尚未结束。先看每轮用量，再看重复读取与截断提示是否同时增加。'
  if(!a.turns||!a.reads||!b.reads||!a.returns||!b.returns)return '样本不足，无法同时核对读取行为及工具返回。'
  const up=(k,d)=>b[k]/b[d]>a[k]/a[d]
  if(up('repeat','reads')&&(up('hints','returns')||up('calls','turns')))return '重复读取率和截断提示率或调用频次一起上升。建议检查是否因输出不完整而补读，暂缓进一步下调预算。'
  if(!up('repeat','reads')&&!up('calls','turns')&&!up('hints','returns')&&b.net/b.turns<a.net/a.turns&&b.tool/b.turns<a.tool/a.turns)return '每轮未缓存输入与工具返回均下降，重复读取率、截断提示率及调用频次未增加。若相似任务的完成质量稳定，可保留当前预算。'
  return '各项信号不一致。建议按相似任务复核结果质量与补读次数，再决定是否调整当前预算。'
}
function monitorTrend(d){
  const def={tool:['工具返回','工具返回 · 估算'],repeat:['重复读取','重复读取次数'],net:['未缓存输入','未缓存输入'],calls:['每轮调用','每轮模型调用']}
  const val=t=>trendKey==='calls'?per(t.calls,t.turns):t.turns?t[trendKey]:null
  const fmt=n=>n==null?'—':trendKey==='calls'?decimal(n):K(n,1)
  const mx=Math.max(1,...d.before.days.map(val),...d.after.days.map(val))
  const bars=d.before.days.map((t,i)=>{
    const lo=d.pivot+i*24*hours,active=lo<d.after.hi,isPartial=active&&lo+24*hours>d.after.hi
    const vals=[val(t),active?val(d.after.days[i]):null]
    return `<div class="daypair" title="${md(lo-168*hours)} 对照 ${md(lo)} · ${def[trendKey][1]} ${vals.map(x=>x==null?'—':trendKey==='calls'?decimal(x):num(x)).join(' / ')}">
      <div class="duobars">${vals.map((v,j)=>`<div><span>${fmt(v)}</span><i class="${j?'afterbar':'beforebar'}${j&&isPartial?' partial':''}" style="height:${v?Math.max(2,Math.round(100*v/mx)):0}px"></i></div>`).join('')}</div>
      <small>${md(lo).slice(0,5)}${isPartial?' · 至今':''}</small></div>`
  }).join('')
  return `<article class="card monchart"><div class="cardhead"><h2>逐日对照</h2>${seg('montrend',Object.entries(def).map(([key,v])=>[key,v[0]]),trendKey)}</div>
   <div class="legend">${dot('#c3cafa')}上周${dot(C[0])}优化后 <span>每天 ${local8(d.pivot).slice(11,16)} 起算，斜纹为未满一天</span></div>
   <div class="scroll"><div class="monbars">${bars}</div></div></article>`
}

function measurement(d){
  if(!d||!freshOnly||!d.before?.newOnly)return d
  return {...d,before:d.before.newOnly,after:d.after.newOnly,matched:d.matched?.newOnly}
}
function monitorPage(){
  const r=monitoring,d=measurement(r?.data)
  if(r?.state==='invalid')return '<article class="card monintro"><h2>无法读取跟踪设置</h2><p>请备份并检查 data/experiments.json，修复后重启服务。</p></article>'
  if(r?.state==='idle')return `<article class="card monintro"><h2>跟踪工具输出预算</h2><p>记录预算和变更时间，比较前后各 7 天的工具返回、重复读取率、未缓存输入与每轮模型调用。<br>仅支持 Windows 默认目录 <code>%USERPROFILE%\\.codex</code>。看板不会修改 Codex 配置。</p>${act('monsetup','设置跟踪','','monstart')}</article>`
  if(!d)return `<article class="card monloading">${empty(r?.state==='failed'?'无法读取跟踪记录，正在重试':`正在回算前后两周的日志 · ${r?.loaded||0} / ${r?.need||'…'} 个会话`)}<p class="sub">首次会使用本地分词器统计工具返回，完成后自动显示。</p>${r?.spec?act('monsetup','设置跟踪','','outline'):''}</article>`
  const prev=matchPeriod&&d.matched?d.matched:d.before,a=prev.total,b=d.after.total
  const elapsed=d.after.hi-d.pivot,progress=Math.min(100,elapsed*100/(d.end-d.pivot))
  const interim=!d.final&&!matchPeriod
  const alerts=[
    r.failSave?'未能保存本地快照，请检查数据目录和备份。':'',
    r.transient?'当前使用临时数据源，汇总仅在内存中保留。':'',
    d.incomplete?'部分日志读取不完整，当前数字暂供参考。':'',
    d.decreased?'可读取的记录数减少，暂时保留最近一次完整快照。':'',
    d.mismatch?'历史日志与锁定基线存在差异，已保留原基线并停用上周同期。':'',
    r.state==='failed'?'扫描失败，正在重试。':'',
    r.state==='starting'?'当前显示上次快照，正在回读本地日志。':''
  ].filter(Boolean)
  return `<article class="card monsummary">
    <div class="cardhead"><div class="montitle"><span class="box">${ico('pulse',19)}</span><h2>工具输出预算 · ${N(r.spec.limit)} Token</h2><span class="tag ${d.final?'closed':''}">${d.final?'已完成':'观察中'}</span></div>
    <div class="tools">${act('monsetup','设置跟踪','','outline')}${act('monhelp',ico('help',15)+' 统计口径','','link')}${act('moncsv',ico('export',15)+' 导出对比','','outline')}</div></div>
    <div class="monwhen">变更时间 ${local8(d.pivot)}（北京时间）<span>按手动记录的预算和时间统计</span></div>
    <div class="barrow"><div><b>${d.final?'已满 7 天':hms(elapsed)}</b> / 7 天</div><small>截止 ${local8(d.end)}</small></div>
    <div class="progress"><i style="width:${progress}%"></i></div>
    <div class="advice">${ico('pulse',17)}<span>${monitorAdvice(d)}</span></div>
    ${alerts.map(x=>`<div class="notice">${x}</div>`).join('')}</article>
    <div class="mondates"><div><h2>核心指标</h2><small>${matchPeriod?'上周同期':'优化前'} ${md(prev.lo)} — ${md(prev.hi)}　·　优化后 ${md(d.pivot)} — ${md(d.after.hi)}</small></div>
    <div class="monfilters">${seg('moncohort',[[0,'全部会话'],[1,'仅新会话']],+freshOnly)}
    ${d.matched&&!d.final?seg('monperiod',[[0,'完整基线'],[1,'上周同期']],+matchPeriod):'<span class="badge">完整基线</span>'}</div></div>
    ${monCards(a,b,d.final)}
    <div class="monfoot">优化前 ${N(a.sessions)} 个会话、${N(a.turns)} 轮　·　优化后 ${N(b.sessions)} 个会话、${N(b.turns)} 轮，${freshOnly?'仅统计各窗口内首次有调用的会话。':'其中 '+N(b.carry)+' 次调用来自已有会话。'}pp 表示百分点。</div>
    ${monitorTrend({...d,before:prev})}
    <article class="card tablecard"><div class="cardhead"><h2>用量与补读信号</h2><small>${interim?'观察未满 7 天，仅比较每轮均值与比例':'按相同时长对照'} · ${time(d.computed)} 更新</small></div>
    ${table(['指标',matchPeriod?'上周同期':'优化前 7 天',d.final?'优化后 7 天':'优化后至今','变化'],monitorRows().map(({label,denom,key,fmt,calc})=>{
      const x=calc(a),y=calc(b),format=fmt==='pct'?pc:fmt==='decimal'?decimal:num
      const diff=(!a.turns||!b.turns||!denom&&interim)?'—':delta(x,y,fmt==='pct')
      return `<tr><td>${label}</td><td>${a.turns?format(x):'—'}</td><td>${b.turns?format(y):'—'}</td><td class="${diff==='—'||y===x?'muted':'change'}">${diff}</td></tr>`
    }).join(''),'monstats')}
    <p class="sub note">空白时段用横线表示。超过 ${N(r.spec.limit)} 的日志文本和截断提示不能单独证明配置是否生效。${act('monhelp','查看统计口径','','link')}</p></article>`
}
function exportMonitor(){
  const {spec}=monitoring,d=measurement(monitoring.data)
  const rows=[['变更时间（北京时间）',local8(Date.parse(spec.changed))],['预算',spec.limit],['会话范围',freshOnly?'仅新会话':'全部会话'],['统计更新',local8(d.computed)],['已完成',d.final?'是':'否'],['数据异常',d.incomplete||d.mismatch||d.decreased?'是':'否'],['统计范围','开始（含）','结束（不含）',...monitorRows().map(x=>x.label)]]
  function add(k,l,h,t){rows.push([k,local8(l),local8(h),...monitorRows().map(x=>{const val=x.calc(t);return !t.turns||val==null?'':x.fmt==='pct'?pc(val):+val.toFixed(3)})])}
  for(const [k,w] of [['优化前',d.before],['优化后',d.after],['上周同期',d.matched]]){
    if(!w)continue
    add(k,w.lo,w.hi,w.total)
    if(k!=='上周同期')w.days.forEach((x,i)=>{const l=w.lo+i*24*hours;if(l<w.hi)add(k+'第'+(i+1)+'天',l,Math.min(w.hi,l+24*hours),x)})
  }
  const text=rows.map(r=>r.join(',')).join('\r\n')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}))
  link.download='TokenScope-'+spec.id+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
async function refreshMonitor(force=false){
  try{
    const m=await api('monitor'),key=JSON.stringify([m.spec?.id,m.state,m.loaded,m.need,m.failSave,m.data?.computed])
    if(S.page!=='monitor')return
    if(!m.data?.matched||m.data?.final)matchPeriod=false
    monitoring=m
    if(force||key!==monitorVersion){monitorVersion=key;render()}
  }catch{if(S.page==='monitor'&&!monitoring)$('#page').innerHTML=empty('正在连接跟踪服务，稍后自动重试…')}
}
