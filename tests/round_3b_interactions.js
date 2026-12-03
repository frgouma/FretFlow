// Exercise the production interaction adapter and mutation boundary without activating Editor history.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
const start=html.indexOf('// History snapshots exclude PDF payload fields.');
const end=html.indexOf('const editorSessions=createEditorSessionFoundation();',start);
assert(start>=0&&end>start);
const ctx={assert,console,queueMicrotask,setTimeout};vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);
vm.runInContext(`
const identities=new WeakMap();function presentationIdentity(object){if(!identities.has(object))identities.set(object,{});return identities.get(object)}
function editorCollapseTarget(level,si){return level==='metadata'?testRecord:testRecord.sections[si]}
`,ctx);
(async()=>{
await vm.runInContext(`(async()=>{
const project={},record={id:'a',sections:[{text:'',number:0},{text:''}],ampPresets:[{label:'',gain:0}]};
globalThis.testRecord=record;const session={project,record,kind:'native'},history=createTabHistory(session);
class Target{
  constructor(parent=null,options={}){this.parentElement=parent;this.previousElementSibling=options.previous||null;this.dataset=options.dataset||{};this.type=options.type||'';this.tag=options.tag||'input';this.isConnected=true;this.listeners={};this.ownerDocument=parent?.ownerDocument||null}
  contains(target){for(let node=target;node;node=node.parentElement)if(node===this)return true;return false}
  closest(selector){for(let node=this;node;node=node.parentElement)if(node.dataset.collapseLevel)return node;return null}
  matches(selector){if(this.tag==='textarea')return selector.startsWith('textarea');if(this.tag!=='input')return false;if(selector==='input[type="range"]')return this.type==='range';return selector.startsWith('textarea,')&&!['checkbox','radio','range','file','button','submit'].includes(this.type)}
  addEventListener(type,fn,capture){(this.listeners[type]??=[]).push({fn,capture})}
  removeEventListener(type,fn,capture){this.listeners[type]=(this.listeners[type]||[]).filter(x=>x.fn!==fn||x.capture!==capture)}
  fire(type,event,capture){for(const x of this.listeners[type]||[])if(x.capture===capture)x.fn(event)}
}
const doc=new Target();doc.activeElement=null;const root=new Target();root.ownerDocument=doc;
function component(index){return new Target(root,{dataset:{collapseLevel:'component',si:String(index)}})}
const c0=component(0), c1=component(1), meta=new Target(root,{dataset:{collapseLevel:'metadata'}});
const field=new Target(c0), number=new Target(c0,{type:'number',previous:field}), other=new Target(c1), amp=new Target(meta), slider=new Target(meta,{type:'range',previous:amp}), slider2=new Target(meta,{type:'range',previous:slider});
const save=new Target(),saveAs=new Target(),adapter=createHistoryInteractions(history,session,root);
adapter.connect(doc,[save,saveAs]);
const boundary=createTabMutationBoundary(change=>adapter.consume(change),change=>adapter.consume(change));
function event(type,target,extra={},mutation=null){const e={type,target,...extra};root.fire(type,e,true);if(mutation)boundary(session,'edit',mutation);root.fire(type,e,false);doc.fire(type,e,false)}
function control(button){button.fire('click',{type:'click',target:button},true)}
function input(target,action){event('input',target,{},action)}
function finish(){adapter.close()}
function state(){return history.stats()}
input(field,()=>record.sections[0].text='a');await new Promise(resolve=>setTimeout(resolve,400));input(field,()=>record.sections[0].text='ab');assert.equal(state().undo,0);assert(state().transaction);
input(number,()=>record.sections[0].number=1);assert.equal(state().undo,1);input(number,()=>record.sections[0].number=12);control(save);assert.equal(state().undo,2);
input(amp,()=>record.ampPresets[0].label='L');input(amp,()=>record.ampPresets[0].label='Lead');control(saveAs);assert.equal(state().undo,3);
input(other,()=>record.sections[1].text='x');const before=state().undo;
const newC1=component(1),replacement=new Target(newC1);other.isConnected=false;event('focusout',other);await Promise.resolve();input(replacement,()=>record.sections[1].text='xy');assert.equal(state().undo,before);finish();assert.equal(state().undo,before+1);
input(field,()=>record.sections[0].text='abc');event('click',new Target(c0,{tag:'button'}),{},()=>record.sections[0].text='<b>abc</b>');assert.equal(state().undo,before+3);
event('pointerdown',slider);input(slider,()=>record.ampPresets[0].gain=1);input(slider,()=>record.ampPresets[0].gain=2);event('pointerup',slider);const sliderDepth=state().undo;
event('pointerdown',slider);input(slider,()=>record.ampPresets[0].gain=3);event('pointercancel',slider);assert.equal(state().undo,sliderDepth+1);
event('touchstart',slider);input(slider,()=>record.ampPresets[0].gain=4);input(slider,()=>record.ampPresets[0].gain=5);event('touchcancel',slider);assert.equal(state().undo,sliderDepth+2);
event('keydown',slider,{key:'ArrowRight'});input(slider,()=>record.ampPresets[0].gain=6);input(slider,()=>record.ampPresets[0].gain=7);event('keyup',slider,{key:'ArrowRight'});assert.equal(state().undo,sliderDepth+3);
event('pointerdown',slider);input(slider,()=>record.ampPresets[0].gain=8);input(slider2,()=>record.ampPresets[0].gain=9);finish();assert.equal(state().undo,sliderDepth+5);
input(field,()=>record.sections[0].text='temp');input(field,()=>record.sections[0].text='<b>abc</b>');finish();assert.equal(state().undo,sliderDepth+5);
input(field,()=>record.sections[0].text='last');doc.activeElement=null;event('focusout',field);await Promise.resolve();assert(!state().transaction);
input(field,()=>record.sections[0].text='undo');const ticket=history.prepare('undo');assert(ticket);assert(!state().transaction);history.finish(ticket,false);
const redoTicket=history.prepare('undo');restoreTabSnapshot(record,'native',redoTicket.target);history.finish(redoTicket,true);
const afterUndo=state().redo;input(field,()=>record.sections[0].text='redo request');const noRedo=history.prepare('redo');assert.equal(noRedo,null);assert(!state().transaction);assert.equal(state().redo,0);assert(afterUndo>0);
input(field,()=>record.sections[0].text='end');adapter.lifecycle('end',session);assert(!state().transaction);history.reset();assert.equal(state().undo,0);
adapter.dispose();
})()`,ctx);
console.log('Round 3B: interaction grouping passed');
})().catch(error=>{console.error(error);process.exitCode=1});
