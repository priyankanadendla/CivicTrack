const test=require('node:test'),a=require('node:assert/strict'),{validateExternalUrl}=require('../lib/url-allowlist');
test('allows exact approved host',()=>a.equal(validateExternalUrl('https://maps.example.com/path',['maps.example.com']).valid,true));
test('allows subdomain of approved domain',()=>a.equal(validateExternalUrl('https://api.example.com',['example.com']).valid,true));
test('rejects lookalike suffix host',()=>a.equal(validateExternalUrl('https://example.com.attacker.test',['example.com']).reason,'host_not_allowed'));
test('rejects non-HTTPS URLs',()=>a.equal(validateExternalUrl('http://example.com',['example.com']).reason,'https_required'));