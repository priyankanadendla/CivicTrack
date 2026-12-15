'use strict';
function parseCsv(text,options={}) {
  if(typeof text!=='string')throw new TypeError('CSV input must be a string');
  const delimiter=options.delimiter||',';if(delimiter.length!==1)throw new RangeError('delimiter must be one character');
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}else if(ch==='"'&&field==='')quoted=true;else if(ch===delimiter){row.push(field);field='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v!==''))rows.push(row);row=[];field='';}else field+=ch;}
  if(quoted)throw new SyntaxError('CSV contains an unterminated quoted field');
  row.push(field);if(row.some(v=>v!==''))rows.push(row);
  if(!rows.length)return [];
  const headers=rows.shift().map(h=>h.trim().replace(/^\uFEFF/,''));
  if(headers.some(h=>!h)||new Set(headers).size!==headers.length)throw new SyntaxError('CSV headers must be non-empty and unique');
  return rows.map((values,index)=>{if(values.length!==headers.length)throw new SyntaxError(`CSV row ${index+2} has ${values.length} fields; expected ${headers.length}`);return Object.fromEntries(headers.map((header,i)=>[header,values[i]]));});
}
module.exports={parseCsv};
