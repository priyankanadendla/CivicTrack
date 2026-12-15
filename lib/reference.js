'use strict';
const {randomBytes}=require('node:crypto');
function generateReference(date=new Date()){if(!(date instanceof Date)||Number.isNaN(date.getTime()))throw new TypeError('date must be valid');const day=date.toISOString().slice(0,10).replace(/-/g,'');return `CT-${day}-${randomBytes(4).toString('hex').toUpperCase()}`;}
function isValidReference(value){return typeof value==='string'&&/^CT-\d{8}-[A-F0-9]{8}$/.test(value);}
module.exports={generateReference,isValidReference};
