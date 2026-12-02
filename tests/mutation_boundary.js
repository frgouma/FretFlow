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
vm.runInContext(`
current='b';applicationMode='builder';syncEditorSession();FretFlowChangeDiagnostics.enable();FretFlowChangeDiagnostics.clear();FretFlowChangeDiagnostics.observe('baseline');
editorMutation('outer',()=>{get().title='inside';FretFlowChangeDiagnostics.observe('inside');editorMutation('nested',()=>{get().artist='nested'})});
FretFlowChangeDiagnostics.observe('after');assert.equal(FretFlowChangeDiagnostics.events().filter(e=>e.type==='coverage-unaccounted').length,0);
get().title='unregistered-private';FretFlowChangeDiagnostics.observe('test');FretFlowChangeDiagnostics.observe('again');assert.equal(FretFlowChangeDiagnostics.events().filter(e=>e.type==='coverage-unaccounted').length,1);
editorReplay('undo',()=>{get().title='restored'});editorReplay('redo',()=>{get().title='redone'});editorReplay('undo',()=>{});
const replay=FretFlowChangeDiagnostics.events().filter(e=>e.classification==='replay');assert.deepEqual(Array.from(replay,e=>e.operation),['undo','redo','undo']);assert.equal(replay[2].type,'boundary-noop');
assert(!JSON.stringify(FretFlowChangeDiagnostics.events()).includes('unregistered-private'));
`,ctx);
// Exercise actual component handlers with the real boundary and diagnostics.
vm.runInContext([
  between('function syncAmpValueControl(', 'function common('),
  between('function shapeRange(', 'function percentPosition('),
  between('function percentPosition(', 'function simpleRiffEditor('),
  between('function moveSection(', 'function chordOptionGroups('),
  between('function removeSection(', 'function chordLineStartImpl('),
  between('function riffNote(', 'function addRiffNote('),
  between('function chordMeasure(si,', '\nfunction chordHistoryAction(')
].join('\n'),ctx);
Object.assign(ctx,{structuredClone,schedulePreview(){},commitRiffHistory(){},normalizeShapeboxSection:s=>s,mutateRiffWithOptionalTransaction:(si,label,action)=>action(ctx.projectData.nativeTabs.find(r=>r.id===ctx.current).sections[si]),ensureSimpleRiffLines:s=>s.lines,ensureRiffMeasures:l=>l.measures});
ctx.FretFlow.AMP_KNOB_FIELDS=[{key:'gain'}];ctx.FretFlow.normalizeAmpValue=Number;
vm.runInContext(`
current='b';const r=get();r.ampPresets=[{gain:1,effects:[{type:'Chorus',level:1}]}];
r.sections=[{type:'text',text:''},{type:'shapebox',markers:[{label:''}],guides:[]},{type:'simpleriff',lines:[{measures:[{notes:[{fret:'0'}]}]}]},{type:'chordsection',lines:[{measures:[{chords:[]}]}]}];
FretFlowChangeDiagnostics.clear();const token=syncEditorSession().token;
sec(0,'text','A');sec(0,'text','AB');sec(0,'text','AB');
shapeMarker(1,0,'label','5');riffNote(2,0,0,0,'fret','3');chordMeasure(3,0,0,'strum','DU');
setAmpPresetValue(0,'gain',20);setAmpEffectValue(0,0,9);duplicateSection(0);moveSection(1,1);secBar(0,null,'marker','segno');
const entries=FretFlowChangeDiagnostics.events().filter(e=>e.type.startsWith('boundary-'));
assert.deepEqual(Array.from(entries,e=>e.operation),['sec','sec','sec','shapeMarker','riffNote','chordMeasure','setAmpPresetValue','setAmpEffectValue','duplicateSection','moveSection','secBar']);
assert.equal(entries[2].type,'boundary-noop');assert(entries.every(e=>e.sessionToken===token&&e.recordId==='b'));assert.equal(entries.filter(e=>e.operation==='secBar').length,1);
`,ctx);
Object.assign(ctx,{defaultFretFilename:()=> 'test.fret',fretSerialization:()=> '{}',beginWorkingDocumentSave(){},completeWorkingDocumentSave(){},resetWorkingDocumentSaveFeedback(){},rememberProjectBaseline(){},updateLauncherProjectStatus(){},saveFretDownload(){},writeFretHandle:async()=>{},isPickerCancellation:()=>false,projectDocument:{fileHandle:null},activeProjectSourceName:''});
(async()=>{
  ctx.current='b';const before=vm.runInContext('syncEditorSession()',ctx);assert(before);
  await ctx.saveProjectAs();assert.strictEqual(vm.runInContext('syncEditorSession()',ctx),before);
  ctx.projectDocument.fileHandle={};await ctx.saveProjectDocument();assert.strictEqual(vm.runInContext('syncEditorSession()',ctx),before);
  console.log('Mutation boundary: nested commands, diagnostics, sessions and editor entry points passed');
})().catch(error=>{console.error(error);process.exitCode=1});
