'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const files = {'/':'index.html','/index.html':'index.html','/engine.js':'engine.js','/app.js':'app.js','/styles.css':'styles.css','/assets/icon.svg':'assets/icon.svg'};
const mime = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const port=Number(process.env.PORT||8080);
http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(req.method!=='GET'&&!['HEAD'].includes(req.method)){res.writeHead(405);return res.end('Method not allowed')}
 if(!Object.hasOwn(files,p)){res.writeHead(404);return res.end('Not found')}
 const f=path.join(__dirname,files[p]);
 res.writeHead(200,{'Content-Type':mime[path.extname(f)],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
 if(req.method==='HEAD')return res.end();
 fs.createReadStream(f).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('Proofline ready at http://127.0.0.1:'+port));
