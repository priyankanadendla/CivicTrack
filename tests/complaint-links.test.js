const test=require('node:test'),a=require('node:assert/strict'),{buildComplaintUrl}=require('../lib/complaint-links');
test('encodes reference as a path segment',()=>a.equal(buildComplaintUrl('https://civic.example/','CT/123'),'https://civic.example/complaints/CT%2F123'));
test('removes base query and fragment',()=>a.equal(buildComplaintUrl('https://civic.example/app?x=1#top','A-1'),'https://civic.example/app/complaints/A-1'));
test('rejects javascript schemes',()=>a.throws(()=>buildComplaintUrl('javascript:alert(1)','x'),TypeError));
test('rejects blank reference',()=>a.throws(()=>buildComplaintUrl('https://civic.example',' '),TypeError));