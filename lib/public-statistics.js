'use strict';
function suppressSmallGroups(groups,{minimumCount=5,countKey='count'}={}) {
 if(!Array.isArray(groups)) throw new TypeError('groups must be an array.');
 if(!Number.isInteger(minimumCount)||minimumCount<2) throw new RangeError('minimumCount must be an integer of at least 2.');
 return groups.map(group=>{const count=group[countKey];if(!Number.isInteger(count)||count<0)throw new TypeError(`Each group needs a non-negative integer ${countKey}.`);return count<minimumCount?{...group,[countKey]:null,suppressed:true}:{...group,suppressed:false};});
}
module.exports={suppressSmallGroups};
