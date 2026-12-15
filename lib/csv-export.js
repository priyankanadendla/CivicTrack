'use strict';
const COLUMNS=[['reference','Reference'],['title','Title'],['description','Description'],['citizen','Citizen'],['area','Area'],['department','Department'],['priority','Priority'],['status','Status']];
function escapeCsv(value){let text=value==null?'':String(value);if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
function complaintsToCsv(complaints){if(!Array.isArray(complaints))throw new TypeError('complaints must be an array');return [COLUMNS.map(([,label])=>escapeCsv(label)).join(','),...complaints.map(item=>COLUMNS.map(([key])=>escapeCsv(item[key])).join(','))].join('\r\n')+'\r\n';}
module.exports={complaintsToCsv,escapeCsv,COLUMNS};
