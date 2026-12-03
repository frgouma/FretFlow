// Exercise the shared helper and production marker editors in their separate script scopes.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
const extract=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);assert(a>=0&&b>a);return html.slice(a,b)};
const context={assert,FretFlow:{},esc:value=>String(value??''),percentDisplay:value=>String(value??'').replace('%','')};
vm.createContext(context);
vm.runInContext(extract('FretFlow.voltaNumber =','FretFlow.youtubeVideoId ='),context);
vm.runInContext(extract('function riffMarkersEditor(', 'function riffBelowEditor('),context);
vm.runInContext(extract('function chordMarkerEditor(', 'function addChordMarkerImpl('),context);
vm.runInContext(extract('function markOpts(', '\nfunction notesEditor('),context);
vm.runInContext(`
const items=[{type:'volta',position:'25%',number:2},{type:'volta',position:'75%'}];
for(const markup of [chordMarkerEditor(0,0,0,{markers:items}),riffMarkersEditor(1,0,0,items)]) {
  assert.equal((markup.match(/data-volta-number/g)||[]).length,2);
  assert(markup.includes('value="2"'));assert(markup.includes('value="1"'));
  assert(markup.includes('value="volta" selected'));assert(markup.includes('25'));assert(markup.includes('75'));
}
assert.equal(FretFlow.voltaNumber(0),1);assert.equal(FretFlow.voltaNumber('4'),4);
`,context);
console.log('Volta: shared helper and both production marker editors passed');
