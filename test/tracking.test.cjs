'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {Worker}=require('node:worker_threads')
const {once}=require('node:events')
const {week,makeSpec}=require('../experiments.cjs')

const pivot=Date.UTC(2025,1,15,4,30)
const changed=new Date(pivot).toISOString()

test('预算只接受正整数，时间必须有效且不晚于现在',()=>{
  for(const limit of [0,-1,1.2,'6000',Number.MAX_SAFE_INTEGER+1]){
    assert.throws(()=>makeSpec({limit,changed}),RangeError)
  }
  for(const time of [null,'bad','2025-02-30T04:30:00.000Z',new Date(Date.now()+3600000).toISOString()]){
    assert.throws(()=>makeSpec({limit:6000,changed:time}),RangeError)
  }
})

test('切换预算、重新打开和恢复记录都不覆盖其他轮次',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tokenscope-test-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const file=path.join(dir,'experiments.cjs')
  fs.copyFileSync(path.join(__dirname,'../experiments.cjs'),file)
  const {activate,load}=require(file)
  assert.deepEqual(load(),[])
  const [first]=activate([],{limit:6000,changed})
  const [second]=activate(load(),{limit:4000,changed})
  assert.deepEqual(load(),[second,first])
  activate(load(),{id:first.id})
  assert.deepEqual(load(),[first,second])
  assert.throws(()=>activate(load(),{id:'unknown'}),RangeError)
  assert.deepEqual(load(),[first,second])
})

test('时间边界、去重、未缓存输入、新会话和动态超预算阈值',async t=>{
  const spec=makeSpec({limit:4000,changed})
  const worker=new Worker(String.raw`
    const {parentPort,workerData}=require('node:worker_threads')
    const {capture,build,pivot:t,start,end}=require(workerData.module)
    const call=(ms,n=1)=>[ms,n,100,60,20,5]
    const s={calls:[call(start-1),call(start),call(t-1),call(t),call(t+1),call(end-1,2),call(end)],
      items:[{ms:t-1,cat:'result',n:4000},{ms:t,cat:'result',n:4001},{ms:end,cat:'result',n:7000}]}
    for(const ms of [t-1,t,t+1])capture(s,{type:'CommandExecution',command:'Get-Content test.js',exit_code:0},ms)
    capture(s,{type:'CommandExecution',command:'Get-Content test.js',exit_code:1},t+2)
    const data=new Map([['a',s],['b',{calls:[call(t+2)],items:[]}]])
    parentPort.postMessage(build(data,end+1))
  `,{eval:true,workerData:{spec,module:require.resolve('../tracking.cjs')}})
  t.after(()=>worker.terminate())
  const [{before,after}]=await once(worker,'message')
  assert.equal(before.lo,pivot-week)
  assert.equal(before.total.calls,2)
  assert.equal(before.total.over,0)
  assert.equal(after.hi,pivot+week)
  assert.equal(after.total.calls,4)
  assert.equal(after.total.turns,3)
  assert.equal(after.total.net,160)
  assert.equal(after.total.over,1)
  assert.equal(after.total.excess,1)
  assert.equal(after.total.reads,2)
  assert.equal(after.total.repeat,1)
  assert.equal(after.newOnly.total.calls,1)
})
