'use strict';
function selectDeliveryChannel(preferred,available,policy={}) {
 if(!Array.isArray(available))throw new TypeError('available channels must be an array.');
 const order=policy[preferred]||[preferred];
 const candidates=[...new Set([preferred,...order])];
 const selected=candidates.find(channel=>available.includes(channel));
 return {channel:selected??null,usedFallback:Boolean(selected&&selected!==preferred),reason:selected?'channel-available':'no-supported-channel'};
}
module.exports={selectDeliveryChannel};