'use strict';
function pointInPolygon(point, polygon) {
 if(!point||!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)) throw new TypeError('point must contain finite latitude and longitude.');
 if(!Array.isArray(polygon)||polygon.length<3||polygon.some(p=>!p||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude))) throw new TypeError('polygon must contain at least three valid coordinates.');
 const {latitude:y,longitude:x}=point; let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
  const a=polygon[i],b=polygon[j];
  const crosses=(a.latitude>y)!==(b.latitude>y) && x<(b.longitude-a.longitude)*(y-a.latitude)/(b.latitude-a.latitude)+a.longitude;
  if(crosses) inside=!inside;
 }
 return inside;
}
function findServiceZone(point,zones) {
 if(!Array.isArray(zones)) throw new TypeError('zones must be an array.');
 return zones.find(z=>pointInPolygon(point,z.boundary))?.id??null;
}
module.exports={pointInPolygon,findServiceZone};