'use strict';
(()=>{
const P=window.Proofline;
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const labels={unreviewed:'To review',verified:'Verified',unsupported:'Unsupported',contested:'Contested'};
const STORAGE='proofline.workspace.v1';
const sample=()=>({version:1,title:'Fieldnotes · Sample review',draft:'The simulated survey reached 50 mock respondents. In the fictional survey, 38 of 50 respondents chose email updates (76%). The sample team claims every customer prefers email. The demo onboarding experiment reduced friction for all users. A second mock survey has not yet been collected.',claims:[
  {id:'demo-a',text:'The simulated survey reached 50 mock respondents.',status:'verified',confidence:'high',rationale:'Demo only: the supplied fictional worksheet contains 50 mock entries.',evidence:[{id:'ev1',title:'Fictional survey worksheet',url:'',note:'Simulated reviewer record: 50 mock responses. This is sample data, not evidence about real people.'}]},
  {id:'demo-b',text:'In the fictional survey, 38 of 50 respondents chose email updates (76%).',status:'verified',confidence:'high',rationale:'Demo arithmetic: 38 ÷ 50 = 0.76. This checks the fictional calculation only.',evidence:[{id:'ev2',title:'Mock worksheet · calculation',url:'',note:'38 selected email; simulated sample size 50. 38 / 50 × 100 = 76%.'}]},
  {id:'demo-c',text:'The sample team claims every customer prefers email.',status:'unsupported',confidence:'medium',rationale:'A simulated survey of 50 entries cannot establish a universal preference.',evidence:[{id:'ev3',title:'Fictional survey worksheet · limits',url:'',note:'Only a mock sample of 50 entries is represented. No customer population data is available.'}]},
  {id:'demo-d',text:'The demo onboarding experiment reduced friction for all users.',status:'unreviewed',confidence:'unspecified',rationale:'',evidence:[]},
  {id:'demo-e',text:'A second mock survey has not yet been collected.',status:'unreviewed',confidence:'unspecified',rationale:'',evidence:[]}
]});
let workspace,storageOK=true,selected,filter='all',query='',toastTimer;
try{const saved=localStorage.getItem(STORAGE);workspace=saved?P.normalizeWorkspace(JSON.parse(saved)):sample()}catch{workspace=sample();storageOK=false}
selected=workspace.claims.some(c=>c.id==='demo-b')?'demo-b':workspace.claims[0]?.id||null;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(workspace));storageOK=true;$('draft-count').title='Saved locally to this browser'}catch{storageOK=false;$('draft-count').title='Local storage unavailable';toast('Local storage unavailable. Export a backup before closing.',true)}}
function toast(message,error=false){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').className='toast'+(error?' error':'');$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4600)}
function safe(action){try{action()}catch(error){toast(error.message||String(error),true)}}
function normalized(){workspace=P.normalizeWorkspace(workspace)}
function persist(){normalized();save()}
function getClaim(){return workspace.claims.find(c=>c.id===selected)}
function replaceClaim(c){const i=workspace.claims.findIndex(x=>x.id===c.id);if(i>=0)workspace.claims[i]=P.normalizeClaim(c)}
function visibleClaims(){
 let list=workspace.claims;
 if(filter==='issues')list=list.filter(c=>c.status==='unsupported'||c.status==='contested');else if(filter!=='all')list=list.filter(c=>c.status===filter);
 if(query)list=list.filter(c=>[c.text,c.rationale,...c.evidence.map(e=>e.title+' '+e.note)].join(' ').toLowerCase().includes(query));
 return list;
}
function makeBadge(status){return el('span','badge '+status,labels[status])}
function btn(text,cls,callback){const b=el('button',cls,text);b.type='button';if(callback)b.addEventListener('click',callback);return b}
function renderSummary(){
 const m=P.metrics(workspace.claims),summary=$('summary');summary.replaceChildren();
 const metrics=[
  ['dark','Review coverage',m.reviewCoverage+'%',m.reviewed+' of '+m.total+' claims reviewed',m.reviewCoverage],
  ['salmon','Verified by you',String(m.verified),m.unsupported+' unsupported · '+m.contested+' contested',null],
  ['cream','Evidence coverage',m.sourceCoverage+'%',m.withEvidence+' of '+m.total+' claims with notes',m.sourceCoverage]
 ];
 metrics.forEach(([style,name,value,caption,progress],i)=>{
  const box=el('div','metric-card '+style);const top=el('div','metric-top');top.append(el('span','',name),el('span','index','0'+(i+1)));const bottom=el('div','');bottom.append(el('div','metric-number',value),el('div','metric-caption',caption));
  if(progress!==null){const track=el('div','progress-track');const fill=el('div','progress-fill');fill.style.width=progress+'%';track.append(fill);bottom.append(track)}
  box.append(top,bottom);if(style==='salmon')box.append(el('span','metric-glyph'));summary.append(box);
 });
}
function refreshDraft(){
 $('workspace-title').value=workspace.title;$('draft-text').value=workspace.draft;draftCount();
}
function draftCount(){const text=$('draft-text').value;$('draft-count').textContent=new Intl.NumberFormat('en').format(text.length)+' chars';const n=P.draftCandidates(text).length;$('draft-candidates').textContent=n+' candidate'+(n===1?'':'s')}
function renderClaims(){
 const list=$('claim-list');list.replaceChildren();const visible=visibleClaims();$('claim-count').textContent=String(workspace.claims.length).padStart(2,'0');
 if(!visible.length){list.append(el('div','empty',workspace.claims.length?'No claims match this filter.':'No claims yet. Extract from your draft or add one manually.'));return;}
 visible.forEach(c=>{
   const b=el('button','claim-card'+(selected===c.id?' selected':''));b.type='button';b.setAttribute('aria-pressed',selected===c.id?'true':'false');
   const meta=el('div','claim-meta');meta.append(el('span','claim-no','#'+String(workspace.claims.indexOf(c)+1).padStart(2,'0')),makeBadge(c.status));
   const text=el('p','claim-body',c.text);const bottom=el('div','claim-bottom');bottom.append(el('span','',c.evidence.length+' evidence item'+(c.evidence.length===1?'':'s')),el('span','',c.confidence==='unspecified'?'Confidence not set':c.confidence+' confidence'));
   b.append(meta,text,bottom);b.addEventListener('click',()=>{selected=c.id;renderClaims();renderReview();if(window.matchMedia('(max-width:680px)').matches)$('review-panel').scrollIntoView({behavior:'smooth',block:'start'})});list.append(b)
 });
}
function renderReview(){
 const target=$('review-panel');target.replaceChildren();
 const c=getClaim();
 if(!c){target.append(el('h2','','Choose a claim'),el('p','help','Your evidence and review notes will appear here.'));return}
 const kicker=el('div','review-kicker');kicker.append(el('span','','CLAIM #'+String(workspace.claims.indexOf(c)+1).padStart(2,'0')),makeBadge(c.status));target.append(kicker);
 const edit=el('textarea','review-text');edit.id='claim-edit';edit.value=c.text;edit.maxLength=P.LIMIT.claim;edit.setAttribute('aria-label','Selected claim text');
 target.append(edit);
 const actions=el('div','review-save');
 actions.append(btn('Save claim','subtle',()=>safe(()=>{
   const text=P.cleanText(edit.value,P.LIMIT.claim,'Claim');if(!text)throw new Error('Claim cannot be empty.');
   let next={...c,text};if(text!==c.text)next={...next,status:'unreviewed',confidence:'unspecified',rationale:''};replaceClaim(next);persist();render();toast(text===c.text?'Claim saved.':'Claim updated. Review reset; reassess any attached evidence.');
 })),btn('Remove claim','subtle danger',()=>safe(()=>{
   if(!confirm('Remove this claim and its attached review from the local workspace? Export a backup if needed.'))return;
   workspace.claims=workspace.claims.filter(x=>x.id!==c.id);selected=workspace.claims[0]?.id||null;persist();render();toast('Claim removed.');
 })));target.append(actions);
 target.append(el('div','field-label status-label','Review status'));
 const grid=el('div','status-grid');const note=el('textarea','review-note');note.value=c.rationale;note.maxLength=P.LIMIT.note;note.id='review-note';note.placeholder='Why does the evidence support (or fail to support) this claim?';note.setAttribute('aria-label','Reviewer rationale');
 const confidence=el('select');confidence.id='confidence';confidence.setAttribute('aria-label','Subjective reviewer confidence');
 for(const value of P.CONFIDENCE){const o=el('option','',value==='unspecified'?'Not set':value.charAt(0).toUpperCase()+value.slice(1));o.value=value;confidence.append(o)}confidence.value=c.confidence;
 for(const status of P.STATUS){
  const button=btn(labels[status],'status-button'+(status===c.status?' active':''),()=>safe(()=>{
   const rationale=P.cleanText(note.value,P.LIMIT.note,'Review note');const next=P.setStatus({...c,rationale,confidence:confidence.value},status);replaceClaim(next);persist();render();toast('Review status saved.');
  }));button.dataset.status=status;button.setAttribute('aria-pressed',status===c.status?'true':'false');grid.append(button)
 }
 target.append(grid);
 const row=el('label','confidence-row');row.append(el('span','','Confidence · subjective'),confidence);target.append(row);
 const label=el('label','field-label','Reviewer note');label.htmlFor='review-note';target.append(label,note);
 const noteActions=el('div','note-commit');noteActions.append(btn('Save note + confidence','subtle',()=>safe(()=>{
   const rationale=P.cleanText(note.value,P.LIMIT.note,'Review note');let next={...c,rationale,confidence:confidence.value};if(next.status==='verified'&&!rationale)next.status='unreviewed';replaceClaim(next);persist();render();toast('Review note saved.');
 })));target.append(noteActions);
 const ehead=el('div','evidence-head');ehead.append(el('h3','','Evidence notes'),el('small','',c.evidence.length+' attached'));target.append(ehead);
 const list=el('div','evidence-list');
 if(!c.evidence.length)list.append(el('p','evidence-empty','Nothing attached yet. Add a source title and your own notes.'));
 for(const source of c.evidence){
   const card=el('div','evidence-card'),top=el('div','source-top');top.append(el('b','',source.title),btn('Remove','subtle remove-source',()=>safe(()=>{
     if(!confirm('Remove this evidence note?'))return;replaceClaim(P.removeEvidence(c,source.id));persist();render();toast('Evidence removed.');
   })));card.append(top);
   if(source.url){const link=el('a','evidence-url',source.url);link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';card.append(link)}
   card.append(el('p','',source.note));list.append(card);
 }
 target.append(list);
 const form=el('form','evidence-form');const sourceTitle=el('input'),url=el('input'),sourceNote=el('textarea');
 sourceTitle.required=true;sourceTitle.placeholder='Source title (required)';sourceTitle.maxLength=P.LIMIT.title;sourceTitle.setAttribute('aria-label','Source title');url.placeholder='https://… (optional URL)';url.maxLength=P.LIMIT.url;url.setAttribute('aria-label','Evidence URL');url.inputMode='url';sourceNote.required=true;sourceNote.maxLength=P.LIMIT.note;sourceNote.placeholder='What did you find? Quote or describe the evidence.';sourceNote.setAttribute('aria-label','Evidence note');
 const submit=el('button','secondary','+ Attach evidence');submit.type='submit';form.append(sourceTitle,url,sourceNote,submit);
 form.addEventListener('submit',event=>{event.preventDefault();safe(()=>{
   if(c.evidence.length>=P.LIMIT.sources)throw new Error('Maximum evidence items reached.');
   const source=P.createEvidence(sourceTitle.value,url.value,sourceNote.value);if(!source.title||!source.note)throw new Error('Add both a title and evidence note.');
   let next={...c,evidence:[...c.evidence,source],rationale:P.cleanText(note.value,P.LIMIT.note,'Review note'),confidence:confidence.value};if(next.status==='verified'&&!next.rationale)next.status='unreviewed';replaceClaim(next);persist();render();toast('Evidence attached. Check its accuracy independently.');
 })});target.append(form,el('p','help','Evidence is not fetched or validated. Verified requires a reviewer note and at least one evidence attachment.'));
}
function render(){renderSummary();renderClaims();renderReview()}
function download(content,type,name){const object=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=object;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(object),5000)}
$('workspace-title').addEventListener('input',()=>{workspace.title=$('workspace-title').value||'Untitled review';save()});
$('draft-text').addEventListener('input',()=>safe(()=>{workspace.draft=$('draft-text').value;save();draftCount()}));
$('extract').addEventListener('click',()=>safe(()=>{const next=P.appendCandidates(workspace,P.draftCandidates($('draft-text').value));workspace=next.workspace;if(!selected)selected=workspace.claims[0]?.id||null;persist();filter='all';query='';$('search').value='';setFilter();render();toast(next.added?'Added '+next.added+' candidate'+(next.added===1?'':'s')+'. Review each manually.':'No new candidates found.')}));
$('claim-form').addEventListener('submit',event=>{event.preventDefault();safe(()=>{const next=P.appendCandidates(workspace,[$('new-claim').value]);if(!next.added)throw new Error('That claim already exists, or the claim limit has been reached.');workspace=next.workspace;selected=workspace.claims.at(-1).id;$('new-claim').value='';filter='all';query='';$('search').value='';setFilter();persist();render();toast('Claim added.')})});
$('search').addEventListener('input',()=>{query=$('search').value.trim().toLowerCase();renderClaims()});
$('clear-search').addEventListener('click',()=>{$('search').value='';query='';renderClaims()});
function setFilter(){document.querySelectorAll('.filter').forEach(b=>{const on=b.dataset.filter===filter;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on?'true':'false')})}
document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;setFilter();renderClaims()}));
function reset(next){workspace=next;selected=workspace.claims[0]?.id||null;filter='all';query='';$('search').value='';setFilter();persist();refreshDraft();render()}
$('sample-reset').addEventListener('click',()=>{if(confirm('Replace this local workspace with a fictional example? Export a backup first if needed.'))safe(()=>{reset(sample());toast('Fictional sample loaded.')})});
$('new-workspace').addEventListener('click',()=>{if(confirm('Start a new empty workspace? Export a backup of the current one first if needed.'))safe(()=>{reset({version:1,title:'Untitled review',draft:'',claims:[]});toast('New workspace created.')})});
$('export-json').addEventListener('click',()=>safe(()=>download(JSON.stringify(P.normalizeWorkspace(workspace),null,2),'application/json','proofline-backup.json')));
$('export-report').addEventListener('click',()=>safe(()=>download(P.report(workspace),'text/plain','proofline-human-review.txt')));
$('import-json').addEventListener('click',()=>$('import-file').click());
$('import-file').addEventListener('change',async()=>{try{const file=$('import-file').files?.[0];if(!file)return;if(file.size>15_000_000)throw new Error('Backup exceeds 15 MB.');const next=P.normalizeWorkspace(JSON.parse(await file.text()));if(confirm('Replace the local workspace with this imported backup?')){reset(next);toast('Backup restored. Evidence not validated.')}}catch(error){toast(error.message||String(error),true)}finally{$('import-file').value=''}});
refreshDraft();setFilter();render();if(!storageOK)toast('Local storage unavailable or old backup invalid. Export a backup before closing.',true);
})();
