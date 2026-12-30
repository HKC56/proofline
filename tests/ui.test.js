/** Simulated DOM entry-point tests; does not claim physical browser or layout testing. */
'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..'),P=require('../engine.js');
class FakeElement{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.listeners={};this.className='';this.value='';this.hidden=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(n,v){this.attrs[n]=v;}
 addEventListener(ev,fn){(this.listeners[ev]||=[]).push(fn);}
 trigger(ev){for(const fn of this.listeners[ev]||[])fn({preventDefault(){},target:this});}
 click(){this.trigger('click')}
 remove(){}
 scrollIntoView(){}
 get classList(){return {toggle:(name,on)=>{const set=new Set(this.className.split(/\s+/).filter(Boolean));if(on)set.add(name);else set.delete(name);this.className=[...set].join(' ');}}}
}
function all(n,pred){const out=[];if(pred(n))out.push(n);for(const c of n.children||[])out.push(...all(c,pred));return out;}
function setup(seed=null){
 const elements={};const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const m of index.matchAll(/<([a-z-]+)[^>]*\bid="([^"]+)"/g))elements[m[2]]=new FakeElement(m[1]);
 const filters=['all','unreviewed','verified','issues'].map(filter=>{const e=new FakeElement('button');e.dataset.filter=filter;e.className='filter';return e});
 const state=new Map(seed?Object.entries(seed):[]);const downloads=[];
 const document={body:new FakeElement(),getElementById:id=>elements[id]||all(elements['review-panel'],e=>e.id===id)[0],createElement:tag=>new FakeElement(tag),querySelectorAll:selector=>selector==='.filter'?filters:[]};
 // Capture anchors clicked by the app for export.
 document.createElement=tag=>{const e=new FakeElement(tag);if(tag==='a')e.click=()=>{if(e.download)downloads.push({name:e.download,href:e.href})};return e};
 const localStorage={getItem:key=>state.get(key)||null,setItem:(key,value)=>state.set(key,value)};
 const context={document,window:{Proofline:P,matchMedia:()=>({matches:false})},localStorage,Intl,Blob,URL:{createObjectURL:()=>('blob:test'),revokeObjectURL(){}},confirm:()=>true,setTimeout:()=>0,clearTimeout:()=>{},console};
 vm.runInNewContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),context,{filename:'app.js'});
 return {elements,filters,state,downloads,find:(parent,pred)=>all(elements[parent],pred),data:()=>JSON.parse(state.get('proofline.workspace.v1')),input:(id,value)=>{elements[id].value=value;elements[id].trigger('input')},click:id=>elements[id].click()};
}
test('entrypoint initializes demo queue, summary, and selected inspector',()=>{
 const ui=setup();assert.equal(ui.elements['claim-list'].children.length,5);assert.equal(ui.elements.summary.children.length,3);assert.equal(ui.find('review-panel',e=>e.id==='claim-edit')[0].value.includes('76%'),true);
});
test('draft input + extraction append candidate, persists and restores',()=>{
 const ui=setup();ui.input('draft-text','A brand new claim.');ui.click('extract');
 assert.equal(ui.data().claims.length,6);assert.equal(ui.elements['claim-list'].children.length,6);
 const next=setup(Object.fromEntries(ui.state));assert.equal(next.elements['claim-list'].children.length,6);assert.equal(next.elements['draft-text'].value,'A brand new claim.');
});
test('manual claim form and evidence attachments enforce verification',()=>{
 const ui=setup();ui.elements['new-claim'].value='Claim from person.';ui.elements['claim-form'].trigger('submit');const id=ui.data().claims.at(-1).id;
 let verify=ui.find('review-panel',e=>e.dataset?.status==='verified')[0];verify.click();
 assert.equal(ui.data().claims.find(c=>c.id===id).status,'unreviewed');assert.match(ui.elements.toast.textContent,/source/);
 let form=ui.find('review-panel',e=>e.className==='evidence-form')[0];form.children[0].value='Source note';form.children[1].value='https://example.com/';form.children[2].value='A simulated source.';form.trigger('submit');
 assert.equal(ui.data().claims.find(c=>c.id===id).evidence.length,1);
 ui.find('review-panel',e=>e.id==='review-note')[0].value='Human checked this simulated note.';verify=ui.find('review-panel',e=>e.dataset?.status==='verified')[0];verify.click();
 assert.equal(ui.data().claims.find(c=>c.id===id).status,'verified')
});
test('filter and search update queue without losing state',()=>{
 const ui=setup();ui.filters.find(e=>e.dataset.filter==='verified').click();assert.equal(ui.elements['claim-list'].children.length,2);
 ui.filters.find(e=>e.dataset.filter==='all').click();ui.input('search','email');assert.equal(ui.elements['claim-list'].children.length,2);
 ui.click('clear-search');assert.equal(ui.elements['claim-list'].children.length,5)
});
test('export buttons invoke report and backup download',()=>{
 const ui=setup();ui.click('export-report');ui.click('export-json');assert.deepEqual(ui.downloads.map(x=>x.name),['proofline-human-review.txt','proofline-backup.json'])
});
test('editing reviewed claim resets rationale, confidence and status',()=>{
 const ui=setup();const area=ui.find('review-panel',e=>e.id==='claim-edit')[0];area.value='Revised claim with changed meaning.';ui.find('review-panel',e=>e.textContent==='Save claim')[0].click();
 const claim=ui.data().claims.find(c=>c.id==='demo-b');assert.equal(claim.status,'unreviewed');assert.equal(claim.confidence,'unspecified');assert.equal(claim.rationale,'');assert.equal(claim.evidence.length,1)
});
