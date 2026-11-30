// Exercise production mutation paths and the existing history boundary.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start);return html.slice(start,end)}
const code=[between('function invalidateRecordHistory(', '// Capture live bindings'),between('function deleteProjectGroup(', 'function updateChordLibrarySystemPage('),between('function setAmpPresetText(', 'function syncAmpValueControl('),between('function chordTokenReferencesId(', 'function defaultRecordGroups()')].join('\n');
const ctx={assert,Set,JSON,console,projectData:null,activeKind:'native',currentChordId:'a',riffHistory:{record:null,undo:[],redo:[],transaction:null},riffGroupDrag:null,render:()=>{},restoreProjectMetadataForm:()=>{},preserveProjectMetadataForm:()=>({}),confirm:()=>true,projectGroups:()=>ctx.projectData.project.groups,get:()=>ctx.currentRecord,updateRiffHistoryControls:()=>{},chordLibrary:()=>ctx.projectData.chords.chords,chordById:id=>ctx.projectData.chords.chords.find(c=>c.id===id),FretFlow:{normalizeChordToken:t=>t&&typeof t==='object'?t:{kind:'chord',chordId:t},chordDisplayLabel:e=>e.id,normalizeAmpCategory:v=>v}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const call=s=>vm.runInContext(s,ctx);
const chord=id=>({kind:'chord',chordId:id});
const section=id=>({type:'chordsection',lines:[{measures:[{chords:[chord(id)]}]}]});
const first=section('a'),second=section('a'),other=section('b');
const one={title:'One',groups:['g'],ampPresets:[{label:'old'}],sections:[first]},two={title:'Two',groups:['g'],sections:[second]},three={title:'Three',groups:['other'],sections:[other]};
ctx.projectData={project:{groups:[{id:'g',title:'Group'}]},nativeTabs:[one,two,three],pdfTabs:[{groups:['g'],get data(){throw Error('PDF payload accessed')}}],chords:{chords:[{id:'a'},{id:'b'}]}};
ctx.currentRecord=one;ctx.riffHistory.record=one;
const entry={section:first,before:{lines:structuredClone(first.lines)},after:{lines:structuredClone(first.lines)}};ctx.riffHistory.undo=[entry];
const changes=[];const invalidate=ctx.invalidateRecordHistory;ctx.invalidateRecordHistory=(record,sections)=>{changes.push([record,sections]);return invalidate(record,sections)};
ctx.confirm=()=>false;call('deleteChord()');assert.equal(ctx.riffHistory.undo.length,1);assert.equal(changes.length,0);
ctx.confirm=()=>true;call('deleteChord()');assert.equal(ctx.riffHistory.undo.length,0);assert.deepEqual(first.lines[0].measures[0].chords,[]);assert.deepEqual(second.lines[0].measures[0].chords,[]);assert.equal(other.lines[0].measures[0].chords.length,1);assert.deepEqual(changes.map(x=>x[0]),[one,two]);assert.equal(changes[1][1][0],second);
// A chord absent from live data can still be resurrected by an old snapshot.
ctx.projectData.chords.chords.push({id:'a'});ctx.currentChordId='a';ctx.riffHistory.undo=[entry];changes.length=0;call('deleteChord()');assert.equal(ctx.riffHistory.undo.length,0);assert.deepEqual(changes.map(x=>x[0]),[one]);
ctx.riffHistory.undo=[{section:other}];changes.length=0;call('deleteProjectGroup(4)');assert.equal(changes.length,0);call('deleteProjectGroup(0)');assert.deepEqual(changes.map(x=>x[0]),[one,two,ctx.projectData.pdfTabs[0]]);assert.equal(ctx.riffHistory.undo.length,1);assert.deepEqual(three.groups,['other']);
// Unrelated changes and unchanged Amp values do not invalidate section snapshots.
ctx.currentRecord=one;call("setAmpPresetText(0,'label','old')");assert.equal(one.ampPresets[0].label,'old');call("setAmpPresetText(0,'label','new')");assert.equal(one.ampPresets[0].label,'new');assert.equal(ctx.riffHistory.undo.length,1);
ctx.invalidateRecordHistory(two,[other]);assert.equal(ctx.riffHistory.undo.length,1);ctx.invalidateRecordHistory(one,[first]);assert.equal(ctx.riffHistory.undo.length,1);ctx.invalidateRecordHistory(one,[other]);assert.equal(ctx.riffHistory.undo.length,0);
assert(!JSON.stringify(one).includes('riffHistory'));assert(!JSON.stringify(one).includes('invalidateRecordHistory'));
console.log('Phase B2.1a: cross-tab mutations and section history invalidation passed');
// Exercise the production musical engine across an unrelated Amp edit.
const music={type:'chordsection',lines:[{measures:[{chords:[chord('b')]}]}]},record={sections:[music],ampPresets:[{label:'old'}]};
const musical={structuredClone,JSON,Set,WeakMap,document:{querySelectorAll:()=>[]},activeKind:'native',get:()=>record,render:()=>{},captureMetadataForm:()=>null,restoreRecordMetadataForm:()=>{},editorCollapsed:()=>false,editorCollapseState:{line:new WeakMap(),measure:new WeakMap()},chordEditorState:new WeakMap(),riffHistory:{record:null,undo:[],redo:[],transaction:null},riffSelection:{record:null,measure:null,notes:new Set()},riffGroupDrag:null,RIFF_HISTORY_LIMIT:100,FretFlow:{normalizeAmpCategory:v=>v}};
vm.createContext(musical);vm.runInContext(between('function ensureRiffEditorContext()', 'function riffMeasureAt(')+between('function setAmpPresetText(', 'function syncAmpValueControl('),musical);
vm.runInContext("runRiffEdit(0,'change',s=>{s.lines[0].measures[0].chords.push({kind:'chord',chordId:'c'})});setAmpPresetText(0,'label','new');undoRiffEdit()",musical);
assert.equal(record.ampPresets[0].label,'new');assert.equal(music.lines[0].measures[0].chords.length,1);
vm.runInContext('redoRiffEdit()',musical);assert.equal(music.lines[0].measures[0].chords.length,2);
console.log('Phase B2.1a: production musical Undo/Redo survives unrelated Amp edit');
// Component creation affects only the selected record and preserves musical history.
const componentCtx={get:()=>one,render:()=>{},revealEditorSection:()=>{}};
vm.createContext(componentCtx);vm.runInContext(between('function addSection(', 'function moveSection('),componentCtx);
const otherBefore=JSON.stringify(two);vm.runInContext("addSection('text')",componentCtx);assert.equal(one.sections.at(-1).type,'text');assert.equal(JSON.stringify(two),otherBefore);
console.log('Phase B2.1a: component creation remains tab-local');
