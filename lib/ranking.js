'use strict';
const {needsReview,isMaskedName}=require('./quality');
const {newsURL}=require('../public/news-search');
// Approved annual DART 11011 imports only. Register future packages after review.
const packages=require('../data/ranking-packages.json');
const categories=[
 ['all','대한민국 전체',null,'업종 분류가 없는 회사도 포함합니다. 같은 사람이 여러 회사에서 받은 보수는 회사별로 표시합니다.'],
 ['securities','증권회사','SECURITIES','증권 중개업으로 확인된 회사의 공시를 집계합니다.'],
 ['banking','은행','BANKING','은행과 저축은행을 포함하고 금융지주회사는 제외합니다.',/^641(2|32)/],
 ['insurance','보험회사','INSURANCE','보험 및 재보험 회사의 공시를 포함합니다. 보험 관련 서비스업은 제외합니다.'],
 ['it','IT·인터넷','IT_INTERNET','기존 IT·인터넷 분류의 소프트웨어 및 정보 서비스 기업을 포함합니다.'],
 ['game','게임회사','GAME_CONTENT','게임·콘텐츠 업권 중 게임 소프트웨어 개발 및 공급업(5821)만 집계합니다.',/^5821/],
 ['semiconductor','반도체','SEMICONDUCTOR','반도체 제조와 반도체 제조용 기계 기업을 포함합니다.'],
 ['automotive','자동차·부품','AUTOMOTIVE','완성차 회사와 자동차 부품 제조사가 함께 포함됩니다.'],
 ['bio-pharma','바이오·제약','BIO_PHARMA','신약 연구, 의약품 제조 및 관련 사업을 하는 기업 중 해당 사업연도에 바이오·제약 업권으로 분류된 회사의 공시를 집계합니다.']
].map(([slug,title,code,scope,pattern])=>({slug,title,code,scope,pattern}));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sum=rows=>rows.reduce((n,r)=>n+BigInt(r.amount),0n);
const thresholds=[10,20,50,100];
function summarize(rows){
 const n=rows.length;
 if(!n)return null;
 const mid=Math.floor(n/2),total=sum(rows),leaders=new Map();
 for(const r of rows)leaders.set(r.company,(leaders.get(r.company)||0)+1);
 const most=Math.max(...leaders.values());
 const counts=thresholds.map(t=>rows.filter(r=>BigInt(r.amount)>=BigInt(t)*100000000n).length);
 return {count:n,max:rows[0].amount,average:String((total+BigInt(Math.floor(n/2)))/BigInt(n)),
  median:String((BigInt(rows[mid].amount)+BigInt(rows[Math.floor((n-1)/2)].amount)+1n)/2n),
  thresholds:counts,bins:[n,...counts].map((v,i)=>v-(counts[i]||0)),
  topSum:String(sum(rows.slice(0,10))),most,companies:[...leaders].filter(([,v])=>v===most).map(([k])=>k)};
}
function rank(rows){
 rows.sort((a,b)=>compare(BigInt(b.amount),BigInt(a.amount))||compare(a.company,b.company)||compare(a.name,b.name)||compare(a.position,b.position)||compare(a.id,b.id));
 let place=0;
 return rows.map(({id,...r},i)=>{
  if(!i||r.amount!==rows[i-1].amount)place=i+1;
  return {...r,rank:place,change:null};
 });
}
function build(records,manifest=packages){
 const ambiguous=new Set(), years=new Map(), filings=new Map(), unique=new Map(), conflicts=new Set();
 for(const r of records){
  const pack=manifest[r.package_sha],year=Number(r.fiscal_year);
  if(!pack||pack.report!=='11011'||!pack.years.includes(year)||r.source_unit!=='원'||!/^\d{14}$/.test(r.rcept_no))continue;
  if(!years.has(year))years.set(year,{year,updated:pack.date,complete:pack.complete,groups:new Map()});
  const y=years.get(year);
  y.updated=[y.updated,pack.date].sort().pop();y.complete=y.complete&&pack.complete;
  const companyKey=year+'/'+r.corp_code;
  if(filings.has(companyKey)&&filings.get(companyKey)!==r.rcept_no)conflicts.add(companyKey);
  filings.set(companyKey,r.rcept_no);
  const name=r.employee_name?.trim();
  if(!name||name==='-'||isMaskedName(name)||needsReview(r)||!/^\d+$/.test(r.compensation)||BigInt(r.compensation)<500000000n)continue;
  const key=companyKey+'/'+name;
  const old=unique.get(key);
  if(old&&(old.compensation!==r.compensation||old.position_name!==r.position_name))conflicts.add(key);
  if(old&&old.industry_code!==r.industry_code)ambiguous.add(key);
  unique.set(key,{...r,companyKey,year});
 }
 for(const [key,r] of unique){
  if(conflicts.has(key)||conflicts.has(r.companyKey))continue;
  const y=years.get(r.year);
  const row={corpCode:r.corp_code,matchKey:r.corp_code+"/"+r.employee_name.trim(),id:r.id,name:r.employee_name,company:r.company_name,position:r.position_name,amount:String(r.compensation),
   news:newsURL(r),source:'https://dart.fss.or.kr/dsaf001/main.do?rcpNo='+r.rcept_no};
  for(const c of categories){
   if(c.code&&(ambiguous.has(key)||r.industry_code!==c.code||c.pattern&&!c.pattern.test(r.ksic_code)))continue;
   if(!y.groups.has(c.slug))y.groups.set(c.slug,{slug:c.slug,title:c.title,scope:c.scope,rows:[]});
   y.groups.get(c.slug).rows.push(row);
  }
 }
 for(const y of years.values())for(const g of y.groups.values()){
  g.ranked=rank(g.rows);g.stats=summarize(g.rows);delete g.rows;
 }
 for(const y of years.values())for(const g of y.groups.values()){
  const prior=years.get(y.year-1)?.groups.get(g.slug);
  const positions=new Map(prior?.ranked.map(r=>[r.matchKey,r.rank]));
  g.top=g.ranked.slice(0,100).map(({matchKey,...r})=>{
   const previousRank=positions.get(matchKey)??null;
   return {...r,previousRank,change:previousRank===null?null:previousRank-r.rank};
  });
 }
 const list=[...years.values()].filter(y=>y.groups.size).sort((a,b)=>b.year-a.year);
 for(const y of list){
  for(const g of y.groups.values())delete g.ranked;
  y.groups=new Map(categories.filter(c=>y.groups.has(c.slug)).map(c=>[c.slug,y.groups.get(c.slug)]));
 }
 return list;
}
function service(getDB,aggregate=build){
 let cached,until=0,loading;
 return async function load(){
  if(Date.now()<until)return cached;
  if(!loading)loading=(async()=>{
   const keys=Object.keys(packages);
   const [rows]=await getDB().execute(`SELECT s.id,s.company_name,s.employee_name,s.position_name,s.compensation,s.fiscal_year,
     x.package_sha,x.corp_code,x.rcept_no,x.source_unit,i.industry_code,c.ksic_code,c.stock_code,c.legal_name
     FROM salary_dart_sources x JOIN salary_data s ON s.id=x.salary_id AND s.fiscal_year=x.fiscal_year
     LEFT JOIN industry_companies c ON c.corp_code=x.corp_code
     LEFT JOIN company_industries i ON i.corp_code=c.corp_code AND i.review_status='approved' AND i.is_primary=1
      AND s.fiscal_year>=i.valid_from_year AND (i.valid_to_year IS NULL OR s.fiscal_year<=i.valid_to_year)
     WHERE x.package_sha IN (${keys.map(()=>'?').join(',')}) ORDER BY s.id`,keys);
   cached=aggregate(rows);until=Date.now()+300000;return cached;
  })().finally(()=>{loading=null});
  return loading;
 };
}
module.exports={categories,build,service,rank,summarize,thresholds};
