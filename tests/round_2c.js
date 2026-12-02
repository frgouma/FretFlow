// Exercise production shared-library paths and external signal classification.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const code=slice('function chordLibrary(){','function defaultRecordGroups()');
const events=[],tab={id:'tab',title:'Tab',sections:[{type:'chordgrid',chords:[{kind:'chord',chordId:'a'}]}]};
const ctx={diagnosticReferenceBefore:()=>[],diagnosticReferenceAfter:()=>{},structuredClone,projectData:{nativeTabs:[tab],chords:{chords:[{id:'a',code:'A',category:'c',diagram:{}}],chordCategories:[{id:'c',name:'C'}]}},currentChordId:'a',draftChord:{id:'a',code:'A',category:'c',diagram:{}},chordLibraryMessage:'',render(){},confirm:()=>true,alert(){},registerExternalChange:(operation,details)=>events.push({operation,...details}),captureTabSnapshot:r=>JSON.parse(JSON.stringify(r)),FretFlow:{normalizeChordLibrary:x=>x,normalizeChordDiagram:x=>x,normalizeChordToken:x=>x,slug:x=>x.toLowerCase(),chordDisplayLabel:x=>x.code}};
vm.createContext(ctx);vm.runInContext(code,ctx);
ctx.draftChord.code='Am';ctx.saveChord();assert.equal(events.length,1);assert.equal(events[0].operation,'chord-save');assert.deepEqual(Array.from(events[0].renderingRecordIds),['tab']);
ctx.deleteChord();assert.equal(events.length,2);assert.equal(events[1].operation,'chord-delete');assert.deepEqual(Array.from(events[1].referenceRecordIds),['tab']);assert.equal(tab.sections[0].chords.length,0);
console.log('Round 2C: shared chord rendering and reference invalidation passed');
