import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
await build({entryPoints:['tests/preview/main.mjs'],bundle:true,format:'esm',target:'es2022',loader:{'.jpg':'dataurl'},outfile:'.preview/main.js',alias:{obsidian:path.resolve('tests/preview/obsidian.mjs')}});
await fs.copyFile('tests/preview/index.html','.preview/index.html');
http.createServer(async(req,res)=>{const file={'/':'index.html','/main.js':'main.js','/main.css':'main.css'}[req.url];if(!file){res.writeHead(404).end();return;}try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(await fs.readFile(`.preview/${file}`));}catch{res.writeHead(500).end();}}).listen(4318,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:4318'));
