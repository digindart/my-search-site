const test=require('node:test'),assert=require('node:assert/strict');
const {build}=require('../lib/companies');
const {render}=require('../lib/company-pages');
const {router,paths}=require('../routes/companies');
const express=require('express');
const manifest={ok:{report:'11011',date:'2026-11-14',years:[2024,2025],complete:true}};
const row=(id,extra={})=>({id:String(id),company_name:'테스트',employee_name:'가',position_name:'이사',compensation:'700000000',corp_code:'00000001',stock_code:'000001',fiscal_year:2025,package_sha:'ok',rcept_no:'12345678901234',source_unit:'원',industry_code:'SECURITIES',...extra});
test('DART IDs preserve name changes and avoid linking ambiguous company names',()=>{
 const data=build([row(1),row(2,{company_name:'옛 이름',fiscal_year:2024}),row(3,{corp_code:'00000002',industry_code:null})],manifest);
 assert.equal(data.list.length,2);
 assert.equal(data.links['2024/옛 이름'],'00000001');
 assert.equal(data.links['2025/테스트'],undefined);
 assert.equal(data.firms.get('00000001').years.length,2);
 assert(!data.firms.get('00000002').years[0].sector);
});
test('company rankings use annual rows only, handle ties and escape HTML',()=>{
 const data=build([row(1),row(1),row(2,{employee_name:'<tag>'}),row(3,{employee_name:'나',compensation:'500000000'}),row(4,{employee_name:'박○○'}),row(5,{package_sha:'no'})],manifest);
 const f=data.list[0],y=f.years[0];assert.deepEqual(y.people.map(p=>p.rank),[1,1,3]);assert.equal(y.median,700000000);
 const html=render(f);assert(html.includes('&lt;tag&gt;'));assert(!html.includes('<tag>'));assert(html.includes('종목코드 000001'));
});
test('directory, canonical URLs, thin pages, 404s and sitemap',async t=>{
 const data=build([row(1),row(2,{fiscal_year:2024}),row(3,{corp_code:'00000002'})],manifest);
 const read=async()=>data,app=express();app.use(router(read));
 const s=app.listen(0,'127.0.0.1');t.after(()=>s.close());await require('node:events').once(s,'listening');
 const get=path=>fetch('http://127.0.0.1:'+s.address().port+path);
 assert.deepEqual(await paths(read),['/companies','/company/00000001']);
 assert.match(await (await get('/company/00000002')).text(),/noindex,follow/);
 assert.match(await (await get('/company/00000001')).text(),/canonical" href="https:\/\/salaryinsight.co.kr\/company\/00000001"/);
 assert.equal((await get('/companies')).status,200);
 for(const path of ['/company/1234','/company/99999999','/companies/page/2'])assert.equal((await get(path)).status,404);
});
