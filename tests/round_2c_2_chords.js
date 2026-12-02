// Exercise actual chord normalization and shared-library actions.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('FretFlow.html','utf8');function cut(a,b){const x=html.indexOf(a),y=html.indexOf(b,x);assert(x>=0&&y>x);return html.slice(x,y)}
const tab={id:'tab',kind:'native',title:'Tab',sections:[{type:'chordgrid',chords:[{kind:'chord',chordId:'a'},{kind:'chord',chordId:'b'}]}]};
const events=[];let confirmed=true;const c={FretFlow:{},structuredClone,projectData:{nativeTabs:[tab],chords:{chords:[{id:'a',code:'A',variantLabel:'one',category:'c',diagram:{}},{id:'b',code:'A',variantLabel:'two',category:'c',diagram:{}}],chordCategories:[{id:'c',name:'C'},{id:'d',name:'D'}]}},currentChordId:'a',draftChord:null,chordLibraryMessage:'',render(){},confirm:()=>confirmed,alert(){},registerExternalChange:(operation,details)=>events.push({operation,...details}),diagnosticReferenceBefore:()=>[],diagnosticReferenceAfter(){},captureTabSnapshot:r=>JSON.parse(JSON.stringify(r))};
vm.createContext(c);vm.runInContext(cut('FretFlow.slug =','FretFlow.normalizeChordTokens =')+'\n'+cut('function chordLibrary(){','function defaultRecordGroups()'),c);
c.draftChord=structuredClone(vm.runInContext("chordById('a')",c));c.saveChord();assert.equal(events.length,0);
c.draftChord.diagram.startFret=4;c.saveChord();assert.equal(events.at(-1).operation,'chord-save');assert.strictEqual(events.at(-1).renderingRecords[0],tab);assert.equal(events.at(-1).referenceRecords,undefined);
confirmed=false;const before=JSON.stringify(tab);c.deleteChord();assert.equal(JSON.stringify(tab),before);assert.equal(events.length,1);
confirmed=true;c.deleteChord();assert.equal(events.at(-1).operation,'chord-delete');assert.strictEqual(events.at(-1).referenceRecords[0],tab);assert.deepEqual(tab.sections[0].chords,[{kind:'chord',chordId:'b'}]);assert.equal(vm.runInContext("FretFlow.normalizeChordToken({kind:'chord',chordId:'b'},projectData.chords).chordId",c),'b');
c.renameChordCategory('c','Renamed');assert.equal(events.at(-1).operation,'chord-category-rename');assert.equal(vm.runInContext("chordCategories().find(x=>x.id==='c').name",c),'Renamed');
console.log('Round 2C.2: production chord normalization and reference changes passed');
