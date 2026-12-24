import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.mjs':'text/javascript; charset=utf-8' };
const allowed = new Set(['/demo/index.html','/demo/style.css','/demo/app.mjs','/src/quiz.mjs','/src/pdf.mjs','/node_modules/pdfjs-dist/build/pdf.mjs','/node_modules/pdfjs-dist/build/pdf.worker.mjs']);
const port = Number(process.env.PORT || 8080);
http.createServer(async (req,res)=>{
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/demo/index.html' : url.pathname;
  if(req.method !== 'GET' || !allowed.has(name)){res.writeHead(404);return res.end('Not found');}
  try { const bytes = await readFile(path.join(root,name.slice(1)));res.writeHead(200,{'Content-Type':types[path.extname(name)],'X-Content-Type-Options':'nosniff'});res.end(bytes); }
  catch{res.writeHead(404);res.end('Missing file; run npm install for PDF support.');}
}).listen(port,'127.0.0.1',()=>console.log('DONO Quiz Uz: http://127.0.0.1:'+port));
