'use strict';
function calculatePausedMilliseconds(events, { from, to } = {}) {
 if (!Array.isArray(events)) throw new TypeError('events must be an array.');
 const lower = from === undefined ? -Infinity : new Date(from).getTime(), upper = to === undefined ? Infinity : new Date(to).getTime();
 if (Number.isNaN(lower) || Number.isNaN(upper) || lower > upper) throw new RangeError('Invalid calculation window.');
 const ordered = events.map(e => ({type:e.type, at:new Date(e.at).getTime()})).sort((a,b)=>a.at-b.at);
 if (ordered.some(e=>Number.isNaN(e.at))) throw new TypeError('Every event must have a valid timestamp.');
 let pausedAt=null,total=0;
 for (const e of ordered) {
  if (e.type==='paused') { if(pausedAt!==null) throw new Error('SLA is already paused.'); pausedAt=e.at; }
  else if(e.type==='resumed') { if(pausedAt===null) throw new Error('Cannot resume an SLA that is not paused.'); total+=Math.max(0,Math.min(e.at,upper)-Math.max(pausedAt,lower)); pausedAt=null; }
  else throw new Error(`Unsupported SLA event: ${e.type}`);
 }
 if(pausedAt!==null) total+=Math.max(0,upper-Math.max(pausedAt,lower));
 return Number.isFinite(total)?total:0;
}
module.exports={calculatePausedMilliseconds};
