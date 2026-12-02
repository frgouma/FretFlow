// Exercise the production boundary, diagnostics and representative editor commands.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start,a);return html.slice(start,end)}
const code=[between('// Foundations for a future coordinator;','// Raw form values remain distinct'),between('function get(){','let previewTimer=null;'),between('function select(id){','function renderActions(){'),between('function setAmpPresetText(', 'function syncAmpValueControl('),between('function addSection(', '\nfunction moveSection('),between('function commitCurrentRecordMetadata(', '\nfunction pdfEditor('),between('function setApplicationMode(', '\nfunction activeProjectName('),between('async function saveProjectAs()', '\nasync function exportStandaloneDocument()')].join('\n');
const ctx={assert,performance:{now:()=>1},window:{scrollTo(){},scrollX:0},document:{body:{dataset:{}},title:''},applicationLauncher:{},applicationViewer:{},builderApp:{},initializeEditorWorkspace(){},restoreApplicationScroll(){},updateLauncherProjectStatus(){},requestAnimationFrame(){},clearTimeout(){},setTimeout(){},clearRecordSearch(){},initializeEditorOverview(){},render(){},revealEditorSection(){},FretFlow:{normalizeAmpCategory:(v)=>v,AMP_TYPES:[],AMP_BOOSTER_TYPES:[]},pdfImportGeneration:0,applicationMode:'builder',activeKind:'native',current:'a',draftRecord:null,projectData:{nativeTabs:[{id:'a',sections:[],ampPresets:[{label:'old'}]},{id:'b',sections:[]}],pdfTabs:[]}};
ctx.recordMetadataFormValue=()=>({title:'Draft'});ctx.validateRecordMetadata=()=>({candidate:{id:'draft',title:'Draft'}});ctx.FretFlow.normalizeAmpPresets=p=>p;ctx.FretFlow.canonicalizeProjectTags=()=>{};
ctx.records=()=>ctx.activeKind==='native'?ctx.projectData.nativeTabs:ctx.projectData.pdfTabs;
vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`
const session=syncEditorSession(),original=get();
const calls=[],noops=[];const run=createTabMutationBoundary(change=>calls.push(change),change=>noops.push(change));
assert.strictEqual(run(session,'outer',()=>{original.x=1;return run(session,'inner',()=>{original.y=2;return 42})}),42);
assert.equal(calls.length,1);assert.equal(calls[0].operation,'outer');assert(calls[0].changed);assert.equal(calls[0].before.x,undefined);assert.equal(calls[0].after.y,2);assert.strictEqual(get(),original);
assert.equal(run(session,'noop',()=>7),7);assert.equal(calls.length,1);assert.equal(noops.length,1);assert.equal(noops[0].changed,false);
assert.throws(()=>run(session,'exception',()=>{original.x=3;throw Error('test')}),/test/);assert(calls[1].changed);
run(session,'after exception',()=>{original.x=4});assert.equal(calls[2].operation,'after exception');
const pdf={id:'pdf'};for(const key of ['data','fileName','pageCount'])Object.defineProperty(pdf,key,{enumerable:true,get(){throw Error('payload accessed')}});
const pdfSession={record:pdf,kind:'pdf'};run(pdfSession,'pdf',()=>{pdf.title='new'});assert(calls[3].changed);
FretFlowChangeDiagnostics.enable();FretFlowChangeDiagnostics.clear();
addSection('text');setAmpPresetText(0,'label','Lead');setAmpPresetText(0,'label','Lead');
let events=FretFlowChangeDiagnostics.events().filter(e=>e.type.startsWith('boundary-'));
assert.equal(events.length,3);assert.equal(events[0].operation,'addSection');assert.equal(events[1].operation,'setAmpPresetText');assert.equal(events[2].type,'boundary-noop');assert(events.every(e=>e.sessionToken===session.token));assert(!JSON.stringify(events).includes('Lead'));
original.title='Renamed';original.id='renamed';current='renamed';assert.strictEqual(syncEditorSession(),session);
// Local pane switches do not change the mode or object identity.
assert.strictEqual(syncEditorSession(),session);
select('b');assert(!editorSessions.isCurrent(session,projectData,original));const second=editorSessions.current();assert.strictEqual(second.record,get());
setApplicationMode('launcher');assert.equal(editorSessions.current(),null);setApplicationMode('builder');assert.notStrictEqual(editorSessions.current(),second);
const old=editorSessions.current();projectData={nativeTabs:[get()],pdfTabs:[]};syncEditorSession();assert(!editorSessions.isCurrent(old,old.project,old.record));
draftRecord={id:'',sections:[],ampPresets:[]};current='__new__';const draft=syncEditorSession();
assert(commitCurrentRecordMetadata(true));assert.strictEqual(syncEditorSession(),draft);assert.strictEqual(get(),draft.record);
goHome();assert(!editorSessions.isCurrent(draft,draft.project,draft.record));
for(let i=0;i<510;i++)FretFlowChangeDiagnostics.boundary({session:draft,operation:'bounded',changed:false});assert(FretFlowChangeDiagnostics.events().length<=500);
`,ctx);
Object.assign(ctx,{defaultFretFilename:()=> 'test.fret',fretSerialization:()=> '{}',beginWorkingDocumentSave(){},completeWorkingDocumentSave(){},resetWorkingDocumentSaveFeedback(){},rememberProjectBaseline(){},updateLauncherProjectStatus(){},saveFretDownload(){},writeFretHandle:async()=>{},isPickerCancellation:()=>false,projectDocument:{fileHandle:null},activeProjectSourceName:''});
(async()=>{
  ctx.current='b';const before=vm.runInContext('syncEditorSession()',ctx);assert(before);
  await ctx.saveProjectAs();assert.strictEqual(vm.runInContext('syncEditorSession()',ctx),before);
  ctx.projectDocument.fileHandle={};await ctx.saveProjectDocument();assert.strictEqual(vm.runInContext('syncEditorSession()',ctx),before);
  console.log('Mutation boundary: nested commands, diagnostics, sessions and editor entry points passed');
})().catch(error=>{console.error(error);process.exitCode=1});
