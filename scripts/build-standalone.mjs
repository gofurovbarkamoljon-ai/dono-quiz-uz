import { readFile, writeFile } from 'node:fs/promises';
const read = p => readFile(new URL('../'+p,import.meta.url),'utf8');
const [html,css,quiz,pdf,app] = await Promise.all(['demo/index.html','demo/style.css','src/quiz.mjs','src/pdf.mjs','demo/app.mjs'].map(read));
const js = [quiz,pdf,app].map(x=>x.replace(/^import .*?;\s*$/gm,'').replace(/^export (?=(?:async )?function)/gm,'')).join('\n');
const built=html.replace('<html lang="uz">','<html lang="uz" data-standalone="yes">').replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="./app.mjs"></script>',()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
await writeFile(new URL('../demo/standalone.html',import.meta.url),built);
await writeFile(new URL('../index.html',import.meta.url),built);
console.log('demo/standalone.html: offline text-only demo ready.');
