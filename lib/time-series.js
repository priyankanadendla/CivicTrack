'use strict';
function buildDailySeries(records,{from,to,field='createdAt',value=()=>1}={}) {
 const start=new Date(from),end=new Date(to);if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||start>end)throw new RangeError('from and to must define a valid date range.');
 const first=Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),start.getUTCDate()),last=Date.UTC(end.getUTCFullYear(),end.getUTCMonth(),end.getUTCDate());
 const days=Math.floor((last-first)/86400000)+1;if(days>366)throw new RangeError('date range cannot exceed 366 days.');
 const counts=new Map();for(const row of records){const d=new Date(row[field]);if(!Number.isNaN(d.getTime())){const key=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())).toISOString().slice(0,10);counts.set(key,(counts.get(key)||0)+Number(value(row)));}}
 return Array.from({length:days},(_,i)=>{const date=new Date(first+i*86400000).toISOString().slice(0,10);return {date,value:counts.get(date)||0};});
}
module.exports={buildDailySeries};