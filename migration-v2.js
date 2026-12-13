/* Staged v2 migration. Not loaded by production UI. No automatic migration. */
(function(root){
'use strict';
const KINDS=['todos','habits','memos'];
const MAX_ITEMS=400;
const checkKind=k=>{if(!KINDS.includes(k))throw Error('Unsupported collection')};
function plan(kind,legacy){
  checkKind(kind);
  if(!Array.isArray(legacy))throw Error('Invalid legacy array');
  if(legacy.length>MAX_ITEMS)throw Error('Requires batched migration; no data written');
  const ids=new Set();
  return legacy.map((v,position)=>{
    if(!v||typeof v!=='object'||Array.isArray(v)||typeof v.id!=='string'||!v.id||v.id==='.'||v.id==='..'||v.id.includes('/')||/^__.*__$/.test(v.id)||ids.has(v.id))throw Error('Invalid or duplicate document ID');
    ids.add(v.id);
    if(kind==='habits'&&(!Array.isArray(v.checks)||!v.checks.every(x=>typeof x==='string')))throw Error('Invalid habit check-ins');
    return {id:v.id,v:JSON.parse(JSON.stringify(v)),position};
  });
}
async function migrateKind(f,db,uid,kind,{confirmed=false}={}){
  checkKind(kind);
  if(!confirmed)throw Error('Explicit migration confirmation required');
  if(typeof uid!=='string'||!uid||uid.includes('/'))throw Error('Invalid UID');
  const old=f.doc(db,'users',uid,'data',kind);
  const marker=f.doc(db,'users',uid,'migrationV2',kind);
  return f.runTransaction(db,async tx=>{
    const [source,status]=await Promise.all([tx.get(old),tx.get(marker)]);
    if(status.exists()){
      if(status.data().version===2&&status.data().complete===true)return {alreadyMigrated:true,count:status.data().count};
      throw Error('Unexpected migration status');
    }
    const sourceData=source.exists()?source.data():{v:[]};
    const items=plan(kind,sourceData.v);
    // Read all destinations before writing; never overwrite pre-existing data.
    const refs=items.map(x=>f.doc(db,'users',uid,kind,x.id));
    const existing=await Promise.all(refs.map(ref=>tx.get(ref)));
    if(existing.some(x=>x.exists()))throw Error('Destination already contains data; migration stopped');
    items.forEach((x,i)=>tx.set(refs[i],{v:x.v,position:x.position}));
    tx.set(marker,{version:2,complete:true,count:items.length,sourceRevision:Number.isSafeInteger(sourceData.syncRevision)?sourceData.syncRevision:0});
    return {alreadyMigrated:false,count:items.length};
  });
}
root.RememberDuckMigration={KINDS,MAX_ITEMS,plan,migrateKind};
})(typeof window==='undefined'?module.exports:window);
