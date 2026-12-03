// Exercise the real mutation boundary and central scheduler with a deterministic clock.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const x=html.indexOf(a),y=html.indexOf(b,x);assert(x>=0&&y>x);return html.slice(x,y)}
const code=between('const tabHistoryExcludedPdfFields=', 'function restoreTabSnapshot(')+'\n'+between('function createTabMutationBoundary(', 'const editorSessions=')+'\n'+between('const previewNonDocumentFields=', 'const centralPreviewScheduler=');
const ctx={console,productionTabHistory:null,reportChangeFailure(){}};vm.createContext(ctx);vm.runInContext(code,ctx);
vm.runInContext(`
let time=0,id=0,queue=new Map(),events=[],renders=0;
const project={},record={id:'a',title:'A',tags:['native'],sections:[{type:'text',text:''}],ampPresets:[]},session={project,record,kind:'native'},other={};let active=session;
const scheduler=createCentralPreviewScheduler({current:()=>active,isCurrent:s=>active===s,render:()=>renders++,diagnostic:(type,s,op)=>events.push(type),draftContext:()=>null,draftRender:()=>{},now:()=>time,setTimer:(fn,delay)=>{const n=++id;queue.set(n,{fn,at:time+delay});return n},clearTimer:n=>queue.delete(n)});
function advance(ms){time+=ms;for(const [n,t] of [...queue])if(t.at<=time){queue.delete(n);t.fn()}}
const run=createTabMutationBoundary(c=>scheduler.consume(c),c=>scheduler.consume(c));
function count(t){return events.filter(x=>x===t).length}
run(session,'nested',()=>{record.sections[0].text='a';run(session,'inner',()=>record.sections[0].text='b')});assert.equal(count('central-preview-request'),1);
advance(200);run(session,'typing',()=>record.sections[0].text='c');advance(200);run(session,'slider',()=>record.sections[0].text='d');advance(240);assert.equal(renders,1);assert.equal(count('central-preview-coalesced'),2);
run(session,'noop',()=>{});run(session,'amp',()=>record.ampPresets.push({gain:1}));run(session,'links',()=>record.spotifyUrl='x');assert.equal(count('central-preview-request'),3);
run(session,'tags',()=>record.tags.push('jazz'));advance(320);assert.equal(renders,2);
run(session,'undo',()=>record.sections[0].text='b','replay');advance(320);run(session,'redo',()=>record.sections[0].text='d','replay');advance(320);assert.equal(renders,4);
run(session,'pdf',()=>{},'external',{content:true});advance(320);assert.equal(renders,5);
scheduler.consume({project,scope:'project',operation:'unrelated',invalidation:{renderingRecords:[other]}});assert.equal(queue.size,0);
scheduler.consume({project,scope:'project',operation:'chord',invalidation:{renderingRecords:[record]}});advance(320);assert.equal(renders,6);
run(session,'rename',()=>{record.id='b';record.title='B'});advance(320);assert.equal(renders,7);
run(session,'edit',()=>record.sections[0].text='e');scheduler.lifecycle({type:'end',session});assert.equal(queue.size,0);assert.equal(count('central-preview-cancelled'),1);
run(session,'edit',()=>record.sections[0].text='f');active=null;advance(320);assert.equal(count('central-preview-stale'),1);assert.equal(renders,7);
`,Object.assign(ctx,{assert}));
const handlers=between('function update(k,v)', 'function setChordField(k,v)');assert(!handlers.includes('schedulePreview('));
const editorRender=between('function render({preserveMetadata=true}', 'async function renderRecordPreview(r)');
assert(!editorRender.includes('renderRecordPreview('), 'editor-only rerenders must not render Live View');
const select=between('function select(id)', 'function goHome()');
let selected=null, previewRenders=0, editorRenders=0;
const records=[{id:'a'},{id:'b'}];
const selectionContext={records,current:null,pdfImportGeneration:0,get(){return records.find(r=>r.id===selectionContext.current)},syncEditorSession(){},initializeEditorOverview(){},render(){editorRenders++},renderRecordPreview(r){selected=r;previewRenders++}};
vm.createContext(selectionContext);vm.runInContext(select,selectionContext);
selectionContext.select('a');assert.strictEqual(selected,records[0]);assert.equal(previewRenders,1);
selectionContext.select('a');assert.equal(previewRenders,1);assert.equal(editorRenders,2);
selectionContext.select('b');assert.strictEqual(selected,records[1]);assert.equal(previewRenders,2);
console.log('Round 5: central preview relevance, debounce, invalidation and lifecycle passed');
