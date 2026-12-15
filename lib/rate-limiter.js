'use strict';
function createRateLimiter(options={}) {
  const limit=options.limit??60,windowMs=options.windowMs??60000,now=options.now||Date.now;
  if(!Number.isInteger(limit)||limit<1||!Number.isFinite(windowMs)||windowMs<=0)throw new RangeError('limit and windowMs must be positive');
  const buckets=new Map();
  return { check(key) { if(!key)throw new TypeError('rate limit key is required');const time=Number(now());const recent=(buckets.get(String(key))||[]).filter(ts=>time-ts<windowMs);const allowed=recent.length<limit;if(allowed)recent.push(time);buckets.set(String(key),recent);return {allowed,limit,remaining:Math.max(0,limit-recent.length),resetAt:recent.length?recent[0]+windowMs:time+windowMs};}, reset(key){if(key===undefined)buckets.clear();else buckets.delete(String(key));}, size(){return buckets.size;} };
}
module.exports={createRateLimiter};
