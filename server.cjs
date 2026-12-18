const {seed,change,plan,items}=require('./engine.cjs')
const fs=require('node:fs')
const page=fs.readFileSync(__dirname+'/index.html','utf8')

const permissions={coordinator:['reset','donate','request','revise','claim','cancel','deliver'],donor:['donate'],volunteer:['claim','cancel','deliver'],shelter:['request','revise']}
function identify(headers,accounts){
 const role=headers['x-role']
 return Object.hasOwn(permissions,role)&&accounts[role]&&headers['x-pass']===accounts[role]?role:null
}
function authorize(role,a){
 if(!permissions[role].includes(a.type))throw Error('Permission denied')
 if(role==='volunteer')a.name='Volunteer 01'
}
const view=s=>JSON.stringify({...s,plan:plan(s),items})
if(require.main===module){
 const file=__dirname+'/.state.json'
 let s=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):seed()
 require('node:http').createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page)}
 if(req.url!=='/api'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type','application/json')
 try{
 
 const role=identify(req.headers,{coordinator:'bridge1',donor:'give1',volunteer:'drive1',shelter:'care1'})
 if(!role){res.writeHead(401);return res.end('{"error":"Check account and password"}')}
 if(req.method==='POST'){
 if(req.headers['content-type']!=='application/json')throw Error('JSON required')
 let body='';req.setEncoding('utf8')
 for await(const part of req){body+=part;if(body.length>4096)throw Error('Too large')}
 const a=JSON.parse(body);authorize(role,a);const next=change(s,a)
 fs.writeFileSync(file+'.tmp',JSON.stringify(next))
 fs.renameSync(file+'.tmp',file)
 s=next;console.log('Email preview:',s.log[0]||'Reset')
 }
 res.end(view(s))
 }catch(e){res.writeHead(409);res.end(JSON.stringify({error:e.message}))}
 }).on('error',async err=>{
 if(err.code==='EADDRINUSE'){
 try{
 const response=await fetch('http://127.0.0.1:4174/',{signal:AbortSignal.timeout(3000),redirect:'error'})
 if(response.ok&&(await response.text()).includes('<title>WarmBridge')){
 console.log('WarmBridge is already running. Open http://127.0.0.1:4174 in your browser. You can close this extra window.')
 return
 }
 }catch{}
 console.error('Port 4174 is busy. Could not verify WarmBridge. Check the existing server before restarting.')
 }else console.error('Cannot start WarmBridge:',err.message)
 process.exitCode=1
 }).listen(4174,'127.0.0.1',()=>console.log('Open http://127.0.0.1:4174 in your browser. Keep this window open.'))
}

