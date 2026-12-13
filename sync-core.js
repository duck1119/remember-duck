/* Data patches; retain existing Firestore document paths and v field. */
(function(root){
'use strict';
const KINDS=['todos','habits','memos','profile'];
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const safe=k=>!['__proto__','prototype','constructor','id'].includes(k);
const strings=v=>Array.isArray(v)&&v.every(x=>typeof x==='string');
function valid(kind,v){
  if(kind==='profile')return record(v)&&(!own(v,'categories')||strings(v.categories))&&(!own(v,'completedTodos')||(Number.isFinite(v.completedTodos)&&v.completedTodos>=0));
  if(!KINDS.includes(kind)||!Array.isArray(v))return false;
  const ids=new Set();
  for(const x of v){
    if(!record(x)||typeof x.id!=='string'||!x.id||ids.has(x.id))return false;
    if(kind==='habits'&&!strings(x.checks))return false;
    if(kind==='memos'&&own(x,'content')&&typeof x.content!=='string')return false;
    ids.add(x.id);
  }
  return true;
}
function fields(before,after,kind){
  const edits=[];
  for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
    if(!safe(k)||same(before[k],after[k]))continue;
    if(!own(after,k))edits.push([k,{unset:true}]);
    else if((kind==='habits'&&k==='checks'||kind==='profile'&&k==='categories')&&strings(before[k])&&strings(after[k]))edits.push([k,{add:after[k].filter(x=>!before[k].includes(x)),remove:before[k].filter(x=>!after[k].includes(x))}]);
    else if(kind==='profile'&&k==='completedTodos'&&Number.isFinite(before[k])&&Number.isFinite(after[k]))edits.push([k,{delta:after[k]-before[k]}]);
    else edits.push([k,{set:copy(after[k])}]);
  }
  return edits;
}
function applyFields(value,edits){
  const out=copy(value);
  for(const [k,e] of edits){
    if(!safe(k))continue;
    if(e.unset)delete out[k];
    else if(own(e,'delta'))out[k]=Math.max(0,(Number(out[k])||0)+e.delta);
    else if(own(e,'rename')){
      const [from,to]=e.rename;const list=Array.isArray(out[k])?out[k]:[];
      out[k]=[...new Set(list.map(x=>x===from?to:x))];
    }else if(own(e,'add')){
      out[k]=[...new Set([...(Array.isArray(out[k])?out[k]:[]).filter(x=>!e.remove.includes(x)),...e.add])];
      if(k==='checks')out[k].sort();
    }else if(own(e,'set'))out[k]=copy(e.set);
  }
  return out;
}
function makePatch(kind,before,after){
  if(!valid(kind,before)||!valid(kind,after))throw Error('Invalid '+kind+' data');
  if(kind==='profile'){const edits=fields(before,after,kind);const i=edits.findIndex(([k])=>k==='categories');if(i>=0){const e=edits[i][1];if(e.add?.length===1&&e.remove?.length===1&&same(before.categories.map(x=>x===e.remove[0]?e.add[0]:x),after.categories))edits[i]=['categories',{rename:[e.remove[0],e.add[0]]}]}return edits.length?{kind,edits}:null}
  const a=new Map(before.map(x=>[x.id,x])),b=new Map(after.map(x=>[x.id,x]));
  const remove=before.filter(x=>!b.has(x.id)).map(x=>x.id),add=after.filter(x=>!a.has(x.id)).map(copy),update=[];
  for(const x of after)if(a.has(x.id)){const edits=fields(a.get(x.id),x,kind);if(edits.length)update.push([x.id,edits])}
  return remove.length||add.length||update.length?{kind,remove,add,update}:null;
}
function applyPatch(value,p){
  if(!valid(p.kind,value))throw Error('Invalid remote '+p.kind+' data');
  if(p.kind==='profile')return applyFields(value,p.edits);
  const updates=new Map(p.update);
  const current=value.filter(x=>!p.remove.includes(x.id)).map(x=>updates.has(x.id)?applyFields(x,updates.get(x.id)):copy(x));
  const ids=new Set(current.map(x=>x.id)),added=p.add.filter(x=>!ids.has(x.id)).map(copy);
  return p.kind==='memos'?[...added,...current]:[...current,...added];
}
async function commitPatch(f,db,uid,op,fallback){
  const ref=f.doc(db,'users',uid,'data',op.patch.kind);
  return f.runTransaction(db,async tx=>{
    const snap=await tx.get(ref),data=snap.exists()?snap.data():{};
    const raw=snap.exists()?data.v:fallback;
    if(!valid(op.patch.kind,raw))throw Error('Invalid cloud data; refusing to overwrite');
    const value=op.patch.kind==='profile'?{...fallback,...raw}:raw;
    const ledger=strings(data.syncOps)?data.syncOps:[];
    const revision=Number.isSafeInteger(data.syncRevision)&&data.syncRevision>=0?data.syncRevision:0;
    if(ledger.includes(op.id))return {value:copy(value),revision,ledger};
    const next=applyPatch(value,op.patch),nextLedger=[...ledger.slice(-255),op.id];
    tx.set(ref,{v:next,syncOps:nextLedger,syncRevision:revision+1},{merge:true});
    return {value:next,revision:revision+1,ledger:nextLedger};
  });
}
root.RememberDuckSync={KINDS,copy,same,valid,makePatch,applyPatch,commitPatch};
})(window);
