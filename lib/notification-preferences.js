'use strict';
const CHANNELS=['email','sms','inApp'];
function normalizePreferences(input={}){if(!input||typeof input!=='object'||Array.isArray(input))throw new TypeError('Object required');return Object.fromEntries(CHANNELS.map(c=>[c,input[c]!==false]));}
function resolveChannels(preferences={},contacts={}){if(!preferences||typeof preferences!=='object'||!contacts||typeof contacts!=='object')throw new TypeError('Objects required');return CHANNELS.filter(c=>preferences[c]!==false&&(c==='inApp'||contacts[c]===true));}
module.exports={resolveChannels,normalizePreferences,CHANNELS};