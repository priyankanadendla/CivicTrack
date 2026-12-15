'use strict';
function rankComplaints(query,complaints) {
 const term=String(query??'').trim().toLowerCase();if(!term)return [];
 if(!Array.isArray(complaints))throw new TypeError('complaints must be an array.');
 return complaints.map((c,index)=>{const ref=String(c.reference??'').toLowerCase(),title=String(c.title??'').toLowerCase(),desc=String(c.description??'').toLowerCase();const score=ref===term?100:title===term?90:(title.includes(term)?60:0)+(desc.includes(term)?20:0);return {c,index,score};})
 .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.index-b.index).map(({c,score})=>({...c,searchScore:score}));
}
module.exports={rankComplaints};
