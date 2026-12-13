'use strict';
const M=typeof require==='function'?require('../migration-v2.js').RememberDuckMigration:null;
async function run(M){
 const assert=(v,msg)=>{if(!v)throw Error(msg)};
 const source=[{id:'a',text:'A'},{id:'b',text:'B'}];
 const db=new Map([['users/u/data/todos',{v:source,syncRevision:7}]]);
 const f={doc:(_, ...p)=>p.join('/'),runTransaction:async(_,fn)=>{
 const writes=[];const result=await fn({get:async p=>({exists:()=>db.has(p),data:()=>db.get(p)}),set:(p,v)=>writes.push([p,v])});for(const [p,v] of writes)db.set(p,v);return result;
 }};
 let passed=0;
 async function rejects(fn){let ok=false;try{await fn()}catch{ok=true}assert(ok,'Expected refusal');passed++}
 await rejects(()=>M.migrateKind(f,null,'u','todos'));
 assert(db.size===1,'No unconfirmed writes');
 await rejects(()=>M.plan('todos',[{id:'a'},{id:'a'}]));
 await rejects(()=>M.plan('todos',Array.from({length:401},(_,i)=>({id:String(i)}))));
 await rejects(()=>M.plan('habits',[{id:'h',checks:null}]));
 db.set('users/u/todos/a',{v:{id:'a',text:'existing'}});
 await rejects(()=>M.migrateKind(f,null,'u','todos',{confirmed:true}));
 assert(db.get('users/u/todos/a').v.text==='existing','Existing destination untouched');
 db.delete('users/u/todos/a');
 const result=await M.migrateKind(f,null,'u','todos',{confirmed:true});
 assert(result.count===2&&db.get('users/u/todos/b').position===1,'Copies all records in order');passed++;
 assert(JSON.stringify(db.get('users/u/data/todos').v)===JSON.stringify(source),'Legacy unchanged');passed++;
 assert((await M.migrateKind(f,null,'u','todos',{confirmed:true})).alreadyMigrated,'Idempotent migration');passed++;
 assert(!db.has('users/other/todos/a'),'UID path isolated');passed++;
 return passed;
}
if(typeof module!=='undefined')module.exports=run;
if(M)run(M).then(n=>console.log(n+' migration checks passed')).catch(e=>{console.error(e);process.exitCode=1});
