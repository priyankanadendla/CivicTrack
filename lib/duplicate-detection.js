'use strict';
function tokens(value='') { return new Set(String(value).toLocaleLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(token=>token.length>1)); }
function similarity(left,right) { const a=tokens(left),b=tokens(right);if(!a.size&&!b.size)return 1;if(!a.size||!b.size)return 0;let common=0;for(const token of a)if(b.has(token))common++;return common/(a.size+b.size-common); }
function findLikelyDuplicates(candidate, complaints, options={}) {
  if(!candidate||!Array.isArray(complaints))throw new TypeError('candidate and complaints are required');
  const threshold=options.threshold??0.55;if(threshold<0||threshold>1)throw new RangeError('threshold must be between 0 and 1');
  const area=String(candidate.area||'').trim().toLocaleLowerCase();
  return complaints.filter(item=>item.id!==candidate.id&&area&&String(item.area||'').trim().toLocaleLowerCase()===area)
    .map(item=>({complaint:item,score:similarity(`${candidate.title||''} ${candidate.description||''}`,`${item.title||''} ${item.description||''}`)}))
    .filter(match=>match.score>=threshold).sort((a,b)=>b.score-a.score);
}
module.exports={tokens,similarity,findLikelyDuplicates};
