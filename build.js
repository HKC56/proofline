'use strict';
const fs=require('node:fs');const path=require('node:path');
const base=__dirname, read=f=>fs.readFileSync(path.join(base,f),'utf8');
const safeScript=s=>s.replace(/<\/script/gi,'<\\/script');
let html=read('index.html');
const icon=Buffer.from(read('assets/icon.svg')).toString('base64');
html=html.replace('href="assets/icon.svg"','href="data:image/svg+xml;base64,'+icon+'"')
.replace('<link rel="stylesheet" href="styles.css">','<style>'+read('styles.css')+'</style>')
.replace('<script src="engine.js"></script>','<script>'+safeScript(read('engine.js'))+'</script>')
.replace('<script src="app.js"></script>','<script>'+safeScript(read('app.js'))+'</script>');
const out=path.resolve(process.argv[2]||path.join(base,'Proofline.html'));fs.writeFileSync(out,html);console.log(out);
