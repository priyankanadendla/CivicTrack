'use strict';
function isDepartmentAvailable(date,weeklyHours) {
 const d=new Date(date);if(Number.isNaN(d.getTime()))throw new TypeError('date must be valid.');
 if(!weeklyHours||typeof weeklyHours!=='object')throw new TypeError('weeklyHours must be an object.');
 const day=['sun','mon','tue','wed','thu','fri','sat'][d.getDay()],slot=weeklyHours[day];if(!slot)return false;
 const toMinutes=s=>{if(typeof s!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw new TypeError('Hours must use HH:MM.');const [h,m]=s.split(':').map(Number);return h*60+m;};
 const now=d.getHours()*60+d.getMinutes(),open=toMinutes(slot.open),close=toMinutes(slot.close);
 return open<close?now>=open&&now<close:open>close?(now>=open||now<close):false;
}
module.exports={isDepartmentAvailable};