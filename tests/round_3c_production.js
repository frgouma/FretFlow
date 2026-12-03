// Integration of production lifecycle, completion, editor handlers and replay without a browser.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const s=html.indexOf(a),e=html.indexOf(b,s);assert(s>=0&&e>s,a);return html.slice(s,e)}
const code=[between('// History snapshots exclude PDF payload fields.','// Raw form values remain distinct'),between('function addSection(', '\nfunction moveSection('),between('function removeSection(', '\nfunction chordLineStartImpl('),between('let productionHistoryInteractions=null', '\nbuildApp.onclick=')].join('\n');
const noop=()=>{};
const controls={};for(const id of ['metaTitle','metaArtist','metaTags','metaDescription','metaSpotifyUrl','metaYoutubeUrl','metaYoutubeLabel','metaFooter','metaTuning'])controls[id]={value:''};
const button=()=>({disabled:true,title:'',addEventListener:noop,removeEventListener:noop});
const undo=button(),redo=button(),editor={contains:()=>true,addEventListener:noop,removeEventListener:noop,ownerDocument:{activeElement:null}};
const ctx={centralPreviewScheduler:{lifecycle:noop,consume:noop},previewRenderGeneration:0,assert,console,window:{},document:{getElementById:id=>controls[id],querySelectorAll:s=>s==='[data-riff-undo]'?[undo]:s==='[data-riff-redo]'?[redo]:[],addEventListener:noop,removeEventListener:noop},editor,buildApp:button(),saveAsApp:button(),builderUndo:undo,builderRedo:redo,queueMicrotask,setTimeout,requestAnimationFrame:noop,applicationMode:'builder',activeKind:'native',current:'a',draftRecord:null,builderReturnState:{tabId:'a'},projectData:{nativeTabs:[{id:'a',kind:'native',title:'A',artist:'',sections:[],ampPresets:[]}],pdfTabs:[]},render:noop,revealEditorSection:noop,schedulePreview:noop,commitRiffHistory:noop,captureEditorWorkspaceScroll:noop,restoreEditorWorkspaceScroll:noop,reportChangeFailure:noop,alert:noop};
ctx.get=()=>ctx.projectData[ctx.activeKind==='native'?'nativeTabs':'pdfTabs'].find(r=>r.id===ctx.current);
ctx.FretFlowChangeDiagnostics={boundaryStart:noop,acknowledge:noop,boundary:noop,external:noop,lifecycle:noop};
ctx.FretFlow={};
ctx.presentationIdentityTree=r=>(r.sections||[]).map(s=>s.token||null);ctx.captureNativePresentation=r=>({record:r,identityMap:ctx.identityMap,bindings:new Map()});ctx.identityMap={};ctx.rebindNativePresentation=noop;
ctx.readRecordMetadataInput=()=>({title:controls.metaTitle.value,artist:controls.metaArtist.value,tags:controls.metaTags.value,groups:[],description:'',spotifyUrl:'',youtubeUrl:'',youtubeLabel:'',footer:'',tuning:''});
ctx.recordMetadataFormValue=()=>({...ctx.readRecordMetadataInput(),tags:[]});ctx.storedRecordMetadataValue=()=>({title:ctx.get().title,artist:ctx.get().artist,tags:[],groups:[],description:'',spotifyUrl:'',youtubeUrl:'',youtubeLabel:'',footer:'',tuning:''});
const identity=new WeakMap();ctx.presentationIdentity=o=>{if(!identity.has(o))identity.set(o,{});return identity.get(o)};ctx.editorCollapseTarget=(level,si)=>level==='metadata'?ctx.get():ctx.get().sections[si];
ctx.updateRiffHistoryControls=()=>{const state=vm.runInContext('productionTabHistory?.stats()',ctx);undo.disabled=!(state?.undo||state?.transactionChanged);redo.disabled=!state?.redo||state.transactionChanged};
vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`
syncEditorSession();assert.equal(window.FretFlowHistoryDiagnostics.stats().session,1);
addSection('text');addSection('shapebox');assert.equal(window.FretFlowHistoryDiagnostics.stats().undo,2);assert(!builderUndo.disabled);
const record=get();assert(replayTabHistory('undo'));assert.strictEqual(get(),record);assert.equal(record.sections.length,1);assert(!builderRedo.disabled);
assert(replayTabHistory('redo'));assert.equal(record.sections.length,2);
sec(0,'text','hello');assert.equal(window.FretFlowHistoryDiagnostics.stats().undo,3);assert(replayTabHistory('undo'));assert.equal(record.sections[0].text,'');
sec(0,'text','different');assert.equal(window.FretFlowHistoryDiagnostics.stats().redo,0);
controlsForTest=undefined;
`,ctx);
controls.metaTitle.value='A';controls.metaArtist.value='pending';
vm.runInContext(`
editorMutation('metadata',()=>{get().title='New';get().id='new';current='new';builderReturnState.tabId='new'});
assert(replayTabHistory('undo'));assert.equal(get().title,'A');assert.equal(current,'a');assert.equal(builderReturnState.tabId,'a');
assert.equal(window.FretFlowHistoryDiagnostics.stats().redo,1);
registerExternalChange('render-only',{renderingRecords:[get()]});assert.equal(window.FretFlowHistoryDiagnostics.stats().redo,1);
registerExternalChange('references',{referenceRecords:[get()]});assert.equal(window.FretFlowHistoryDiagnostics.stats().undo,0);assert.equal(window.FretFlowHistoryDiagnostics.stats().redo,0);
const component={dataset:{collapseLevel:'component',si:'0'},parentElement:editor};
const field={parentElement:component,previousElementSibling:null,isConnected:true,closest:()=>component,matches:s=>s.startsWith('textarea,')};
function input(value){const event={type:'input',target:field};productionHistoryInteractions.capture(event);sec(0,'text',value);productionHistoryInteractions.bubble(event)}
input('x');input('xy');assert(window.FretFlowHistoryDiagnostics.stats().transaction);productionHistoryInteractions.close();assert.equal(window.FretFlowHistoryDiagnostics.stats().undo,1);
assert(replayTabHistory('undo'));assert.equal(get().sections[0].text,'different');
applicationMode='viewer';syncEditorSession();assert.equal(window.FretFlowHistoryDiagnostics.stats().session,null);
const pdf={id:'p',kind:'pdf',title:'PDF',artist:'',data:'original',fileName:'old.pdf',pageCount:1};projectData.pdfTabs.push(pdf);activeKind='pdf';current='p';applicationMode='builder';syncEditorSession();
editorMutation('metadata',()=>{pdf.title='PDF changed'});runTabMutation(editorSessions.current(),'pdf-content',()=>{pdf.data='new';pdf.fileName='new.pdf';pdf.pageCount=8},'external',{content:true});
assert.equal(window.FretFlowHistoryDiagnostics.stats().undo,1);assert(replayTabHistory('undo'));assert.equal(pdf.title,'PDF');assert.equal(pdf.data,'new');assert.equal(pdf.fileName,'new.pdf');assert.equal(pdf.pageCount,8);
`,ctx);
assert.equal(controls.metaArtist.value,'pending');
let renderCalls=0;ctx.render=()=>{if(renderCalls++===0)throw Error('render failed')};
vm.runInContext(`
const beforeFailed=window.FretFlowHistoryDiagnostics.stats();assert(!replayTabHistory('redo'));assert.equal(get().title,'PDF');
const afterFailed=window.FretFlowHistoryDiagnostics.stats();assert.equal(afterFailed.undo,beforeFailed.undo);assert.equal(afterFailed.redo,beforeFailed.redo);
`,ctx);
console.log('Round 3C: production lifecycle, completions, handlers and replay passed');
