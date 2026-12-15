'use strict';
function summarizeBulkResults(results) {
 if(!Array.isArray(results))throw new TypeError('results must be an array.');
 const summary={total:results.length,succeeded:0,failed:0,skipped:0,errors:[]};
 results.forEach((result,index)=>{if(result?.status==='success')summary.succeeded++;else if(result?.status==='skipped')summary.skipped++;else if(result?.status==='failed'){summary.failed++;summary.errors.push({index,code:typeof result.code==='string'?result.code:'UNKNOWN'});}else throw new TypeError(`Result at index ${index} has an unsupported status.`);});
 return {...summary,successRate:summary.total?Math.round(summary.succeeded/summary.total*10000)/100:0};
}
module.exports={summarizeBulkResults};