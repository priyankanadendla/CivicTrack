'use strict';
function chooseDepartment(departments,complaints,options={}) {
  if(!Array.isArray(departments)||!Array.isArray(complaints))throw new TypeError('departments and complaints must be arrays');
  const active=new Set(options.activeStatuses||['Submitted','In Progress']);
  const counts=new Map(departments.map(d=>[d.name,0]));
  for(const complaint of complaints)if(active.has(complaint.status)&&counts.has(complaint.department))counts.set(complaint.department,counts.get(complaint.department)+1);
  const eligible=departments.filter(d=>d&&typeof d.name==='string'&&d.name.trim()&&(!Number.isInteger(d.capacity)||counts.get(d.name)<d.capacity));
  eligible.sort((a,b)=>counts.get(a.name)-counts.get(b.name)||a.name.localeCompare(b.name));
  if(!eligible.length)return null;
  return {department:eligible[0],activeComplaintCount:counts.get(eligible[0].name),workloads:Object.fromEntries(counts)};
}
module.exports={chooseDepartment};
