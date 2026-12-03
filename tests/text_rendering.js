// Exercise the real TextComponent renderer, edit boundary and history snapshots.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
function between(a,b){const x=html.indexOf(a),y=html.indexOf(b,x);assert(x>=0&&y>x,a);return html.slice(x,y)}
class Element {
  constructor(tag){this.tag=tag;this.dataset={};this.style={setProperty(){}};this.classList={add(){}};this.content=null;this.html=''}
  set innerHTML(value){this.html=value;if(value.includes('text-component-content'))this.content=new Element('content')}
  get innerHTML(){return this.html}
  querySelector(selector){return selector==='.text-component-content'?this.content:null}
  getContext(){return null}
}
const ctx={assert,document:{createElement:tag=>new Element(tag)},FretFlow:{escape:s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),normalizeComponentWidth:()=> 'full',componentWidthRatio:()=>1},structuredClone,productionTabHistory:null,reportChangeFailure(){},render(){},commitRiffHistory(){}};
vm.createContext(ctx);
vm.runInContext([
 between('const Layout = {','/* COMPONENT: SeparatorComponent */'),
 between('function safeBasicTextInlineHtml(', '/* COMPONENT: TextGridComponent */'),
 between('const tabHistoryExcludedPdfFields=', '// Runtime presentation identities stay outside snapshots.'),
 between('function createTabHistory(', '// Group continuous editor interactions into history transactions.'),
 between('function createTabMutationBoundary(', 'const editorSessions='),
 between('function textEditorValue(', 'function sectionEditor('),
 between('function applyInlineFormatToTextarea(', 'function formatFooterSelection('),
 between('function removeSection(', 'function chordLineStartImpl(')
].join('\n'),ctx);
vm.runInContext(`
const record={sections:[{type:'text',title:'Title',lines:[{title:'Verse'},{text:'old <i>words</i>'}],width:'full'}]};
const session={project:{},record,kind:'native'},history=createTabHistory(session);
const mutation=createTabMutationBoundary(c=>history.consume(c),()=>{});globalThis.get=()=>record;globalThis.editorMutation=(name,action)=>mutation(session,name,action);globalThis.editorReplay=(name,action)=>mutation(session,name,action,'replay');
const component=()=>new TextComponent(record.sections[0],{}),body=()=>component().render().content.innerHTML;
assert(body().includes('old <i>words</i>'));assert.equal(textEditorValue(record.sections[0]),'<b>Verse</b>\\nold <i>words</i>');
sec(0,'text','New <b>bold</b> <i>italic</i> [[m:black|A]] [[m:outline|C]] [[m:ghost|8]]');
assert(body().includes('New <b>bold</b> <i>italic</i>'));assert(body().includes('inline-shape-marker black'));assert(body().includes('inline-shape-marker outline'));assert(body().includes('inline-shape-marker ghost'));assert(!body().includes('old <i>words</i>'));
assert.equal(record.sections[0].lines[1].text,'old <i>words</i>');assert.equal(component().bodyLines(record.sections[0])[0],record.sections[0].text);
let ticket=history.prepare('undo');restoreTabSnapshot(record,'native',ticket.target);history.finish(ticket,true);assert(body().includes('old <i>words</i>'));assert(!Object.hasOwn(record.sections[0],'text'));
ticket=history.prepare('redo');restoreTabSnapshot(record,'native',ticket.target);history.finish(ticket,true);assert(body().includes('New <b>bold</b>'));
sec(0,'text','');assert.equal(body(),'');assert.equal(textEditorValue(record.sections[0]),'');
record.sections=[{type:'text',text:'plain',title:'fresh'}];sec(0,'text','updated');assert.equal(body(),'updated');
const textarea={value:'mark',selectionStart:0,selectionEnd:4,focus(){},setRangeText(v){this.value=v}};document.getElementById=()=>textarea;FretFlow.inlineMarkerToken=(kind,label)=>'[[m:'+kind+'|'+label+']]';formatTextSelection(0,'ghost');assert.equal(record.sections[0].text,'[[m:ghost|mark]]');assert(body().includes('inline-shape-marker ghost'));
`,ctx);
console.log('Text rendering: legacy and current bodies, formatting, clearing and history passed');
// A replacement is scaled while detached, before it becomes visible.
const previewCode=between('function replaceEditorPreview(', '// Chord-library drafts use the same timer but are presentation-only.');
const order=[],node={};Object.assign(ctx,{previewRenderGeneration:0,scaleEditorPreviewPages:n=>{assert.strictEqual(n,node);order.push('scale')},preview:{replaceChildren:n=>{assert.strictEqual(n,node);order.push('install')}},editorWorkspaceScrollState:{},requestAnimationFrame:()=>{},editorWorkspaceScroller:()=>({scrollTop:12})});
vm.runInContext(previewCode,ctx);ctx.replaceEditorPreview(node);assert.deepEqual(order,['scale','install']);
