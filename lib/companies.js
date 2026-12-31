'use strict';
const {validatedYears,stats}=require('./insights');
const {rank}=require('./ranking');
const {newsURL}=require('../public/news-search');
const catalog=require('../data/industry-categories.json');
const featured=[
 ['00126380','삼성전자'],['00164779','SK하이닉스'],['00164742','현대자동차'],
 ['00266961','NAVER'],['00258801','카카오'],['00104856','삼성증권']
];
const directorySize=60;
function build(records,packages){
 const firms=new Map(),links=new Map(),sectors=new Map();
 for(const {year,valid,updated,complete} of validatedYears(records,packages).sort((a,b)=>b.year-a.year)){
  const byCode=new Map(),industryRows=new Map();
  for(const r of valid){
   if(!byCode.has(r.corp_code))byCode.set(r.corp_code,[]);
   byCode.get(r.corp_code).push(r);
   if(r.industry_code){
    if(!industryRows.has(r.industry_code))industryRows.set(r.industry_code,[]);
    industryRows.get(r.industry_code).push(r);
   }
   const key=year+'/'+r.company_name;
   if(!links.has(key))links.set(key,r.corp_code);
   else if(links.get(key)!==r.corp_code)links.set(key,null);
  }
  const sectorsThisYear=new Map();
  for(const [key,rows] of industryRows){
   const category=catalog.find(c=>c.code===key);
   if(category)sectorsThisYear.set(key,{slug:category.slug,name:category.name,...stats(rows),peers:[]});
  }
  sectors.set(year,sectorsThisYear);
  for(const [code,rows] of byCode){
   const r=rows[0],name=r.company_name;
   if(!firms.has(code))firms.set(code,{code,name,stock:r.stock_code,legal:r.legal_name,years:[],count:0});
   const firm=firms.get(code),sector=sectorsThisYear.get(r.industry_code);
   const summary=stats(rows);
   const people=rank(rows.map(t=>({id:t.id,company:t.company_name,name:t.employee_name,position:t.position_name,
    amount:String(t.compensation),news:newsURL(t)})));
   firm.years.push({year,updated,complete,name,sector,people,receipt:r.rcept_no,...summary});
   firm.count+=rows.length;
   if(sector)sector.peers.push({code,name,average:summary.average});
  }
 }
 for(const groups of sectors.values())for(const s of groups.values())s.peers.sort((a,b)=>b.average-a.average||a.code.localeCompare(b.code));
 for(const firm of firms.values()){
  firm.indexable=firm.count>=3||firm.years.length>=2;
  for(const y of firm.years){
   const old=firm.years.find(t=>t.year===y.year-1);
   for(const r of y.people){
    const match=old?.people.find(t=>t.name.trim()===r.name.trim());
    r.change=match?match.rank-r.rank:null;
   }
  }
 }
 const list=[...firms.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko')||a.code.localeCompare(b.code));
 return {firms,list,links:Object.fromEntries([...links].filter(([,v])=>v)),pages:Math.ceil(list.length/directorySize)};
}
module.exports={build,featured,directorySize};
