'use strict';
function isWithinQuietHours(date,{start='22:00',end='07:00'}={}) {
 const parse=s=>{if(typeof s!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw new TypeError('Quiet-hour times must use HH:MM.');const [h,m]=s.split(':').map(Number);return h*60+m;};
 const from=parse(start),to=parse(end);if(from===to)return true;
 const d=new Date(date);if(Number.isNaN(d.getTime()))throw new TypeError('date must be valid.');
 const minute=d.getHours()*60+d.getMinutes();
 return from<to?minute>=from&&minute<to:minute>=from||minute<to;
}
module.exports={isWithinQuietHours};