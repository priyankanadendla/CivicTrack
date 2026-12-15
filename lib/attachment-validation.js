'use strict';
const path=require('node:path');
const ALLOWED=Object.freeze({'.pdf':['application/pdf'],'.png':['image/png'],'.jpg':['image/jpeg'],'.jpeg':['image/jpeg'],'.webp':['image/webp']});
const DEFAULT_MAX_BYTES=5*1024*1024;
function validateAttachment(file,options={}) {
  const errors=[];if(!file||typeof file!=='object')return {valid:false,errors:['file metadata is required']};
  const name=String(file.name||'');const ext=path.extname(name).toLowerCase();const allowed=ALLOWED[ext];
  if(!name||name==='.'||name==='..'||/[\\/\\\\\u0000-\u001f]/.test(name)||name.includes('..'))errors.push('filename is invalid');
  if(!allowed)errors.push('file extension is not allowed');
  else if(!allowed.includes(String(file.mimeType||'').toLowerCase()))errors.push('file MIME type does not match its extension');
  const maxBytes=options.maxBytes??DEFAULT_MAX_BYTES;
  if(!Number.isInteger(file.size)||file.size<1)errors.push('file size must be a positive integer');
  else if(file.size>maxBytes)errors.push(`file exceeds maximum size of ${maxBytes} bytes`);
  return {valid:errors.length===0,errors, ...(errors.length===0?{safeName:path.basename(name),extension:ext}: {})};
}
module.exports={ALLOWED_ATTACHMENT_TYPES:ALLOWED,DEFAULT_MAX_BYTES,validateAttachment};
