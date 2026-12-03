// Run the production creation and composition functions with mixed record types.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i,a);return html.slice(i,j)}
const code=[between('function validateRecordMetadata(', 'function recordMetadataFormValue('),between('FretFlow.composeProjectData =','\nFretFlow.pickStrokeSvg ='),between('function defaultRecordGroups(){','\nlet pdfImportGeneration=')].join('\n');
const oldNative={id:'old-native',title:'Old native'},oldNative2={id:'old-native-2',title:'Old native 2'},oldPdf={id:'old-pdf',title:'Old PDF'},oldPdf2={id:'old-pdf-2',title:'Old PDF 2'};
const ctx={projectData:{project:{},chords:{},nativeTabs:[oldNative,oldNative2],pdfTabs:[oldPdf,oldPdf2]},pendingNewRecordGroups:[],current:null,activeKind:'native',FretFlow:{slug:s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),normalizeProjectModel:x=>structuredClone(x),normalizeNativeData:x=>x,normalizeAmpPresets:x=>x||[]},clearRecordSearch(){},select(id){ctx.current=id},registerProjectChange(){},deliverLifecycle(){},syncEditorSession(){},requestAnimationFrame(){}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const order=()=>ctx.FretFlow.composeProjectData(ctx.projectData).appData.tabs.map(t=>t.id);
assert.deepEqual(Array.from(order()),['old-native','old-native-2','old-pdf','old-pdf-2']);
vm.runInContext('newNative()',ctx);const n1=ctx.current;assert.equal(ctx.projectData.nativeTabs[0].title,'Nieuwe tab');
vm.runInContext('newPdf()',ctx);const p1=ctx.current;assert.equal(ctx.projectData.pdfTabs[0].title,'Nieuwe tab 2');
vm.runInContext('newNative()',ctx);const n2=ctx.current;assert.equal(ctx.projectData.nativeTabs[0].title,'Nieuwe tab 3');
vm.runInContext('newPdf()',ctx);const p2=ctx.current;assert.equal(ctx.projectData.pdfTabs[0].title,'Nieuwe tab 4');
const expected=[p2,n2,p1,n1,'old-native','old-native-2','old-pdf','old-pdf-2'];
assert.deepEqual(Array.from(order()),expected);
assert.deepEqual(ctx.projectData.nativeTabs.map(t=>t.id),[n2,n1,'old-native','old-native-2']);
assert.deepEqual(ctx.projectData.pdfTabs.map(t=>t.id),[p2,p1,'old-pdf','old-pdf-2']);
ctx.projectData=JSON.parse(JSON.stringify(ctx.projectData));
assert.deepEqual(Array.from(order()),expected);
vm.runInContext('newNative()',ctx);expected.unshift(ctx.current);assert.equal(ctx.projectData.nativeTabs[0].title,'Nieuwe tab 5');
assert.deepEqual(Array.from(order()),expected);
// Existing identities from either type reserve their normalized IDs, without renaming them.
ctx.projectData={project:{},chords:{},nativeTabs:[{id:'nieuwe-tab',title:'Existing native'}],pdfTabs:[{id:'nieuwe-tab-3',title:'Existing PDF'}]};
const original=JSON.stringify(ctx.projectData);
vm.runInContext('newPdf()',ctx);assert.equal(ctx.projectData.pdfTabs[0].title,'Nieuwe tab 2');assert.equal(ctx.current,'nieuwe-tab-2');
vm.runInContext('newNative()',ctx);assert.equal(ctx.projectData.nativeTabs[0].title,'Nieuwe tab 4');assert.equal(ctx.current,'nieuwe-tab-4');
assert.equal(JSON.stringify({project:{},chords:{},nativeTabs:ctx.projectData.nativeTabs.slice(1),pdfTabs:ctx.projectData.pdfTabs.slice(1)}),original);
console.log('Round 4B: mixed identities, collision handling, order and serialized order passed');
