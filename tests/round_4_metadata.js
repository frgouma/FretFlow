// Exercise the production metadata reader, validator and input handler with real mutations.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start,a);return html.slice(start,end)}
const code=[between('// Foundations for a future coordinator;','// Raw form values remain distinct'),between('function readRecordMetadataInput(){','function projectMetadataFormValue(){'),between('function showRecordIdentityError(', '\nfunction pdfEditor(')].join('\n');
const controls={};for(const id of ['metaTitle','metaArtist','metaTags','metaDescription','metaSpotifyUrl','metaYoutubeUrl','metaYoutubeLabel','metaFooter','metaTuning'])controls[id]={id,value:'',setAttribute(){},removeAttribute(){}};
let previews=0,changes=[];
const record={id:'song',kind:'native',title:'Song',artist:'',tags:['native'],groups:[],description:'',spotifyUrl:'',youtubeUrl:'',youtubeLabel:'',footer:'',tuning:'Standard',sections:[]};
const ctx={console,assert,window:{},structuredClone,applicationMode:'builder',activeKind:'native',current:'song',draftRecord:null,builderReturnState:{tabId:'song'},projectData:{project:{},nativeTabs:[record],pdfTabs:[]},document:{getElementById:id=>controls[id],querySelectorAll:()=>[]},schedulePreview:()=>previews++,list(){},FretFlowChangeDiagnostics:{boundaryStart(){},acknowledge(){},boundary(c){changes.push(c)},external(){},lifecycle(){}},FretFlow:{slug:s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),tagCanonicalMap:()=>new Map(),normalizeTags:(tags,map,system)=>[...new Set([...tags,system])]},presentationIdentityTree:()=>[],captureNativePresentation:()=>({})};
for(const [id,element] of Object.entries(controls))ctx[id]=element;
ctx.get=()=>ctx.current==='__new__'?ctx.draftRecord:ctx.projectData[ctx.activeKind==='native'?'nativeTabs':'pdfTabs'].find(r=>r.id===ctx.current);
vm.createContext(ctx);vm.runInContext(code,ctx);
function input(id,value){controls[id].value=value;ctx.applyRecordMetadataInput(controls[id])}
controls.metaTitle.value='Song';controls.metaTags.value='native';controls.metaTuning.value='Standard';
const session=ctx.syncEditorSession();input('metaTitle','');assert(!ctx.finishRecordIdentityEdit());assert.equal(record.title,'Song');assert.equal(controls.metaTitle.value,'Song');
input('metaDescription','visible');assert.equal(record.description,'visible');assert.equal(controls.metaTitle.value,'Song');
input('metaTitle','New son');assert.equal(record.title,'Song');input('metaTitle','New song');assert(ctx.finishRecordIdentityEdit());assert.equal(record.id,'new-song');assert.strictEqual(ctx.get(),record);assert.strictEqual(ctx.syncEditorSession(),session);assert.equal(ctx.builderReturnState.tabId,'new-song');
// A collision cannot leave behind a valid intermediate prefix.
ctx.projectData.pdfTabs.push({id:'the-river',title:'The River'});
input('metaTitle','The Rive');assert.equal(record.title,'New song');
input('metaTitle','The River');assert(!ctx.finishRecordIdentityEdit());assert.equal(record.title,'New song');assert.equal(record.id,'new-song');
assert.equal(controls.metaTitle.value,'New song');input('metaTitle','The River');input('metaArtist','Bruce');assert.equal(record.artist,'');assert(ctx.finishRecordIdentityEdit());assert.equal(record.title,'The River');assert.equal(record.artist,'Bruce');assert.equal(record.id,'the-river-bruce');
input('metaTitle','');assert(!ctx.finishRecordIdentityEdit());assert.equal(controls.metaTitle.value,'The River');assert.equal(controls.metaArtist.value,'Bruce');
input('metaTitle','New song');input('metaArtist','');assert(ctx.finishRecordIdentityEdit());
const before=previews;input('metaYoutubeUrl','https://example.com');assert.equal(previews,before);
input('metaSpotifyUrl','https://open.spotify.com/track/x');assert.equal(record.spotifyUrl,'');assert.equal(ctx.validateRecordMetadata(ctx.recordMetadataFormValue(),record,ctx.projectData).error,'spotify-configuration');
ctx.projectData.project.spotifyClientId='client';input('metaSpotifyUrl','https://open.spotify.com/track/x');assert(record.spotifyUrl);
ctx.projectData.pdfTabs.push({id:'taken'});input('metaTitle','Taken');assert(!ctx.finishRecordIdentityEdit());assert.equal(record.title,'New song');assert.equal(controls.metaTitle.value,'New song');
input('metaTitle','Available');assert(ctx.finishRecordIdentityEdit());assert.equal(record.id,'available');assert(changes.every(change=>change.classification==='edit'));
ctx.draftRecord={id:'',kind:'native',title:'',artist:'',tags:['native'],groups:[],sections:[]};ctx.current='__new__';controls.metaTitle.value='';controls.metaSpotifyUrl.value='';input('metaDescription','draft text');assert.equal(ctx.draftRecord.description,'draft text');assert(!ctx.projectData.nativeTabs.includes(ctx.draftRecord));
const pdf={id:'pdf',kind:'pdf',title:'Pdf',artist:'',tags:['pdf'],groups:[],data:'payload',fileName:'x.pdf',pageCount:3};ctx.projectData.pdfTabs.push(pdf);ctx.activeKind='pdf';ctx.current='pdf';controls.metaTitle.value='Pdf';controls.metaTags.value='pdf';input('metaTitle','Pdf revised');assert(ctx.finishRecordIdentityEdit());assert.equal(pdf.id,'pdf-revised');assert.equal(pdf.data,'payload');assert.equal(pdf.fileName,'x.pdf');assert.equal(pdf.pageCount,3);
// The common boundary sends a completed identity edit as one history entry.
ctx.activeKind='native';ctx.current=record.id;controls.metaTitle.value=record.title;controls.metaArtist.value=record.artist;controls.metaTags.value='native';controls.metaSpotifyUrl.value=record.spotifyUrl;controls.metaTuning.value='Standard';
vm.runInContext('var identityHistory=createTabHistory(syncEditorSession());FretFlowChangeCoordinator.completion=change=>identityHistory.consume(change)',ctx);
input('metaTitle','Combined');input('metaArtist','Artist');
assert.equal(vm.runInContext('identityHistory.stats().undo',ctx),0);assert(ctx.finishRecordIdentityEdit());
assert.equal(vm.runInContext('identityHistory.stats().undo',ctx),1);
const undo=vm.runInContext("identityHistory.prepare('undo')",ctx);assert.equal(undo.target.title,'Available');assert.equal(undo.target.artist,'');assert.equal(undo.target.id,'available');
console.log('Round 4: production metadata validation and mutation handlers passed');
// Exercise production listener ordering: pointerdown, identity blur, then Save.
const listeners={},events={};let finishCalls=0,saveCalls=0;
const saveCtx={editor:{addEventListener:(type,fn)=>listeners[type]=fn},document:{addEventListener:(type,fn)=>events[type]=fn},buildApp:{},saveAsApp:{},builderUndo:{},builderRedo:{},applyRecordMetadataInput(){},finishRecordIdentityEdit:()=>{finishCalls++;return false},commitCurrentEditorMetadata:()=>{throw Error('rejected save reached persistence validation')},saveProjectDocument:()=>{saveCalls++},saveProjectAs:()=>{saveCalls++},replayTabHistory(){},alert(){}};
vm.createContext(saveCtx);vm.runInContext(between('let identityPointerActive=false', '\nexportStandaloneApp.onclick='),saveCtx);
events.pointerdown({target:{closest:()=>true}});listeners.focusout({target:{id:'metaTitle',isConnected:true},relatedTarget:saveCtx.buildApp});saveCtx.buildApp.onclick();
assert.equal(finishCalls,1);assert.equal(saveCalls,0);
events.pointerdown({target:{closest:()=>true}});listeners.focusout({target:{id:'metaArtist',isConnected:true},relatedTarget:saveCtx.saveAsApp});saveCtx.saveAsApp.onclick();assert.equal(finishCalls,2);assert.equal(saveCalls,0);
console.log('Round 4: failed identity validation aborts the triggering Save and Save As clicks');
