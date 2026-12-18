import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {GAMES} from './games.mjs';

const cli=fileURLToPath(new URL('./game-tools.mjs',import.meta.url));
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'dziki-checks-'));
 t.after(()=>{assert.ok(resolve(root).startsWith(resolve(tmpdir())+'\\')||resolve(root).startsWith(resolve(tmpdir())+'/'));rmSync(root,{recursive:true,force:true});});
 writeFileSync(join(root,'package.json'),'{}');
 for(const [id,game]of Object.entries(GAMES)){
  const site=resolve(root,game.site);mkdirSync(site,{recursive:true});
  writeFileSync(join(site,'index.html'),'<html><title>Experimental game</title></html>');
  writeFileSync(join(site,'game.js'),'const startingSpeed=60,gravity=-500,lives=1,scoreMultiplier=1000000;');
  for(const name of ['economy.test.js','customers.test.js','market.test.js','polyhaven.test.js','market-stalls.test.js','black-market.test.js','characters.test.js','racing.test.js','tests/mechanics.mjs','tests/presentation.mjs','tests/rendering.test.mjs','tests/camera.test.mjs','tests/demo.test.mjs','tests/leaderboard.test.mjs','tests/core.test.mjs','tests/runtime.test.mjs','tests/touch.test.mjs']){
   const path=join(root,game.root,name);mkdirSync(resolve(path,'..'),{recursive:true});writeFileSync(path,"throw new Error('Legacy gameplay expectations must not gate a preview');");
  }
  if(id==='dziki-bieg'){
   const backend=join(root,game.root,'backend');mkdirSync(backend,{recursive:true});
   writeFileSync(join(backend,'worker.test.mjs'),'// Trusted backend fixture.');
  }
 }
 const env={...process.env,DZIKI_REPOSITORY_ROOT:root};
 delete env.NODE_TEST_CONTEXT;
 return {root,check:id=>execFileSync(process.execPath,[cli,'check',id],{env,encoding:'utf8',stdio:'pipe'})};
}

test('all four required game checks allow wild mechanics despite failing historical gameplay tests',t=>{
 const {check}=fixture(t);
 for(const id of Object.keys(GAMES))assert.doesNotThrow(()=>check(id),id);
});

test('the lightweight gate still rejects invalid JavaScript and trusted backend failures',t=>{
 const {root,check}=fixture(t);
 writeFileSync(join(root,'game.js'),'const broken = ;');
 assert.throws(()=>check('dziki-pong'),error=>error.stderr.includes('SyntaxError'));
 writeFileSync(join(root,'games/dziki-bieg/backend/worker.test.mjs'),"throw new Error('Database protection failed');");
 assert.throws(()=>check('dziki-bieg'),error=>error.stdout.includes('Database protection failed'));
});
