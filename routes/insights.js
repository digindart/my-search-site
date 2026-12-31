'use strict';
const {Router}=require('express');
const {database}=require('../lib/db');
const {service}=require('../lib/ranking');
const {aggregate,brief,minimum,trends}=require('../lib/insights');
const {serialize}=require('../public/csv');
const {render,columns}=require('../lib/insight-pages');
const load=service(database,aggregate);
const root='/insights/industry';
async function paths(){
 const years=await load();
 return years.flatMap(y=>[root+'/'+y.year,...y.groups.filter(g=>!g.small).map(g=>root+'/'+g.slug+'/'+y.year)]);
}
function router(read=load){
 const app=Router();
 async function respond(req,res){
  const api=req.path.startsWith('/api/'),{view,section}=req.params;
  const fail=(status=404)=>res.status(status).json({error:status===503?'자료를 불러오지 못했습니다.':'조회 조건을 확인하세요.'});
  const isYear=/^\d{4}$/.test(view);
  const year=api?req.query.year:isYear?view:section;
  const page=req.query.page??'1';
  if((year!==undefined&&(typeof year!=='string'||!/^\d{4}$/.test(year)))||typeof page!=='string'||!/^[1-9]\d{0,3}$/.test(page)||(!api&&isYear&&section))return fail(400);
  const list=await read();
  if(!list.length)return fail(503);
  const y=year?list.find(a=>a.year===+year):list.find(a=>a.complete)||list[0];
  if(!y)return fail();
  const g=y.groups.find(a=>a.slug===view);
  res.set('Cache-Control','public, max-age=120');
  if(!api){
   if(view&&!isYear&&!g)return fail();
   if(!year)return res.redirect(302,root+'/'+(g?g.slug+'/':'')+y.year);
   return res.send(render(list,y,g));
  }
  const wrap=data=>res.json({year:y.year,updated:y.updated,complete:y.complete,minimum,data});
  if(section){
   if(!g||!['companies','ranking'].includes(section))return fail();
   const rows=section==='companies'?g.firms:g.top,start=(page-1)*20;
   if(start>=rows.length)return fail();
   return wrap({total:rows.length,page:+page,rows:rows.slice(start,start+20)});
  }
  if(view==='summary')return wrap({...y.summary,leader:y.groups.find(t=>!t.small)?.name,audit:y.audit,unclassifiedCompanies:y.unknown.length});
  if(view==='statistics')return wrap(y.groups.map(brief));
  if(view==='distribution')return wrap(y.groups.map(({name,slug,count,bins})=>({name,slug,count,bins,percentages:bins.map(n=>100*n/count)})));
  if(view==='trends')return wrap(trends(list));
  if(view==='export.csv'){
   const header=columns.map(([,name])=>name).map((s,i)=>[4,5,6,7].includes(i)?s+'(원)':s);
   const rows=y.groups.map((t,i)=>columns.map(([k])=>k==='rank'?i+1:k==='change'?t.change==null?'':t.change.toFixed(4)+'%':t[k]));
   return res.attachment('industry-'+y.year+'.csv').type('text/csv').send('\uFEFF'+serialize([header,...rows]).replace(/"'-(\d+\.\d+%)"/g,'"-$1"'));
  }
  return g?wrap(brief(g)):fail();
 }
 app.get([root,root+'/:view',root+'/:view/:section','/api'+root+'/:view','/api'+root+'/:view/:section'],respond);
 return app;
}
module.exports={paths,router};
