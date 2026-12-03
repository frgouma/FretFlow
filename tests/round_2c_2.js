// Production boundary, diagnostics, project operation and musical replay together.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function cut(a,b){const x=html.indexOf(a),y=html.indexOf(b,x);assert(x>=0&&y>x,a);return html.slice(x,y)}
const code=[cut('// History snapshots exclude PDF payload fields.','// Raw form values remain distinct'),cut('// Opt-in, ephemeral observations','let showLayoutUnits=false;'),cut('function captureProjectMetadataForm(){','function groupAssignmentEditor('),cut('function emptyRiffMeasure(', 'function riffMeasureRanges('),cut('function updateRiffHistoryControls(', 'function riffMeasureAt('),cut('function riffNote(', 'function addRiffNote('),cut('function addRiffLine(', 'function removeRiffLine(')].join('\n');
const r={id:'a',kind:'native',title:'Private title',groups:['g'],sections:[{type:'simpleriff',lines:[{measures:[{end:'100%',notes:[{position:'10%',string:6,fret:'0',type:'standard'}],labels:[],markers:[],below:[]}]}]}]};
const c={window:{},console,structuredClone,performance:{now:()=>1},setTimeout,clearTimeout,applicationMode:'builder',activeKind:'native',current:'a',draftRecord:null,projectData:{project:{groups:[{id:'g',title:'G'}]},nativeTabs:[r],pdfTabs:[]},FretFlow:{},get:()=>r,records:()=>c.projectData.nativeTabs,document:{querySelectorAll:()=>[],getElementById:()=>null},render(){},renderProjectPreview(){},schedulePreview(){},preserveProjectMetadataForm(){},restoreProjectMetadataForm(){},confirm:()=>true,captureMetadataForm(){},restoreRecordMetadataForm(){},ensureRiffEditorContext(){},riffSection:i=>r.sections[i],collapseRiffDescendants(){},clearRiffSelection(){},editorCollapsed:()=>false,editorCollapseState:{line:new WeakMap(),measure:new WeakMap()},chordEditorState:new WeakMap(),riffHistory:{undo:[],redo:[],transaction:null},RIFF_HISTORY_LIMIT:100,riffGroupDrag:null,riffSelection:{},requestAnimationFrame(){}};
c.projectGroups=()=>c.projectData.project.groups;vm.createContext(c);vm.runInContext(code,c);const run=s=>vm.runInContext(s,c),d=c.window.FretFlowChangeDiagnostics;
run('syncEditorSession()');d.enable();d.clear();
const completions=[];c.window.FretFlowChangeCoordinator.completion=e=>completions.push(e);
run("riffNote(0,0,0,0,'fret','3')");assert.equal(r.sections[0].lines[0].measures[0].notes[0].fret,'3');assert.equal(completions.at(-1).classification,'edit');
run('addRiffLine(0)');assert.equal(r.sections[0].lines.length,2);
d.observe('before-group');d.clear();run('deleteProjectGroup(0)');d.observe('after-group');assert.equal(d.events().filter(e=>e.type==='coverage-unaccounted').length,0);
r.title='unregistered';run("projectData.project.groups.push({id:'h',title:'H'});get().groups.push('h');deleteProjectGroup(0)");assert.equal(d.events().filter(e=>e.type==='coverage-unaccounted').length,1);
d.observe('settle');d.clear();
vm.runInContext(cut('FretFlow.slug =','FretFlow.normalizeChordTokens =')+'\n'+cut('function chordLibrary(){','function defaultRecordGroups()'),c);
c.projectData.chords={chordCategories:[{id:'c',name:'C'}],chords:[{id:'a',code:'A',category:'c',diagram:{}}]};c.currentChordId='a';c.draftChord=null;c.chordLibraryMessage='';r.sections.push({type:'chordgrid',chords:[{kind:'chord',chordId:'a'}]});d.observe('chord-baseline');d.clear();run('deleteChord()');d.observe('after-chord');assert.equal(d.events().filter(e=>e.type==='coverage-unaccounted').length,0);assert.equal(r.sections.at(-1).chords.length,0);
d.clear();run("editorMutation('nested',()=>{get().title='inside';FretFlowChangeDiagnostics.observe('inside');editorMutation('inner',()=>get().title='inside2')})");d.observe('after');assert.equal(d.events().filter(e=>e.type==='coverage-unaccounted').length,0);
const old=run('editorSessions.current()');run('editorSessions.end();syncEditorSession()');assert.notStrictEqual(run('editorSessions.current()'),old);d.observe('new-session');assert(d.events().some(e=>e.type==='session-end'&&e.sessionToken===old.token));
assert(!JSON.stringify(d.events()).includes('Private title'));d.disable();
console.log('Round 2C.2: production mutations, external coverage and session resets passed');
