'use strict';
function safeCsvCell(value){const text=String(value??'');return /^[\s\u0000-\u001f]*[=+@-]/.test(text)?'\''+text:text;}
function toCsv(rows,columns){if(!Array.isArray(rows)||!Array.isArray(columns)||columns.some(c=>typeof c!=='string'))throw new TypeError('rows and column names are required');const quote=v=>'"'+safeCsvCell(v).replace(/"/g,'""')+'"';return [columns.map(quote).join(','),...rows.map(row=>columns.map(c=>quote(row?.[c])).join(','))].join('\r\n');}
module.exports={safeCsvCell,toCsv};