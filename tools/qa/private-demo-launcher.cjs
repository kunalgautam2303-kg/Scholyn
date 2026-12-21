const vm=require('node:vm');const assert=require('node:assert/strict');
const source=require('node:fs').readFileSync('assets/js/admin-school-demo.js','utf8');
async function scenario({role,uid='fixture',userUid='fixture',claim,missing=false,revokeDuringRead=false}) {
 const calls=[];
 const events=new Map(); let reloaded=false;
 const status={textContent:'initial'};
 const link={hidden:true};
 const region={children:[status,link],contains(x){return this.children.includes(x);},replaceChildren(...a){this.children=a;},append(a){this.children.push(a);}};
 const fakeDoc={getElementById(name){return {'admin-school-demo':region,'demo-access-status':status,'demo-return':link}[name];},createElement(){return {tag:'iframe',setAttribute(name,value){this[name]=value;}, remove(){region.children=region.children.filter(x=>x!==this);}};}};
 const user=userUid?{uid:userUid,async getIdTokenResult(refresh){calls.push(['claim',refresh]);return {claims:{admin:claim}};}}:null;
 const auth={currentUser:user};
 let listener;
 const context=vm.createContext({window:{addEventListener(name,fn){events.set(name,fn);},ScholynVerifiedSession:role?{role,uid}:null},document:fakeDoc,location:{reload(){reloaded=true;}}});
 const imports={
  'firebase-app.js':{getApp(){return {};}},
  'firebase-auth.js':{getAuth(){return auth;},onIdTokenChanged(_,fn){listener=fn;return ()=>{};}},
  'firebase-firestore.js':{
    getFirestore(){return {};},
    doc(_,a,b){return [a,b];},
    async getDocFromServer(path){calls.push(['read',...path]); if(revokeDuringRead)auth.currentUser=null;return {exists:()=>!missing,data:()=>({version:1,document:'<!doctype html><p>Fictional test</p>'})};}
  }
 };
 const module=new vm.SourceTextModule(source+'\nawait opening;',{
  context,importModuleDynamically:async specifier=>{
   const exports=imports[specifier.split('/').at(-1)];assert.ok(exports);
   const mod=new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v] of Object.entries(exports))this.setExport(k,v);},{context});
   await mod.link(()=>{});await mod.evaluate();return mod;
  }});
 await module.link(()=>{});await module.evaluate();
 return {calls,region,status,signOut(){auth.currentUser=null;listener?.(null);}, async tokenRevoked(){await listener({uid,getIdTokenResult:async()=>({claims:{admin:false}})});}, hide(){events.get('pagehide')();}, restore(){events.get('pageshow')({persisted:true}); return reloaded;}};
}
(async()=>{
 for(const role of [undefined,'school','counselor','student']) {
  const s=await scenario({role,claim:true});
  assert.deepEqual(s.calls,[]);assert.equal(s.region.children.some(x=>x.tag==='iframe'),false);
 }
 for(const bad of [{claim:false},{claim:undefined},{claim:'true'},{claim:true,userUid:null},{claim:true,userUid:'different'}]){
  const s=await scenario({role:'admin',...bad});
  assert.equal(s.calls.some(c=>c[0]==='read'),false);assert.equal(s.region.children.some(x=>x.tag==='iframe'),false);
  assert.match(s.status.textContent,/requires an authorised/);
 }
 const signed=await scenario({role:'admin',claim:true});
 assert.deepEqual(signed.calls,[['claim',true],['read','privateSchoolDemo','active']]);
 assert.equal(signed.region.children[0].sandbox,'allow-scripts allow-modals allow-forms');
 assert.equal(signed.region.children[0].srcdoc,'<!doctype html><p>Fictional test</p>');
 signed.signOut(); assert.equal(signed.region.children.some(x=>x.tag==='iframe'),false);
 const revoked=await scenario({role:'admin',claim:true});
 await revoked.tokenRevoked(); assert.equal(revoked.region.children.some(x=>x.tag==='iframe'),false);
 const history=await scenario({role:'admin',claim:true});
 history.hide(); assert.equal(history.region.children.some(x=>x.tag==='iframe'),false); assert.equal(history.restore(),true);
 for(const state of [{missing:true},{revokeDuringRead:true}]){
  const s=await scenario({role:'admin',claim:true,...state});
  assert.equal(s.region.children.some(x=>x.tag==='iframe'),false);
 }
 console.log('PASS signed-out, school/counsellor/student, expired/revoked claim, spoofed or absent identity: no payload fetch; claimed admin only after fresh check; sign-out, missing payload and revoke-during-fetch keep iframe absent.');
})().catch(e=>{console.error(e);process.exitCode=1;});
