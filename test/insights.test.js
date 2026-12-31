const test=require('node:test'),assert=require('node:assert/strict');
const {stats,aggregate,minimum}=require('../lib/insights');
const {router}=require('../routes/insights');
const pack={ok:{report:'11011',date:'2026-11-14',years:[2024,2025],complete:true}};
const row=(i,fields={})=>({id:String(i),employee_name:'테스트'+i,position_name:'사원',company_name:'가',compensation:'500000000',corp_code:'00000001',fiscal_year:2025,package_sha:'ok',rcept_no:'12345678901234',source_unit:'원',industry_code:'SECURITIES',...fields});
test('distribution boundaries and interpolation without prior rounding',()=>{
 const s=stats([499999999,500000000,1e9,2e9,5e9,1e10].map(compensation=>({compensation})));
 assert.deepEqual(s.bins,[1,1,1,1,1,1]);assert.equal(s.n10,4);assert.equal(s.n100,1);
 assert.equal(s.average,18999999999/6);assert.equal(s.median,15e8);assert.equal(s.p90,75e8);assert.equal(s.topCount,1);
 assert.equal(stats([]),null);assert.equal(stats([row(1)]).p90,5e8);
 assert.equal(stats(Array(11).fill(row(1))).topSum,1e9);
});
test('duplicates, unresolved amendments, missing values and multiple industries',()=>{
 const y=aggregate([row(1),row(1),row(2,{corp_code:'00000002'}),row(2,{corp_code:'00000002',industry_code:'BANKING'}),
 row(3),row(3,{compensation:'600000000'}),row(4,{compensation:null}),row(5,{compensation:'oops'}),row(6,{compensation:'-1'}),
 row(7,{corp_code:'00000003'}),row(8,{corp_code:'00000003',rcept_no:'12345678901235'}),row(1,{corp_code:'00000004'})],pack)[0];
 assert.equal(y.summary.count,2);assert.equal(y.summary.companies,2);assert.equal(y.audit.invalid,3);
 assert.equal(y.audit.conflict,2);assert.equal(y.audit.filing,2);assert.equal(y.unknown.length,1);
 assert.equal(y.groups[0].change,null);assert(y.groups[0].small);
});
test('weighted disclosure and matched company change',()=>{
 const y=aggregate([row(1),row(2),row(3,{corp_code:'00000002',compensation:'2000000000'}),row(4,{fiscal_year:2024})],pack)[0];
 assert.equal(y.groups[0].change,100);assert.equal(y.groups[0].commonChange,0);
 assert.equal(stats(Array(minimum).fill(row(1))).small,false);
});
test('validation, small groups, CSV and year pages',async t=>{
 const app=require('express')();app.use(router(async()=>aggregate([row(1)],pack)));
 const s=app.listen(0,'127.0.0.1');t.after(()=>s.close());await require('node:events').once(s,'listening');
 const get=p=>fetch('http://127.0.0.1:'+s.address().port+p);
 assert.match(await (await get('/insights/industry/securities/2025')).text(),/noindex,follow/);
 assert.equal((await get('/api/insights/industry/summary?year=xyz')).status,400);
 assert.equal((await get('/insights/industry/2023')).status,404);
 const bytes=Buffer.from(await (await get('/api/insights/industry/export.csv')).arrayBuffer());assert.equal(bytes.subarray(0,3).toString('hex'),'efbbbf');
});
