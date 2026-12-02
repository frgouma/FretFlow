// Simulate native event callbacks, including a microtask checkpoint between capture and target.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const s=html.indexOf(a),e=html.indexOf(b,s);assert(s>=0&&e>s,a);return html.slice(s,e)}
const code=[between('// Foundations for a future coordinator;','const editorSessions=createEditorSessionFoundation();'),between('function syncAmpValueControl(', 'function setAmpEffectType('),between('function inputRiffGroupSlider(', '\nfunction commitRiffGroupSlider('),between('function removeSection(', '\nfunction chordLineStartImpl(')].join('\n');
const ctx={assert,console,queueMicrotask,setTimeout,structuredClone,schedulePreview(){},commitRiffHistory(){},render(){},FretFlow:{AMP_KNOB_FIELDS:[{key:'gain'}],normalizeAmpValue:Number},mutateRiffWithOptionalTransaction:(si,label,action)=>action(ctx.record.sections[si]),ensureSimpleRiffLines:s=>s.lines,ensureRiffMeasures:l=>l.measures,percentPosition:v=>String(v)+'%'};
ctx.riffMeasureAt=()=>ctx.record.sections[0].lines[0].measures[0];
ctx.beginRiffGroupSlider=(si,li,mi,kind)=>{if(!ctx.riffGroupDrag){const measure=ctx.riffMeasureAt();ctx.riffGroupDrag={measure,kind,notes:measure.notes,baseline:measure.notes.map(note=>parseFloat(note.position))}}return true};
ctx.applyRiffGroupTransform=(measure,notes,baseline,kind,value)=>{notes[0].position=(baseline[0]+Number(value))+'%';return true};ctx.updateRiffNotePositionFields=()=>{};
vm.createContext(ctx);vm.runInContext(code,ctx);
(async()=>{
await vm.runInContext(`(async()=>{
const project={},record={kind:'native',id:'a',ampPresets:[{gain:81}],sections:[{type:'simpleriff',lines:[{measures:[{notes:[{position:'81%'}]}]}]},{type:'text',text:''}]};
globalThis.record=record;globalThis.get=()=>record;const session={project,record,kind:'native'};
const identities=new WeakMap();globalThis.presentationIdentity=o=>{if(!identities.has(o))identities.set(o,{});return identities.get(o)};
globalThis.editorCollapseTarget=(level,si)=>level==='metadata'?record:record.sections[si];
const root={contains:()=>true,ownerDocument:{activeElement:null}};
const metadata={dataset:{collapseLevel:'metadata'},parentElement:root};
const component={dataset:{collapseLevel:'component',si:'0'},parentElement:root};
function slider(parent){return {parentElement:parent,previousElementSibling:null,isConnected:true,closest:s=>s==='[data-collapse-level]'?parent:null,matches:s=>s==='input[type="range"]'}}
const amp=slider(metadata),riff=slider(component);
const textParent={dataset:{collapseLevel:'component',si:'1'},parentElement:root};
const text={parentElement:textParent,previousElementSibling:null,isConnected:true,closest:()=>textParent,matches:s=>s.startsWith('textarea,')};
let history=createTabHistory(session),adapter=createHistoryInteractions(history,session,root);
const boundary=createTabMutationBoundary(change=>adapter.consume(change),change=>adapter.consume(change));
globalThis.editorMutation=(name,action)=>boundary(session,name,action);
function capture(type,target,extra={}){const e={type,target,...extra};adapter.capture(e);return e}
function release(type,target,extra={}){adapter.bubble({type,target,...extra})}
async function input(target,action){const e=capture('input',target);await Promise.resolve();action();adapter.bubble(e)}
function replay(direction){const ticket=history.prepare(direction);assert(ticket);restoreTabSnapshot(record,'native',ticket.target);assert(history.finish(ticket,true))}
async function drag(target,values,action){capture('pointerdown',target,{pointerType:'mouse',buttons:1});for(const value of values){await input(target,()=>action(value));await new Promise(r=>setTimeout(r,value===71?350:5))}release('pointerup',target,{pointerType:'mouse',buttons:0})}
await drag(amp,[78,71,75,53,42],v=>setAmpPresetValue(0,'gain',v,amp));assert.equal(history.stats().undo,1);replay('undo');assert.equal(record.ampPresets[0].gain,81);replay('redo');assert.equal(record.ampPresets[0].gain,42);
await drag(amp,[45,49],v=>setAmpPresetValue(0,'gain',v,amp));assert.equal(history.stats().undo,2);replay('undo');assert.equal(record.ampPresets[0].gain,42);
history=createTabHistory(session);adapter=createHistoryInteractions(history,session,root);
capture('touchstart',amp);await input(amp,()=>setAmpPresetValue(0,'gain',40,amp));await input(amp,()=>setAmpPresetValue(0,'gain',38,amp));release('touchend',amp);assert.equal(history.stats().undo,1);
capture('keydown',amp,{key:'ArrowRight'});await input(amp,()=>setAmpPresetValue(0,'gain',39,amp));await input(amp,()=>setAmpPresetValue(0,'gain',40,amp));release('keyup',amp,{key:'ArrowRight'});assert.equal(history.stats().undo,2);
capture('pointerdown',amp);await input(amp,()=>setAmpPresetValue(0,'gain',41,amp));release('pointercancel',amp);assert.equal(history.stats().undo,3);
capture('pointerdown',amp);await input(amp,()=>setAmpPresetValue(0,'gain',42,amp));root.ownerDocument.activeElement=null;capture('focusout',amp);await Promise.resolve();assert.equal(history.stats().undo,4);
history=createTabHistory(session);adapter=createHistoryInteractions(history,session,root);
await drag(riff,[-3,-10,-6,-28,-39],v=>inputRiffGroupSlider(0,0,0,'position',v));assert.equal(history.stats().undo,1);replay('undo');assert.equal(record.sections[0].lines[0].measures[0].notes[0].position,'81%');replay('redo');assert.equal(record.sections[0].lines[0].measures[0].notes[0].position,'42%');
history=createTabHistory(session);adapter=createHistoryInteractions(history,session,root);
await input(text,()=>sec(1,'text','a'));await input(text,()=>sec(1,'text','ab'));adapter.close();assert.equal(history.stats().undo,1);replay('undo');assert.equal(record.sections[1].text,'');
})()`,ctx);
console.log('Native callback ordering: Amp, riff and text grouping passed');
})().catch(error=>{console.error(error);process.exitCode=1});
