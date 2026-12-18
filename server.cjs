const {seed,change,plan,items}=require('./engine.cjs')
const fs=require('node:fs')
const page=fs.readFileSync(__dirname+'/index.html','utf8')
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
 if(req.method==='POST'){
 if(req.headers['content-type']!=='application/json')throw Error('JSON required')
 let body='';req.setEncoding('utf8')
 for await(const part of req){body+=part;if(body.length>4096)throw Error('Too large')}
 const next=change(s,JSON.parse(body))
 fs.writeFileSync(file+'.tmp',JSON.stringify(next))
 fs.renameSync(file+'.tmp',file)
 s=next
 }
 res.end(view(s))
 }catch(e){res.writeHead(409);res.end(JSON.stringify({error:e.message}))}
 }).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'))
}
