'use strict';
const SORT_FIELDS = new Set(['createdAt','title','priority','status','area','reference']);
function queryComplaints(complaints, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array');
  const search=String(options.search||'').trim().toLocaleLowerCase();
  const statuses=new Set([].concat(options.status||[]).filter(Boolean));
  const priorities=new Set([].concat(options.priority||[]).filter(Boolean));
  const departments=new Set([].concat(options.department||[]).filter(Boolean));
  const area=String(options.area||'').trim().toLocaleLowerCase();
  let result=complaints.filter(item=>{
    const text=[item.reference,item.title,item.description,item.citizen,item.area,item.department].filter(Boolean).join(' ').toLocaleLowerCase();
    return (!search||text.includes(search))&&(!statuses.size||statuses.has(item.status))&&(!priorities.size||priorities.has(item.priority))&&(!departments.size||departments.has(item.department))&&(!area||String(item.area||'').toLocaleLowerCase().includes(area));
  });
  if(options.sortBy){if(!SORT_FIELDS.has(options.sortBy))throw new RangeError('Unsupported sort field');const dir=options.direction==='desc'?-1:1;result=[...result].sort((a,b)=>String(a[options.sortBy]??'').toLocaleLowerCase().localeCompare(String(b[options.sortBy]??'').toLocaleLowerCase(),undefined,{numeric:true})*dir);}
  return result;
}
module.exports={queryComplaints,SORT_FIELDS};
