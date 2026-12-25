import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createDemoServer } from '../demo/server.mjs';
test('study tools and scripts are available through exact local allowlist',async t=>{
 const server=createDemoServer();
 server.listen(0,'127.0.0.1'); await once(server,'listening');t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.address().port;
 for(const name of ['index.html','study.css','core.js','app.js']){
   const r=await fetch(base+'/tools/study/'+name);assert.equal(r.status,200);
   if(name.endsWith('.js')) assert.match(r.headers.get('content-type'),/javascript/);
 }
 assert.equal((await fetch(base+'/tools/study/README.md')).status,404);
 assert.equal((await fetch(base+'/tools/study/study.test.mjs')).status,404);
 assert.equal((await fetch(base+'/index.html',{redirect:'manual'})).status,302);
});
