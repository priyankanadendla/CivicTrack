'use strict';
function summarizeFeedback(entries) {
  if(!Array.isArray(entries))throw new TypeError('feedback entries must be an array');
  const valid=entries.filter(item=>Number.isInteger(item.rating)&&item.rating>=1&&item.rating<=5);
  const distribution={1:0,2:0,3:0,4:0,5:0};for(const item of valid)distribution[item.rating]++;
  const count=valid.length;const average=count?valid.reduce((sum,item)=>sum+item.rating,0)/count:0;
  return {count,average:Number(average.toFixed(2)),distribution,positiveCount:valid.filter(x=>x.rating>=4).length,negativeCount:valid.filter(x=>x.rating<=2).length,invalidCount:entries.length-count};
}
module.exports={summarizeFeedback};
