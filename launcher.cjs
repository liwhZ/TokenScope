'use strict'
const {spawn}=require('node:child_process')
const port=Number(process.env.TOKENSCOPE_PORT||49231)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid TOKENSCOPE_PORT')
const url='http://127.0.0.1:'+port
const headers={'x-tokenscope':'local'}
async function ping(){
 try{
 const res=await fetch(url+'/api/ping',{headers,redirect:'error',signal:AbortSignal.timeout(1300)})
 const data=await res.json()
 if(data.app!=='TokenScope'||data.dir.toLowerCase()!==__dirname.toLowerCase())throw Error()
 return data
 }catch{return null}
}
;(async()=>{
 if(process.platform!=='win32')throw Error('TokenScope supports Windows only.')
 if(Number(process.versions.node.split('.')[0])<24||!require('node:zlib').createZstdDecompress)throw Error('Please install Node.js 24 or later.')
 let s=await ping()
 if(process.argv.includes('--stop')){
   if(!s){console.log('TokenScope is not running.');return}
   const r=await fetch(url+'/api/stop',{method:'POST',headers:{...headers,'x-tokenscope-process':String(s.pid)},redirect:'error'})
   if(!r.ok)throw Error('Close the running server manually.')
   console.log('TokenScope stopped.');return
 }
 if(!s){
   const child=spawn(process.execPath,['--no-warnings',require('node:path').join(__dirname,'server.cjs')],{cwd:__dirname,detached:true,windowsHide:true,stdio:'ignore'})
   child.unref()
   for(let i=0;i<40&&!s;i++){await new Promise(r=>setTimeout(r,150));s=await ping()}
 }
 if(!s)throw Error('Could not launch. Check port '+port+' or choose a different TOKENSCOPE_PORT.')
 console.log('TokenScope running at '+url)
 if(!process.argv.includes('--no-open')&&process.env.TOKENSCOPE_NO_OPEN!=='1')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'}).unref()
})().catch(e=>{console.error(e.message);process.exitCode=1})
