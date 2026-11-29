'use strict';
const assert = require('node:assert/strict');
const Controller = require('../../assets/js/spotify-playback-controller.js');
const {Clock, SpotifySimulator} = require('./simulator.js');
const context = {contextId:'tab', trackId:'song', trackUri:'spotify:track:song', durationMs:100000};
const eligible = id => ({id, is_restricted:false});
function setup() { const clock=new Clock(), api=new SpotifySimulator(clock), c=new Controller({api,clock}); c.selectContext(context); return {clock,api,c}; }
function play(c, reason='play') { c.requestPlayback({...context, playing:true, position:{mode:'retain'}, source:'user', reason}); }
(async()=>{
  let t=setup(); play(t.c); await t.clock.advance(1000); assert.equal(t.api.discoveries,0); assert.deepEqual(t.api.commands.map(x=>x.name),['playTrack']);
  t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=[eligible('idle')]; play(t.c); await t.clock.advance(1000); assert.equal(t.c.state,'playing'); assert.deepEqual(t.api.commands.map(x=>[x.name,x.args.deviceId]),[['playTrack','idle']]);
  for (const [devices,kind] of [[[], 'device'],[[eligible('a'),eligible('b')],'multiple-devices'],[[{id:'x',is_restricted:true}],'device']]) { t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=devices; play(t.c); await t.clock.advance(1000); assert.equal(t.c.failure.kind,kind); assert.equal(t.api.commands.length,0); }
  t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=[{id:'x',is_restricted:true},eligible('idle')]; play(t.c); await t.clock.advance(1000); assert.equal(t.c.state,'playing'); assert.equal(t.api.commands[0].args.deviceId,'idle');
  t=setup(); t.api.change({restricted:true}); t.api.devices=[eligible('idle')]; play(t.c); await t.clock.advance(1000); assert.equal(t.c.failure.kind,'restricted'); assert.equal(t.api.discoveries,0);
  t=setup(); t.api.change({trackId:'song',playing:false}); play(t.c); await t.clock.advance(1000); assert.deepEqual(t.api.commands.map(x=>x.name),['resume']);
  for (const action of ['tab','pause']) { t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=[eligible('idle')]; t.api.discoveryOptions.push({delay:100}); play(t.c); await t.clock.advance(20); if(action==='tab') t.c.selectContext({...context,contextId:'other'}); else t.c.requestPlayback({...context,playing:false,position:{mode:'retain'},source:'user',reason:'pause'}); await t.clock.advance(1000); assert.equal(t.api.commands.length,0,action); }
  t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=[eligible('idle')]; t.api.discoveryOptions.push({delay:100}); play(t.c); await t.clock.advance(20); t.api.change({deviceId:'external',trackId:'other',playing:true}); await t.clock.advance(1000); assert.equal(t.api.commands.length,0);
  t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=[eligible('idle')]; t.api.commandOptions.push({status:401},{}); play(t.c); await t.clock.advance(1000); assert.equal(t.api.refreshes,1); assert.deepEqual(t.api.commands.map(x=>x.args.deviceId),['idle','idle']); assert.equal(t.c.state,'playing');
  t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.discoveryOptions.push({status:503}); play(t.c); await t.clock.advance(1000); assert.equal(t.c.failure.kind,'http'); assert.equal(t.c.failure.status,503); assert.equal(t.api.commands.length,0);
  for (const reason of ['replay','scrub']) { t=setup(); t.api.change({deviceId:null,trackId:null}); play(t.c,reason); await t.clock.advance(1000); assert.equal(t.api.discoveries,0); }
  t=setup(); t.api.change({trackId:'song',deviceId:'original',playing:true}); let poll=t.c.observe(); await t.clock.advance(1); await poll; t.api.change({deviceId:null,trackId:null,playing:false}); t.c.loopBoundary({traversalId:1,positionMs:1000}); await t.clock.advance(1000); assert.equal(t.api.discoveries,0); assert.equal(t.api.commands.length,0);
  t=setup(); t.api.change({deviceId:null,trackId:null}); t.api.devices=[eligible('idle')]; t.api.commandOptions.push({neverApply:true,responseDelay:100}); play(t.c); await t.clock.advance(20); t.api.change({deviceId:'external',trackId:'other',playing:true}); await t.clock.advance(1000); assert.equal(t.c.state,'uncertain'); assert.equal(t.api.commands.length,1);
  console.log('Inactive startup: 16 scenarios passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
