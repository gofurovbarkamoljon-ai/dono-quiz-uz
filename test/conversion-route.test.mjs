import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { createDemoServer } from '../demo/server.mjs';
test('conversion scripts, license and pinned worker served on exact allowlist',async t=>{
 const server=createDemoServer();server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.address().port+'/tools/conversion/';
 for(const name of ['index.html','style.css','core.mjs','app.mjs','vendor/LICENSE.pdfjs']){
   const r=await fetch(base+name);assert.equal(r.status,200);
 }
 for(const [name,sha] of [['pdf.min.mjs','27fc2a057a00f92a4334ad06e17dbd7259912954e9fb7f76400bcca5fd190a9c'],['pdf.worker.min.mjs','1baa1844c89c80a5b2797c916e75ab29254be46d8e9cb53cb6364d7aad84be36']]){
   const r=await fetch(base+'vendor/'+name);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/javascript/);
   assert.equal(createHash('sha256').update(new Uint8Array(await r.arrayBuffer())).digest('hex'),sha);
 }
 assert.equal((await fetch(base+'conversion.test.mjs')).status,404);
});
