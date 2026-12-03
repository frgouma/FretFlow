// Exercise the production Tab/Riff renderer for isolated and first notes.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
const start=html.indexOf('class SimpleRiffMeasure extends MusicMeasure'),end=html.indexOf('/* COMPONENT: RiffSectionComponent */',start);
assert(start>=0&&end>start);
const node=()=>({style:{},attributes:{},setAttribute(name,value){this.attributes[name]=String(value)}});
const context={assert,MusicMeasure:class {},TabCanvas:class {},document:{createElement:node,createElementNS:node}};
vm.createContext(context);
vm.runInContext(html.slice(start,end)+`\nconst measure=Object.create(SimpleRiffMeasure.prototype);
for (const [type,path] of [['slideInUp','M0 8 L16 0'],['slideInDown','M0 0 L16 8']]) {
  const box={children:[],appendChild(node){this.children.push(node)}};
  const note={type,_x:40,_y:18,string:1,fret:'12',_measureIndex:0,_noteIndex:0};
  measure.renderTechnique(box,note,[note]);
  assert.equal(box.children.length,1);
  const marker=box.children[0];
  assert(marker.attributes.class.includes('technique-path '+type));
  assert.equal(marker.attributes.width,'16');assert.equal(marker.attributes.height,'8');
  assert(marker.innerHTML.includes('d="'+path+'"'));assert(marker.innerHTML.includes('stroke-width="1.6"'));
  assert(!marker.innerHTML.includes('slide-line-mask'));
  assert.equal(parseFloat(marker.style.left),40-measure.noteHalfWidth(note)-18);
  assert.equal(marker.style.top,'14px');
}
for (const [type,glyph] of [['slideOutUp','/'],['slideOutDown','\\\\']]) {
  const box={children:[],appendChild(node){this.children.push(node)}};
  measure.renderTechnique(box,{type,_x:40,_y:18,string:1,fret:'3'},[]);
  assert.equal(box.children[0].style.left,'48px');assert(box.children[0].innerHTML.includes('>'+glyph+'</span>'));
}`,context);
console.log('Slide in: shallow SVG strokes, isolated first note, and slide-out compatibility passed');
