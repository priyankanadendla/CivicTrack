'use strict';
const {randomUUID}=require('node:crypto');
function createAttachmentStorageKey({complaintId,originalName,uuid=randomUUID()}={}) {
 if(typeof complaintId!=='string'||! /^[A-Za-z0-9_-]{1,80}$/.test(complaintId))throw new TypeError('complaintId must be a safe identifier.');
 if(typeof originalName!=='string'||!originalName.trim())throw new TypeError('originalName is required.');
 const extension=/\.([A-Za-z0-9]{1,10})$/.exec(originalName.trim())?.[1]?.toLowerCase()||'bin';
 if(typeof uuid!=='string'||!/^[A-Za-z0-9-]{8,64}$/.test(uuid))throw new TypeError('uuid is invalid.');
 return `complaints/${complaintId}/${uuid}.${extension}`;
}
module.exports={createAttachmentStorageKey};