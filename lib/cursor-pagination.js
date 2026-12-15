'use strict';
function encodeCursor(value){return Buffer.from(JSON.stringify(value),'utf8').toString('base64url');}
function decodeCursor(cursor){if(typeof cursor!=='string'||!cursor||!/^[A-Za-z0-9_-]+$/.test(cursor))throw new TypeError('cursor must be a base64url string.');try{return JSON.parse(Buffer.from(cursor,'base64url').toString('utf8'));}catch{throw new TypeError('cursor does not contain valid JSON.');}}
function paginateAfter(items,{after=null,limit=20,key='id'}={}) {
 if(!Array.isArray(items))throw new TypeError('items must be an array.');
 if(!Number.isInteger(limit)||limit<1||limit>100)throw new RangeError('limit must be from 1 to 100.');
 const start=after===null?0:items.findIndex(item=>item[key]===decodeCursor(after));
 if(start<0)throw new RangeError('cursor item was not found.');
 const page=items.slice(start+(after===null?0:1),start+(after===null?0:1)+limit);
 return {items:page,nextCursor:page.length===limit?encodeCursor(page[page.length-1][key]):null};
}
module.exports={encodeCursor,decodeCursor,paginateAfter};