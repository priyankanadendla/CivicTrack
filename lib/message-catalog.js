'use strict';
function resolveMessage({locale,key,params={},catalogs,fallbackLocale='en'}) {
 if(!catalogs||typeof catalogs!=='object')throw new TypeError('catalogs are required.');
 const localized=catalogs[locale]?.[key], fallback=catalogs[fallbackLocale]?.[key], template=localized??fallback;
 if(typeof template!=='string')return {found:false,text:null,locale:null};
 const text=template.replace(/\{([a-zA-Z0-9_]+)\}/g,(match,name)=>Object.prototype.hasOwnProperty.call(params,name)?String(params[name]):match);
 return {found:true,text,locale:localized?locale:fallbackLocale};
}
module.exports={resolveMessage};
