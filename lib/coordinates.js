'use strict';
function normalizeCoordinates({latitude,longitude}={}) {
 const lat=typeof latitude==='string'&&latitude.trim()!==''?Number(latitude):latitude;
 const lon=typeof longitude==='string'&&longitude.trim()!==''?Number(longitude):longitude;
 if(!Number.isFinite(lat)||!Number.isFinite(lon)) return {valid:false,latitude:null,longitude:null,error:'Coordinates must be numeric.'};
 if(lat < -90 || lat > 90 || lon < -180 || lon > 180) return {valid:false,latitude:null,longitude:null,error:'Coordinates are outside valid geographic ranges.'};
 return {valid:true,latitude:Math.round(lat*1e6)/1e6,longitude:Math.round(lon*1e6)/1e6,error:null};
}
module.exports={normalizeCoordinates};