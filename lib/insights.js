'use strict';
const {rank}=require('./ranking');
const {newsURL}=require('../public/news-search');
const {needsReview,isMaskedName}=require('./quality');
const manifest=require('../data/ranking-packages.json');
const catalog=require('../data/industry-categories.json').filter(c=>c.page_enabled);
const minimum=10;
const bands=[5,10,20,50,100];
const sum=a=>a.reduce((s,x)=>s+x,0);
const won=100000000;
function stats(records){
 if(!records.length)return null;
 const a=records.map(r=>Number(r.compensation)).sort((x,y)=>y-x);
 const count=a.length,total=sum(a);
 if(!Number.isSafeInteger(total))throw new RangeError('Amount outside exact integer range');
 const average=total/count,median=(a[Math.floor((count-1)/2)]+a[Math.floor(count/2)])/2;
 // P90 of ascending values equals P10 of descending values.
 const k=Math.floor((count-1)/10),weight=(count-1)%10;
 const p90=(a[k]*(10-weight)+(a[k+1]??a[k])*weight)/10;
 const topCount=Math.ceil(count/10),topSum=sum(a.slice(0,topCount));
 const bins=Array(6).fill(0);
 for(const v of a)bins[bands.filter(t=>v>=t*won).length]++;
 const s={count,companies:new Set(records.map(r=>r.corp_code)).size,total,average,median,max:a[0],p90,
  topCount,topSum,share:100*topSum/total,gap:average-median,ratio:average/median,bins,small:count<minimum};
 for(let i=1;i<bands.length;i++)s['n'+bands[i]]=sum(bins.slice(i+1));
 return s;
}
const pct=(a,b)=>b?(a/b-1)*100:null;
function validatedYears(records,packages=manifest){
 const byYear=new Map(),allowed=new Set(catalog.map(c=>c.code));
 for(const r of records){
  const year=Number(r.fiscal_year),pack=packages[r.package_sha];
  if(!pack||pack.report!=='11011'||!pack.years.includes(year))continue;
  if(!byYear.has(year))byYear.set(year,{year,updated:pack.date,complete:pack.complete,raw:[]});
  const y=byYear.get(year);
  y.updated=[y.updated,pack.date].sort().pop(); y.complete=y.complete&&pack.complete;y.raw.push(r);
 }
 const list=[];
 for(const y of byYear.values()){
  const reports=new Map(),identities=new Map(),codes=new Map(),valid=[],unknown=new Map();
  const audit={source:y.raw.length,invalid:0,masked:0,duplicate:0,conflict:0,filing:0,unclassified:0};
  function collect(map,key,value){if(!map.has(key))map.set(key,new Set());map.get(key).add(value)}
  for(const r of y.raw){
   if(!/^\d{8}$/.test(r.corp_code)||!/^\d{14}$/.test(r.rcept_no)){audit.invalid++;continue}
   collect(reports,r.corp_code,r.rcept_no);
   if(r.industry_code)collect(codes,r.corp_code,r.industry_code);
   if(r.source_unit!=='원'||!/^\d+$/.test(r.compensation)||needsReview(r)||BigInt(r.compensation)<500000000n){audit.invalid++;continue}
   const name=r.employee_name?.trim();
   if(!name||name==='-'||isMaskedName(name)){audit.masked++;continue}
   const key=r.corp_code+'/'+name;
   if(!identities.has(key))identities.set(key,[]);
   identities.get(key).push(r);
  }
  for(const rows of identities.values()){
   const r=rows[0],code=r.corp_code;
   if(reports.get(code).size!==1){audit.filing+=rows.length;continue}
   if(rows.some(t=>t.compensation!==r.compensation||t.position_name!==r.position_name)){audit.conflict+=rows.length;continue}
   audit.duplicate+=rows.length-1;
   const industry=codes.get(code);
   if(industry?.size!==1||!allowed.has(r.industry_code)){
    valid.push({...r,industry_code:null});
    audit.unclassified++;unknown.set(code,{code,name:r.company_name,reason:industry?.size>1?'주 업종 중복':'승인된 주 업종 없음'});continue;
   }
   valid.push(r);
  }
  delete y.raw;
  if(valid.length)list.push({...y,audit,unknown:[...unknown.values()],valid});
 }
 return list;
}
function aggregate(records,packages=manifest){
 const list=[];
 for(const {valid:all,...y} of validatedYears(records,packages)){
  const valid=all.filter(r=>r.industry_code);
  if(!valid.length)continue;
  const groups=[];
  for(const c of catalog){
   const rows=valid.filter(r=>r.industry_code===c.code);
   if(!rows.length)continue;
   const firms=new Map();
   for(const r of rows){if(!firms.has(r.corp_code))firms.set(r.corp_code,[]);firms.get(r.corp_code).push(r)}
   const companies=Array.from(firms,([code,a])=>({code,name:a[0].company_name,...stats(a)})).sort((a,b)=>b.average-a.average||a.code.localeCompare(b.code));
   const top=rank(rows.map(r=>({id:r.id,name:r.employee_name,company:r.company_name,position:r.position_name,amount:String(r.compensation),news:newsURL(r)}))).slice(0,100);
   groups.push({slug:c.slug,name:c.name,description:c.description,...stats(rows),firms:companies,top});
  }
  groups.sort((a,b)=>b.average-a.average);
  list.push({...y,groups,summary:stats(valid)});
 }
 list.sort((a,b)=>b.year-a.year);
 for(const y of list){
  const prev=list.find(t=>t.year===y.year-1);
  for(const g of y.groups){
   const old=prev?.groups.find(t=>t.slug===g.slug);
   g.change=pct(g.average,old?.average);
   g.commonChange=null;g.commonCount=0;
   if(old){
    const before=new Map(old.firms.map(f=>[f.code,f]));
    const same=g.firms.filter(f=>before.has(f.code));
    const avg=a=>sum(a.map(f=>f.total))/sum(a.map(f=>f.count));
    g.commonCount=same.length;
    if(same.length)g.commonChange=pct(avg(same),avg(same.map(f=>before.get(f.code))));
   }
  }
 }
 return list;
}
function brief({firms,top,...data}){return data}
function trends(list){
 return list.slice(0,5).reverse().map(y=>({year:y.year,groups:y.groups.map(brief)}));
}
module.exports={validatedYears,minimum,stats,aggregate,brief,trends};
