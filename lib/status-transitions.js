'use strict';
const TRANSITIONS=Object.freeze({Submitted:['In Progress','Rejected'],'In Progress':['Resolved','Rejected'],Resolved:['In Progress'],Rejected:[]});
function canTransition(from,to){return Boolean(TRANSITIONS[from]&&TRANSITIONS[from].includes(to));}
function validateTransition(from,to){if(!TRANSITIONS[from])return {valid:false,reason:`Unknown current status: ${from}`};if(!TRANSITIONS[to]&&to!=='Submitted')return {valid:false,reason:`Unknown target status: ${to}`};if(!canTransition(from,to))return {valid:false,reason:`Transition from ${from} to ${to} is not allowed`};return {valid:true,reason:null};}
function getAllowedTransitions(status){return [...(TRANSITIONS[status]||[])];}
module.exports={TRANSITIONS,canTransition,validateTransition,getAllowedTransitions};
