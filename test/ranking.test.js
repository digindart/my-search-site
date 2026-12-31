const test=require('node:test'),assert=require('node:assert/strict');
const {rank,summarize,build}=require('../lib/ranking');
const {money,render}=require('../lib/ranking-pages');
const {router}=require('../routes/ranking');
const express=require('express');
const manifest={valid:{report:'11011',complete:true,date:'2026-11-14',years:[2024,2025]}};
function row(i,extra={}){
 return {id:String(i),company_name:'회사',employee_name:'이름'+i,position_name:'직원',compensation:'500000000',
  fiscal_year:2025,package_sha:'valid',source_unit:'원',rcept_no:'20260301000001',corp_code:'00000001',industry_code:'BANKING',ksic_code:'64121',...extra};
}
test('won, thresholds, median and exact totals',()=>{
 assert.deepEqual(['3850000000','1520000000','580000000'].map(money),['38억 5,000만원','15억 2,000만원','5억 8,000만원']);
 const s=summarize([100,50,20,10,5].map(t=>({company:'a',amount:String(t*1e8)})));
 assert.deepEqual(s.bins,[1,1,1,1,1]);assert.equal(s.median,'2000000000');
 assert.equal(summarize([{amount:'9007199254740993'},{amount:'9007199254740995'}]).median,'9007199254740994');
});
test('ties and stable order',()=>{
 const rows=[['나','500'],['가','500'],['다','400']].map(([company,amount])=>({company,amount}));
 assert.deepEqual(rank(rows).map(r=>[r.company,r.rank]),[['가',1],['나',1],['다',3]]);
});
test('verified annual rows only, ambiguous corrections and non-bank holding companies excluded',()=>{
 const data=build([row(1),row(1),row(2,{ksic_code:'64992'}),row(3,{package_sha:'other'}),row(4,{employee_name:'홍○동'}),
  row(5),row(5,{compensation:'600000000'}),row(6,{corp_code:'b'}),row(7,{corp_code:'b',rcept_no:'20260301000002'})],manifest)[0];
 assert.equal(data.groups.get('all').stats.count,2);assert.equal(data.groups.get('banking').stats.count,1);
});
test('API, rendered SEO, navigation, full statistics and invalid requests',async t=>{
 const list=build(Array.from({length:110},(_,i)=>row(i,{compensation:String(500000000+i)})),manifest);
 const app=express();app.use(router(async()=>list));
 const server=app.listen(0,'127.0.0.1');t.after(()=>server.close());await require('node:events').once(server,'listening');
 const read=path=>fetch('http://127.0.0.1:'+server.address().port+path);
 const d=await (await read('/api/ranking/all/2025?page=5')).json();
 assert.equal(d.detail.stats.count,110);assert.equal(d.detail.rows.length,20);assert.equal(d.detail.rows.at(-1).rank,100);
 const html=render(d);assert(html.includes('canonical" href="https://salaryinsight.co.kr/ranking/all/2025?page=5'));
 assert(!html.includes('>원문</a>'));
 assert.equal(html.match(/>더 알아보기<\/a>/g).length,20);
 assert(html.includes('https://dart.fss.or.kr/'));
 const items=JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1])['@graph'][1].itemListElement;
 assert.equal(items[0].position,81);assert.equal(items.length,20);
 for(const path of ['game','all/2023','all/2025?page=6','all/2025?page=0','all/2025?page=1&page=2','executives'])assert.equal((await read('/ranking/'+path)).status,404);
});

test('bio-pharma uses the approved industry code, not a company name',()=>{
 const list=build([row(1,{industry_code:'BIO_PHARMA'}),row(2,{company_name:'바이오제약',industry_code:null})],manifest);
 const group=list[0].groups.get('bio-pharma');
 assert.equal(group.stats.count,1);
 assert.equal(group.top[0].name,'이름1');
});
test('movement uses full prior ranks, corporate identity, category and ties',()=>{
 const prior=Array.from({length:101},(_,i)=>row(i,{fiscal_year:2024,compensation:i===100?'500000000':'600000000'}));
 const current=[row(100,{compensation:'900000000'}),row(1,{compensation:'900000000'}),row(2),row(3,{corp_code:'00000002'}),row(4,{industry_code:'SECURITIES'})];
 const [now,last]=build([...current,...prior],manifest);
 const find=i=>now.groups.get('all').top.find(r=>r.name==='이름'+i);
 assert.equal(find(100).previousRank,101);assert.equal(find(100).change,100);
 assert.equal(find(1).change,0);assert.equal(find(2).change,-2);
 assert.equal(find(3).change,null);assert.equal(find(4).change,-2);
 assert.equal(now.groups.get('securities').top[0].previousRank,null);
 assert(last.groups.get('all').top.every(r=>r.change===null));
});
