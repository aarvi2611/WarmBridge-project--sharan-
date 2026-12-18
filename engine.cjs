const items=['Blankets','Jackets','Sweaters']
function seed(){
 return {version:0,stock:[100,24,0],delivered:[0,0,0],log:[],jobs:[],requests:[
 {name:'Yamuna Night Shelter',item:0,need:100,urgent:true},
 {name:'Kashmere Gate Centre',item:0,need:40,urgent:false},
 {name:'Sarai Winter Home',item:1,need:32,urgent:true}]}
}
function plan(s){
 const left=s.stock.slice()
 return s.requests.map((r,id)=>({...r,id})).sort((a,b)=>Number(b.urgent)-Number(a.urgent)||a.id-b.id)
 .map(r=>{
 const qty=Math.min(left[r.item],r.need)
 left[r.item]-=qty
 return {...r,qty}
 })
}
function change(old,a){
 const s=structuredClone(old)
 const check=(ok,msg='Invalid input')=>{if(!ok)throw Error(msg)}
 check(a.version===s.version,'The board changed. Review the latest quantities and retry.')
 const count=n=>Number.isInteger(n)&&n>0&&n<=10000
 const name=n=>typeof n==='string'&&n.trim()&&n.length<=48
 const add=(job,n)=>{if(n)s.jobs.push({...job,qty:n,id:s.version+1+'-'+s.jobs.length})}
 let note
 switch(a.type){
 case 'reset':return {...seed(),version:s.version+1}
 case 'donate':
 case 'request':
 check(Number.isInteger(a.item)&&items[a.item]&&count(a.qty))
 if(a.type==='donate'){
 s.stock[a.item]+=a.qty
 note='Depot received '+a.qty+' '+items[a.item]
 }else{
 check(name(a.name))
 s.requests.push({name:a.name.trim(),item:a.item,need:a.qty,urgent:!!a.urgent})
 note=a.name+' requested '+a.qty+' '+items[a.item]
 }
 break
 case 'claim':{
 const r=plan(s).find(r=>r.id===a.id)
 check(r&&r.qty&&name(a.name),'Pickup unavailable or volunteer missing')
 s.stock[r.item]-=r.qty
 s.requests[r.id].need-=r.qty
 add({target:r.id,owner:a.name},r.qty)
 note=a.name+' reserved '+r.qty+' for '+r.name
 break
 }
 case 'revise':{
 const r=s.requests[a.id]
 check(Number.isInteger(a.id)&&r&&(a.qty===0||count(a.qty)))
 let remaining=a.qty,extra=0
 for(const j of s.jobs.filter(j=>j.target===a.id)){
 const keep=Math.min(remaining,j.qty)
 let spare=j.qty-keep
 extra+=spare
 remaining-=keep
 j.qty=keep
 for(const t of plan(s)){
 if(!spare||t.id===a.id||t.item!==r.item||!t.need)continue
 const n=Math.min(t.need,spare)
 add({...j,target:t.id},n)
 s.requests[t.id].need-=n
 spare-=n
 }
 s.stock[r.item]+=spare
 }
 s.jobs=s.jobs.filter(j=>j.qty)
 r.need=remaining
 note=r.name+' now needs '+a.qty+'. '+extra+' released for redistribution.'
 break
 }
 case 'deliver':
 case 'cancel':{
 const i=s.jobs.findIndex(j=>j.id===a.id)
 check(i>=0,'Run already closed')
 const [j]=s.jobs.splice(i,1),r=s.requests[j.target]
 if(a.type==='deliver')s.delivered[r.item]+=j.qty
 else {r.need+=j.qty;s.stock[r.item]+=j.qty}
 note=j.owner+(a.type==='deliver'?' delivered ':' released ')+j.qty+' · '+r.name
 break
 }
 default:throw Error('Unknown action')
 }
 s.version++
 s.log=[note,...s.log].slice(0,20)
 return s
}
module.exports={seed,change,plan,items}
