'use strict';
const {randomBytes,scrypt:callback,timingSafeEqual}=require('node:crypto');const {promisify}=require('node:util');const scrypt=promisify(callback);const KEY_LENGTH=64;
async function hashPassword(password){if(typeof password!=='string'||password.length<8||password.length>1024)throw new RangeError('password must contain 8 to 1024 characters');const salt=randomBytes(16),derived=await scrypt(password,salt,KEY_LENGTH);return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;}
async function verifyPassword(password,encoded){if(typeof password!=='string'||typeof encoded!=='string')return false;const p=encoded.split('$');if(p.length!==3||p[0]!=='scrypt'||!/^[a-f0-9]{32}$/i.test(p[1])||!/^[a-f0-9]{128}$/i.test(p[2]))return false;const expected=Buffer.from(p[2],'hex'),actual=await scrypt(password,Buffer.from(p[1],'hex'),KEY_LENGTH);return timingSafeEqual(expected,actual);}
module.exports={hashPassword,verifyPassword};
