import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.pdfjs':'text/plain; charset=utf-8' };
const allowed = new Set(['/demo/index.html','/demo/standalone.html','/demo/style.css','/demo/app.mjs','/src/quiz.mjs','/src/pdf.mjs','/node_modules/pdfjs-dist/build/pdf.mjs','/node_modules/pdfjs-dist/build/pdf.worker.mjs','/tools/study/index.html','/tools/study/study.css','/tools/study/core.js','/tools/study/app.js','/tools/conversion/index.html','/tools/conversion/style.css','/tools/conversion/core.mjs','/tools/conversion/app.mjs','/tools/conversion/vendor/pdf.min.mjs','/tools/conversion/vendor/pdf.worker.min.mjs','/tools/conversion/vendor/LICENSE.pdfjs']);
export function createDemoServer() {
  return http.createServer(async (req,res)=>{
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end('Invalid URL'); }
    if (req.method !== 'GET') { res.writeHead(405); return res.end('Method not allowed'); }
    if (url.pathname === '/' || url.pathname === '/index.html') { res.writeHead(302, { Location:'/demo/index.html' }); return res.end(); }
    const name = url.pathname;
    if(!allowed.has(name)){res.writeHead(404);return res.end('Not found');}
    try { const bytes = await readFile(path.join(root,name.slice(1)));res.writeHead(200,{'Content-Type':types[path.extname(name)],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(bytes); }
    catch{res.writeHead(404);res.end('Missing file; run npm install for PDF support.');}
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT || 8080);
  createDemoServer().listen(port,'127.0.0.1',()=>console.log('DONO Quiz Uz: http://127.0.0.1:'+port+'/demo/index.html'));
}
