/* Node.js 18+: node tests/regression.cjs. Uses fake auth, DOM, Firestore and SW. */
'use strict';
async function runTests(core,html,sw,URLImpl){
  const passed=[];
  function assert(ok,msg){if(!ok)throw Error(msg)}
  const equal=(a,b,msg)=>assert(JSON.stringify(a)===JSON.stringify(b),msg+' actual='+JSON.stringify(a));
  const pass=name=>passed.push(name);
  const w={};new Function('window',core)(w);const S=w.RememberDuckSync;
  const code=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  new Function(code);new Function(sw);pass('JavaScript syntax: app, sync-core, SW');
  assert(html.includes('<span class="app-brand-name">記得鴨</span>'),'App header displays visible name');
  pass('Visible app header name');
  const a={id:'a',text:'A',done:false},b={id:'b',text:'B',done:false},c={id:'c',text:'C',done:false};
  equal(S.applyPatch([a,c],S.makePatch('todos',[a],[a,b])),[a,c,b],'Concurrent add preserves remote item');
  const edit=S.makePatch('todos',[a],[{...a,text:'edited'}]);
  equal(S.applyPatch([{...a,done:true},c],edit),[{...a,done:true,text:'edited'},c],'Concurrent field changes');
  equal(S.applyPatch([c],edit),[c],'Deleted record must not resurrect');
  equal(S.applyPatch([a,c],S.makePatch('todos',[a],[])),[c],'Delete only known record');
  const h={id:'h',checks:['2026-12-01']};
  equal(S.applyPatch([{...h,checks:['2026-12-01','2026-12-02']}],S.makePatch('habits',[h],[{...h,checks:['2026-12-01','2026-12-03']}])),[{...h,checks:['2026-12-01','2026-12-02','2026-12-03']}],'Concurrent check-ins merge');
  pass('Concurrent additions, field edits, deletions and check-ins');
  const db=new Map(),writes=[];let fail=false,afterCommit=null;
  const F={doc:(_db,...path)=>path.join('/'),async runTransaction(_db,cb){
    if(fail)throw Object.assign(Error('offline'),{code:'unavailable'});
    const staged=[];
    const result=await cb({get:async key=>({exists:()=>db.has(key),data:()=>S.copy(db.get(key))}),set:(key,data,options)=>staged.push([key,data,options])});
    for(const [key,data,options] of staged){db.set(key,options.merge?{...db.get(key),...S.copy(data)}:S.copy(data));writes.push(key);if(afterCommit)afterCommit(key,db.get(key))}
    return result;
  }};
  const path=(u,k)=>'users/'+u+'/data/'+k;
  const op={id:'op1',created:1,patch:S.makePatch('profile',{completedTodos:0},{completedTodos:1})};
  await S.commitPatch(F,null,'u',op,{completedTodos:0,categories:[]});
  await S.commitPatch(F,null,'u',op,{completedTodos:0,categories:[]});
  equal(db.get(path('u','profile')).v.completedTodos,1,'Replay must not increment twice');
  equal(writes.length,1,'Duplicate operation must not write');
  db.set(path('invalid','todos'),{v:{not:'array'}});
  let rejected=false;try{await S.commitPatch(F,null,'invalid',{id:'invalid1',patch:S.makePatch('todos',[],[a])},[])}catch{rejected=true}
  assert(rejected&&db.get(path('invalid','todos')).v.not==='array','Malformed cloud data cannot be overwritten');
  pass('Transaction deduplication and malformed-data protection');
  const storageMap=new Map();
  const storage={get length(){return storageMap.size},key:i=>[...storageMap.keys()][i],getItem:k=>storageMap.get(k)??null,setItem:(k,v)=>storageMap.set(k,v),removeItem:k=>storageMap.delete(k)};
  function app(online=true){
    const dom=new Map(),events={};
    const doc={querySelector:q=>{if(!dom.has(q))dom.set(q,{innerHTML:'',textContent:'',hidden:false});return dom.get(q)},querySelectorAll:()=>[],addEventListener:()=>{},activeElement:null};
    const nav={onLine:online},win={RememberDuckSync:S,FIREBASE_CONFIG:{apiKey:'mock',authDomain:'mock',projectId:'mock',appId:'mock'},addEventListener:(k,fn)=>events[k]=fn};
    const subs=new Map(),f={...F,onSnapshot:(key,options,next,error)=>{subs.set(key,{next,error});return()=>subs.delete(key)}};
    let confirmed=true,formPrevented=0;
    const run=new Function('window','document','navigator','localStorage','setTimeout','clearTimeout','setInterval','FormData','confirm','console','location',code.replace(/render\(\);firebaseInit\(\);\s*$/,'')+'\nrender=()=>{};return {state,handleAuth,onSubmit,onChange,onClick,flushPending,loginHTML,changed,safeBackup,changeDay,signIn,logout};');
    const api=run(win,doc,nav,storage,()=>1,()=>{},()=>{},class{constructor(form){this.values=form.values}get(k){return this.values[k]??null}},()=>confirmed,{warn:()=>{}},{protocol:'https:'});
    api.state.fb={f,db:null};
    function emit(uid,kind,value,fromCache=false,metadata={}){
      const s=subs.get(path(uid,kind));assert(s,'Missing listener '+kind);
      s.next({exists:()=>value!==undefined,data:()=>({v:S.copy(value),...metadata}),metadata:{fromCache,hasPendingWrites:false}});
    }
    function submit(values,formId='todo-form'){const target={id:{name:'id',value:values.recordId||''},getAttribute:name=>name==='id'?formId:null,values};api.onSubmit({target,preventDefault:()=>formPrevented++})}
    function click(action,id,date){api.onClick({target:{id:'',closest:()=>({dataset:{action,id,date}})}})}
    return {...api,nav,dom,events,subs,emit,submit,click,formPrevented:()=>formPrevented,confirm:v=>{confirmed=v}};
  }
  let A=app(false);
  assert(A.loginHTML().includes('disabled'),'Login disabled before initialization');
  A.handleAuth({uid:'alice',displayName:'Alice'});
  for(const k of S.KINDS)A.emit('alice',k,undefined,true);
  assert(!A.state.ready,'Cache miss is not empty cloud');
  equal(writes.length,1,'Cache miss must not write');
  A.nav.onLine=true;
  const sampleText={id:'real',text:'喝一杯水，開啟美好的一天',important:false,time:'',done:false,date:'2026-12-13'};
  A.emit('alice','todos',[sampleText]);A.emit('alice','habits',[]);A.emit('alice','memos',[]);A.emit('alice','profile',{name:'Alice',completedTodos:0,categories:[]});
  assert(A.state.ready,'All four docs ready');
  equal(A.state.todos,[sampleText],'Real user content matching sample must be preserved');
  pass('Auth initialization, cache misses and sample-content preservation');
  A.nav.onLine=false;
  A.submit({text:'整天',date:'2026-12-13',important:'0',allDay:'on'});
  A.submit({text:'午夜',date:'2026-12-14',important:'1',hour:'00',minute:'00'});
  A.submit({text:'深夜',date:'2026-12-14',important:'1',hour:'23',minute:'59'});
  A.submit({text:'非法時間',date:'2026-12-14',hour:'24',minute:'00'});
  A.submit({text:'非法日期',date:'2026-02-30',allDay:'on'});
  equal(A.formPrevented(),5,'Recognized submits prevent browser navigation');
  assert(A.state.ready&&A.state.currentUser.uid==='alice','Submission preserves auth state');
  equal(A.state.todos.slice(1).map(t=>[t.text,t.date,t.time]),[['整天','2026-12-13',''],['午夜','2026-12-14','00:00'],['深夜','2026-12-14','23:59']],'Valid dates and hours');
  const time={hidden:true},hour={disabled:true},minute={disabled:true};
  A.onChange({target:{name:'allDay',checked:false,form:{querySelector:()=>time,elements:{hour,minute}}}});
  assert(!time.hidden&&!hour.disabled&&!minute.disabled,'Unchecking all-day reveals time inputs');
  A.onChange({target:{name:'allDay',checked:true,form:{querySelector:()=>time,elements:{hour,minute}}}});
  assert(time.hidden&&hour.disabled&&minute.disabled,'Checking all-day hides time inputs');
  pass('Todo submit, login state, all-day, 24-hour boundaries and dates (including shadowed form.id)');
  equal(A.state.session.queue.length,3,'Offline operations queued');
  const B=app(false);B.handleAuth({uid:'alice',displayName:'Alice'});
  assert(B.state.ready&&B.state.todos.length===4,'Reload restores cache and pending changes');
  B.handleAuth({uid:'bob',displayName:'Bob'});
  assert(!B.state.ready&&B.state.todos.length===0,'Account switch isolates data');
  B.handleAuth({uid:'alice',displayName:'Alice'});
  assert(B.state.todos.length===4,'Pending operations survive account switch');
  db.set(path('alice','todos'),{v:[sampleText,c]});
  B.nav.onLine=true;fail=true;await B.flushPending(B.state.session);
  equal(B.state.session.queue.length,3,'Failed write must retain queue');
  assert(B.state.sync.includes('同步失敗'),'Sync failure visible');
  fail=false;await B.flushPending(B.state.session);
  assert(db.get(path('alice','todos')).v.length===5&&db.get(path('alice','todos')).v.some(x=>x.id==='c'),'Reconnect merges other device item');
  equal(B.state.session.queue.length,0,'Successful queue drained');
  assert(![...storageMap.keys()].some(k=>k.startsWith('remember-duck-v5-pending:alice:')),'Acknowledged pending keys removed');
  pass('Offline reload, account isolation, failed write and reconnect');
  B.state.profile.completedTodos=1;B.changed(['profile']);
  afterCommit=(key,data)=>{if(key===path('alice','profile')){
    B.emit('alice','profile',data.v,false,{syncOps:data.syncOps,syncRevision:data.syncRevision});
    equal(B.state.profile.completedTodos,1,'Snapshot acknowledgement must not double count');
  }};
  await B.flushPending(B.state.session);afterCommit=null;
  equal(B.state.profile.completedTodos,1,'Transaction and snapshot agree');
  pass('Snapshot-before-transaction acknowledgement');
  const t=B.state.todos.find(x=>x.text==='整天');t.done=true;B.changed(['todos']);
  B.click('clearDone');assert(B.state.todos.some(x=>x.id===t.id),'Bulk deletion must wait for confirmation');
  B.click('close');assert(B.state.todos.some(x=>x.id===t.id),'Cancelled bulk deletion retains item');
  B.click('clearDone');B.click('confirmDelete');assert(!B.state.todos.some(x=>x.id===t.id),'Confirmed bulk deletion removes item');
  B.click('deleteTodo','real');assert(B.state.todos.some(x=>x.id==='real'),'Single deletion waits for confirmation');
  B.click('close');assert(B.state.todos.some(x=>x.id==='real'),'Cancelled single deletion retains item');
  assert(!B.safeBackup({todos:[a,a],habits:[],memos:[],profile:{}}),'Duplicate IDs in backup rejected');
  const date='2026-01-01';B.state.habits=[{id:'h',name:'H',checks:[date]}];B.changed(['habits']);B.confirm(false);B.changeDay('h',date);
  assert(B.state.habits[0].checks.includes(date),'Cancelled check-in removal retains date');
  B.confirm(true);B.changeDay('h',date);assert(!B.state.habits[0].checks.includes(date),'Confirmed check-in removal');
  pass('Single/bulk deletion, check-in cancellation and backup validation');
  // Form id property can be shadowed by a named input in a real browser.
  const D=app(false);D.handleAuth({uid:'forms',displayName:'Forms'});
  for(const k of S.KINDS)D.emit('forms',k,k==='profile'?{name:'Forms',categories:[]}:[]);
  D.submit({text:'新增代辦',date:'2026-12-13',allDay:'on'},'todo-form');
  D.submit({recordId:D.state.todos[0].id,text:'編輯代辦',date:'2026-12-14',hour:'14',minute:'30'},'todo-form');
  equal(D.state.todos.length,1,'Todo edit must not duplicate');equal(D.state.todos[0].text,'編輯代辦','Todo edit persists');
  D.submit({name:'新增習慣',goal:'喝水',weekly:'7'},'habit-form');
  D.submit({recordId:D.state.habits[0].id,name:'編輯習慣',goal:'喝水',weekly:'5'},'habit-form');
  equal(D.state.habits.length,1,'Habit edit must not duplicate');equal(D.state.habits[0].name,'編輯習慣','Habit edit persists');
  D.submit({title:'新增備忘',content:'內容',category:'未分類'},'memo-form');
  D.submit({recordId:D.state.memos[0].id,title:'編輯備忘',content:'新內容',category:'未分類'},'memo-form');
  equal(D.state.memos.length,1,'Memo edit must not duplicate');equal(D.state.memos[0].title,'編輯備忘','Memo edit persists');
  equal(D.formPrevented(),6,'All six create/edit submissions must be prevented');
  assert(D.state.ready&&D.state.currentUser.uid==='forms','All forms retain login');
  assert(!html.includes('name="id"'),'No form controls shadow form.id');
  pass('All three forms create/edit and prevent navigation with shadowed form.id');
  // Popup and redirect fallback are mocked; never use real Google credentials.
  const C=app();C.state.authLoading=false;let redirect=0;
  C.state.fb.a={GoogleAuthProvider:class{},signInWithPopup:async()=>{throw {code:'auth/popup-blocked'}},signInWithRedirect:async()=>{redirect++}};
  await C.signIn();equal(redirect,1,'Popup blocked uses redirect');
  C.state.fb.a.signInWithRedirect=async()=>{throw {code:'auth/network-request-failed'}};
  await C.signIn();assert(C.state.authError.includes('網路連線'),'Redirect failure shown');assert(!C.state.authLoading,'Login re-enabled after failure');
  pass('Mocked popup/redirect failure and retry state');
  const listeners={},removed=[];
  const swSelf={location:{origin:'https://example.test'},registration:{scope:'https://example.test/remember-duck/'},addEventListener:(name,handler)=>listeners[name]=handler,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  let installed=[];
  const mockCache={addAll:async a=>{installed=a},add:async()=>{},match:async req=>typeof req==='string'&&req==='./index.html'?{offlinePage:true}:undefined,put:async()=>{}};
  const mockCaches={open:async()=>mockCache,keys:async()=>['remember-duck-v4','remember-duck-v5','remember-duck-v6','remember-duck-v7','unrelated-cache'],delete:async key=>removed.push(key)};
  const ResponseMock=class{constructor(body,opts){this.body=body;this.status=opts.status}};
  new Function('self','caches','fetch','Request','Response','URL',sw)(swSelf,mockCaches,async()=>{throw Error('offline')},class{constructor(url){this.url=url}},ResponseMock,URLImpl);
  let wait;listeners.install({waitUntil:p=>wait=p});await wait;
  assert(installed.includes('./sync-core.js'),'Sync module precached');
  listeners.activate({waitUntil:p=>wait=p});await wait;
  equal(removed,['remember-duck-v4','remember-duck-v5','remember-duck-v6'],'Only app old caches removed');
  let response;
  listeners.fetch({request:{url:'https://example.test/remember-duck/index.html',method:'GET',mode:'navigate'},respondWith:p=>response=p});
  assert((await response).offlinePage,'Offline navigation fallback');
  listeners.fetch({request:{url:'https://example.test/remember-duck/sync-core.js',method:'GET',mode:'cors'},respondWith:p=>response=p});
  equal((await response).status,503,'Missing JS never gets HTML fallback');
  response=undefined;
  listeners.fetch({request:{url:'https://firestore.googleapis.com/v1/x',method:'GET',mode:'cors'},respondWith:p=>response=p});
  assert(response===undefined,'Firestore API excluded from SW cache');
  pass('PWA install, cache isolation, offline navigation, asset errors and API exclusion');
  return passed;
}
if(typeof module!=='undefined')module.exports=runTests;
if(typeof require!=='undefined'&&require.main===module){
  const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
  runTests(...['sync-core.js','index.html','sw.js'].map(p=>fs.readFileSync(path.join(root,p),'utf8')),URL).then(results=>{for(const r of results)console.log('PASS '+r);console.log(results.length+' groups passed')}).catch(e=>{console.error(e);process.exitCode=1});
}
