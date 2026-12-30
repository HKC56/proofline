/* Proofline: deterministic human review workflow. No fact checking or network. */
(function(root,factory){const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.Proofline=api})(globalThis,function(){
'use strict';
const STATUS=['unreviewed','verified','unsupported','contested'];
const CONFIDENCE=['unspecified','low','medium','high'];
const LIMIT={draft:100000,claim:4000,note:12000,title:200,url:2048,claims:1000,sources:50};
function cleanText(value,max,label='Text'){if(typeof value!=='string')throw new TypeError(label+' must be text');if(value.length>max)throw new RangeError(label+' is too long');return value.trim()}
function id(){return globalThis.crypto?.randomUUID?.()||'e-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
function normalizeURL(value){const str=cleanText(value,LIMIT.url,'URL');if(!str)return '';let url;try{url=new URL(str)}catch{throw new Error('Enter a complete http(s) URL, or leave it blank.')}if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Only HTTP(S) links without embedded credentials are allowed.');return url.href}
function draftCandidates(draft){
 const source=cleanText(draft,LIMIT.draft,'Draft');
 if(!source)return [];
 // Segment sentences when available. Keep each line as a distinct block. Candidates may be questions, opinions or fragments; review manually.
 const seg=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('en',{granularity:'sentence'}):null;
 const result=[];const unique=new Set();
 for(const line of source.split(/\n+/)){
   const chunks=seg?Array.from(seg.segment(line),x=>x.segment):line.split(/(?<=[.!?])\s+/);
   for(const raw of chunks){
     const text=raw.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/,'').trim();
     if(!text||text.length>LIMIT.claim||unique.has(text.toLocaleLowerCase('en')))continue;
     unique.add(text.toLocaleLowerCase('en'));result.push(text);
     if(result.length>=LIMIT.claims) return result;
   }
 }
 return result;
}
function createEvidence(title,url,note){
 return {id:id(),title:cleanText(title,LIMIT.title,'Source title'),url:normalizeURL(url),note:cleanText(note,LIMIT.note,'Evidence note')};
}
function checkedEvidence(source){
 if(!source||typeof source!=='object'||Array.isArray(source))throw new Error('Invalid source.');
 const s={id:cleanText(source.id,100,'Source ID'), title:cleanText(source.title,LIMIT.title,'Source title'), url:normalizeURL(source.url),note:cleanText(source.note,LIMIT.note,'Evidence note')};
 if(!s.id||!s.title||!s.note)throw new Error('Each source needs a title and an evidence note.');
 return s;
}
function createClaim(text){const t=cleanText(text,LIMIT.claim,'Claim');if(!t)throw new Error('Enter a claim first.');return {id:id(),text:t,status:'unreviewed',confidence:'unspecified',rationale:'',evidence:[]}}
function normalizeClaim(claim){
 if(!claim||typeof claim!=='object'||Array.isArray(claim))throw new Error('Invalid claim.');
 const c={id:cleanText(claim.id,100,'Claim ID'),text:cleanText(claim.text,LIMIT.claim,'Claim'),status:claim.status,confidence:claim.confidence,rationale:cleanText(claim.rationale,LIMIT.note,'Review note'),evidence:[]};
 if(!c.id||!c.text||!STATUS.includes(c.status)||!CONFIDENCE.includes(c.confidence))throw new Error('Invalid claim fields.');
 if(!Array.isArray(claim.evidence)||claim.evidence.length>LIMIT.sources)throw new Error('Invalid evidence list.');
 c.evidence=claim.evidence.map(checkedEvidence);
 if(new Set(c.evidence.map(x=>x.id)).size!==c.evidence.length)throw new Error('Duplicate source IDs.');
 if(c.status==='verified'&&(!c.evidence.length||!c.rationale))throw new Error('Verified claims require evidence and a review note.');
 return c;
}
function normalizeWorkspace(data){
 if(!data||data.version!==1||!Array.isArray(data.claims)||data.claims.length>LIMIT.claims)throw new Error('Not a valid Proofline workspace.');
 const out={version:1,title:cleanText(data.title,LIMIT.title,'Workspace title'),draft:cleanText(data.draft,LIMIT.draft,'Draft'),claims:data.claims.map(normalizeClaim)};
 if(new Set(out.claims.map(x=>x.id)).size!==out.claims.length)throw new Error('Duplicate claim IDs.');
 if(!out.title)out.title='Untitled review';
 return out;
}
function appendCandidates(workspace,items){
 const next=normalizeWorkspace(workspace);const seen=new Set(next.claims.map(x=>x.text.toLocaleLowerCase('en')));
 if(!Array.isArray(items))throw new Error('Candidates must be an array.');
 let added=0;
 for(const raw of items){
  const t=cleanText(raw,LIMIT.claim,'Claim');const key=t.toLocaleLowerCase('en');
  if(!t||seen.has(key))continue;
  if(next.claims.length>=LIMIT.claims)break;
  next.claims.push(createClaim(t));seen.add(key);added++;
 }
 return {workspace:next,added};
}
function metrics(claims){
 const count={unreviewed:0,verified:0,unsupported:0,contested:0};
 let sources=0,withEvidence=0,reviewed=0;
 for(const c of claims){if(!STATUS.includes(c.status))throw new Error('Invalid claim status');count[c.status]++;if(c.evidence.length){withEvidence++;sources+=c.evidence.length}if(c.status!=='unreviewed')reviewed++;}
 const total=claims.length;return {total,...count,reviewed,withEvidence,sources,reviewCoverage:total?Math.round(100*reviewed/total):0,sourceCoverage:total?Math.round(100*withEvidence/total):0};
}
function setStatus(claim,status){if(!STATUS.includes(status))throw new Error('Unknown review status');if(status==='verified'&&(!claim.evidence.length||!claim.rationale.trim()))throw new Error('Add a source and review note before marking verified.');return normalizeClaim({...claim,status});}
function removeEvidence(claim,evidenceID){const c=normalizeClaim(claim);c.evidence=c.evidence.filter(x=>x.id!==evidenceID);if(c.status==='verified'&&!c.evidence.length)c.status='unreviewed';return c}
function report(workspace){
 const w=normalizeWorkspace(workspace),m=metrics(w.claims);
 const lines=['PROOFLINE — HUMAN REVIEW REPORT','Workspace: '+w.title,'','This is a user-authored review record, not automated fact-checking. “Verified” means a reviewer marked the claim verified. Evidence links and notes are not fetched, authenticated, or validated. Confidence labels are subjective, not probabilities. Candidate extraction may miss, duplicate or split claims incorrectly.','',`Claims: ${m.total} | Human-reviewed: ${m.reviewed} | Verified: ${m.verified} | Unsupported: ${m.unsupported} | Contested: ${m.contested} | Unreviewed: ${m.unreviewed}`,`Review coverage: ${m.reviewCoverage}% | Claims with attached evidence: ${m.sourceCoverage}%`,''];
 w.claims.forEach((c,i)=>{lines.push(`${String(i+1).padStart(2,'0')}. ${c.text}`,'Status: '+c.status+' | Subjective confidence: '+c.confidence,'Reviewer note: '+(c.rationale||'(none)'));
  for(const e of c.evidence)lines.push('Evidence: '+e.title,'URL: '+(e.url||'(not supplied)'),'Note: '+e.note);if(!c.evidence.length)lines.push('No evidence attached.');lines.push('');
 });
 return lines.join('\n');
}
return {STATUS,CONFIDENCE,LIMIT,id,cleanText,normalizeURL,draftCandidates,createEvidence,createClaim,normalizeClaim,normalizeWorkspace,appendCandidates,metrics,setStatus,removeEvidence,report};
});
