'use strict';
const STATUSES=new Set(['Submitted','In Progress','Resolved','Rejected']);const PRIORITIES=new Set(['Low','Medium','High']);
function auditDataset(data) {
  const errors=[];if(!data||!Array.isArray(data.complaints)||!Array.isArray(data.departments))return {valid:false,errors:['dataset must contain complaints and departments arrays']};
  const ids=new Set(),refs=new Set(),deptNames=new Set(data.departments.map(d=>String(d.name||'').toLowerCase()));
  for(const [index,c] of data.complaints.entries()){const at=`complaints[${index}]`;if(!c.id)errors.push(`${at}.id is required`);else if(ids.has(c.id))errors.push(`duplicate complaint id: ${c.id}`);else ids.add(c.id);if(!c.reference)errors.push(`${at}.reference is required`);else if(refs.has(c.reference))errors.push(`duplicate complaint reference: ${c.reference}`);else refs.add(c.reference);if(!STATUSES.has(c.status))errors.push(`${at}.status is unsupported`);if(!PRIORITIES.has(c.priority))errors.push(`${at}.priority is unsupported`);if(c.department&&!deptNames.has(String(c.department).toLowerCase()))errors.push(`${at}.department is unknown`);}
  return {valid:errors.length===0,errors,complaintCount:data.complaints.length,departmentCount:data.departments.length};
}
module.exports={auditDataset};
