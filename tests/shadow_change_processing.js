const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
const code=html.slice(html.indexOf('// Opt-in, ephemeral observations'),html.indexOf('let previewTimer=null;'));
let clock=0,nextTimer=0,timers=new Map(),values;
const record={id:'a',title:'A',artist:'',sections:[],ampPresets:[],custom:{x:1}};
const project={nativeTabs:[record],pdfTabs:[],project:{spotifyClientId:'client'}};
const ctx={window:{},performance:{now:()=>clock},applicationMode:'builder',activeKind:'native',current:'a',projectData:project,record,get(){return ctx.record},recordMetadataFormValue:()=>values,FretFlow:{slug:s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')},setTimeout(fn,delay){let id=++nextTimer;timers.set(id,{fn,at:clock+delay});return id},clearTimeout:id=>timers.delete(id)};
vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('const tabHistoryExcludedPdfFields='),html.indexOf('function restoreTabSnapshot('))+'\n'+code,ctx);
const d=ctx.window.FretFlowChangeDiagnostics,ev=()=>d.events(),count=t=>ev().filter(e=>e.type===t).length;
function advance(ms){clock+=ms;for(const [id,t] of [...timers])if(t.at<=clock){timers.delete(id);t.fn()}}
function action(type,target,fn){const e={type,target};d.begin(e);fn();d.observe('test');d.end(e)}
const input={matches:s=>s.startsWith('textarea,input:')},button={matches:()=>false},meta={matches:s=>s.startsWith('textarea,input:')||s.startsWith('[id^=')};
assert.equal(d.summary().enabled,false);d.enable();
const original=JSON.stringify(record);assert.equal(JSON.stringify(record),original);
action('click',button,()=>record.sections.push({type:'simpleriff',lines:[]}));assert.equal(count('shadow-preview-needed'),1);assert.equal(d.compare().shadow.history,1);
action('click',button,()=>record.sections.push({type:'shapebox',markers:[]}));assert.equal(count('shadow-preview-needed'),2);
record.sections.push({type:'text',text:''});d.observe('render');
action('input',input,()=>record.sections[2].text='a');advance(100);action('input',input,()=>record.sections[2].text='ab');assert(count('shadow-transaction-merged')>=1);advance(320);const beforeAmp=count('shadow-preview-needed');
action('input',input,()=>record.ampPresets.push({label:'private'}));advance(320);assert.equal(count('shadow-preview-needed'),beforeAmp);assert(count('shadow-preview-skipped')>=1);
values={title:'New',artist:'',tags:[],groups:[],description:'',spotifyUrl:'',youtubeUrl:'',youtubeLabel:'',footer:'',tuning:undefined};
action('input',meta,()=>{});values.title='Newer';action('input',meta,()=>{});assert(count('shadow-metadata-valid')>=2);assert.equal(record.title,'A');advance(320);const hist=d.compare().shadow.history;
record.title='Newer';record.id='newer';record.tags=[];record.groups=[];record.description='';record.spotifyUrl='';record.youtubeUrl='';record.youtubeLabel='';record.footer='';d.observe('render');assert.equal(d.compare().shadow.history,hist);assert(count('shadow-actual-confirmed')>=1);
values.title='';action('input',meta,()=>{});assert.equal(record.title,'Newer');assert.equal(count('shadow-metadata-invalid'),1);
let prior=count('shadow-change');d.observe('test');assert.equal(count('shadow-change'),prior);
for(let i=0;i<30;i++)action('click',button,()=>{record.custom.x++});assert.equal(d.compare().shadow.history,20);assert(!JSON.stringify(project).includes('shadow'));
const pdf={id:'pdf',title:'PDF',footer:'',get data(){throw Error('payload')},get fileName(){throw Error('filename')},get pageCount(){throw Error('pages')}};project.pdfTabs.push(pdf);ctx.record=pdf;ctx.activeKind='pdf';d.observe('switch');assert.equal(d.compare().shadow.history,0);
action('click',button,()=>pdf.footer='x');assert.equal(d.compare().shadow.history,1);d.observe('pdf-protected-change');assert.equal(d.compare().shadow.history,1);
ctx.applicationMode='viewer';d.observe('mode');assert.equal(d.compare().shadow,null);d.disable();assert.equal(d.summary().enabled,false);
assert(!JSON.stringify(ev()).includes('private'));console.log('Shadow coordinator: generic changes, grouping, metadata, PDF and session checks passed');
