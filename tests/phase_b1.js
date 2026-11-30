// Exercise the production identity and presentation bindings without a browser.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start);return html.slice(start,end)}
const code=[between('let presentationIdentityMap=new WeakMap();','const editorOverviewInitialized='),between('const chordEditorState=new WeakMap();','function chordMeasureEditor('),between('const riffSelection={','function ensureRiffEditorContext()')].join('\n');
const ctx={assert,structuredClone};vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`
const make=()=>({type:'simpleriff',lines:[{measures:[{notes:[{fret:'0'},{fret:'0'}]}]},{measures:[{notes:[{fret:'0'},{fret:'0'}]}]}]});
const record={sections:[make(),make()]},other={sections:[make()]};
const a=record.sections[0],b=record.sections[1],row=a.lines[0],row2=a.lines[1],measure=row.measures[0],note=measure.notes[1];
assert.notStrictEqual(presentationIdentity(row),presentationIdentity(row2));
editorCollapseState.component.set(a,true);editorCollapseState.component.set(b,false);
editorCollapseState.line.set(row,false);editorCollapseState.line.set(row2,true);
editorCollapseState.measure.set(measure,false);chordEditorState.set(measure,{pending:true});riffMeasureFeedback.set(measure,'feedback');
riffSelection.record=record;riffSelection.measure=measure;riffSelection.notes.add(note);
const aToken=presentationIdentity(a),rowToken=presentationIdentity(row);
record.sections.reverse();a.lines.reverse();
assert.strictEqual(presentationIdentity(a),aToken);assert.strictEqual(presentationIdentity(row),rowToken);
assert.strictEqual(editorCollapseState.component.get(a),true);assert.strictEqual(editorCollapseState.line.get(row),false);
const duplicate=structuredClone(a);assert.notStrictEqual(presentationIdentity(duplicate),aToken);assert.notStrictEqual(presentationIdentity(duplicate.lines[1]),rowToken);
const tree=presentationIdentityTree(record),state=captureNativePresentation(record);
record.sections=structuredClone(record.sections);
assert(rebindNativePresentation(record,tree,state));
const restoredB=record.sections[0],restoredA=record.sections[1],restoredRow=restoredA.lines[1],restoredMeasure=restoredRow.measures[0];
assert.strictEqual(presentationIdentity(restoredA),aToken);assert.strictEqual(presentationIdentity(restoredRow),rowToken);
assert.strictEqual(editorCollapseState.component.get(restoredA),true);assert.strictEqual(editorCollapseState.component.get(restoredB),false);
assert.strictEqual(editorCollapseState.line.get(restoredRow),false);assert.strictEqual(editorCollapseState.line.get(restoredA.lines[0]),true);
assert.strictEqual(editorCollapseState.measure.get(restoredMeasure),false);assert.strictEqual(chordEditorState.get(restoredMeasure).pending,true);assert.strictEqual(riffMeasureFeedback.get(restoredMeasure),'feedback');
assert.strictEqual(riffSelection.measure,restoredMeasure);assert(riffSelection.notes.has(restoredMeasure.notes[1]));assert(!riffSelection.notes.has(restoredMeasure.notes[0]));
const deletedTree=presentationIdentityTree(record),live=captureNativePresentation(record);
// Remove the selected note and its corresponding token, retaining an identical note.
record.sections=structuredClone(record.sections);record.sections[1].lines[1].measures[0].notes.splice(1,1);deletedTree[1].children[1].children[0].children.splice(1,1);
rebindNativePresentation(record,deletedTree,live);assert.strictEqual(riffSelection.notes.size,0);assert.strictEqual(riffSelection.measure,record.sections[1].lines[1].measures[0]);
const measureTree=presentationIdentityTree(record),measureState=captureNativePresentation(record);
record.sections=structuredClone(record.sections);record.sections[1].lines[1].measures.splice(0,1);measureTree[1].children[1].children.splice(0,1);
rebindNativePresentation(record,measureTree,measureState);assert.strictEqual(riffSelection.measure,null);assert.strictEqual(riffSelection.notes.size,0);
const otherTree=presentationIdentityTree(other);assert.strictEqual(rebindNativePresentation(other,otherTree,live),false);assert(!editorCollapseState.component.has(other.sections[0]));
const before=JSON.stringify(record);assert(!before.includes('token'));assert(!before.includes('pending'));assert(!before.includes('feedback'));
const old=presentationIdentity(record.sections[0]);resetPresentationIdentities();assert.notStrictEqual(presentationIdentity(record.sections[0]),old);assert.strictEqual(rebindNativePresentation(record,deletedTree,live),false);
`,ctx);
console.log('Phase B1: production presentation identity binding passed');
