'use strict';
const {Router}=require('express');
const {service,categories}=require('../lib/ranking');
const {database}=require('../lib/db');
const {render}=require('../lib/ranking-pages');
const load=service(database);
const url=(slug,year)=>slug?'/ranking/'+slug+'/'+year:'/ranking/year/'+year;
async function paths(){
 const list=await load();
 return list.length?['/ranking',...list.flatMap(y=>[url(null,y.year),...[...y.groups.values()].filter(g=>g.stats.count>=3).map(g=>url(g.slug,y.year))])]:[];
}
function router(read=load){
 const routes=Router();
 async function respond(req,res){
  const {slug,year}=req.params,api=req.path.startsWith('/api/'),page=req.query.page??'1';
  const hub=!slug||slug==='year';
  const missing=()=>api?res.status(404).json({error:'조회할 순위가 없습니다.'}):res.status(404).type('text').send('조회할 순위가 없습니다.');
  if(Object.keys(req.query).some(k=>['category','year','slug'].includes(k))||(slug==='year'&&!year)||(!hub&&!categories.some(c=>c.slug===slug))||(year&&!/^\d{4}$/.test(year))||
     typeof page!=='string'||!/^[1-5]$/.test(page)||hub&&page!=='1')return missing();
  const list=await read();
  if(!list.length)return res.status(503).send('검증된 연간 자료를 준비하고 있습니다.');
  const y=year?list.find(x=>x.year===Number(year)):list.find(x=>x.complete)||list[0];
  if(!y)return missing();
  const group=y.groups.get(slug);
  if(!hub&&(!group||(+page-1)*20>=group.top.length))return missing();
  const base=url(hub?null:slug,y.year);
  if(!api&&!year&&!hub)return res.redirect(302,base+(+page>1?'?page='+page:''));
  const data={year:y.year,updated:y.updated,complete:y.complete,
   years:list.filter(v=>hub||v.groups.has(slug)).map(v=>({year:v.year,complete:v.complete,url:url(hub?null:slug,v.year)})),
   cards:[...y.groups.values()].map(g=>({slug:g.slug,title:g.title,count:g.stats.count,url:url(g.slug,y.year),preview:g.top.slice(0,3)})),
   base,page:Number(page)};
  if(group){
   const trend=list.slice().reverse().map(v=>{const s=v.groups.get(slug)?.stats;
    return {year:v.year,max:s?.max??null,ten:s?.thresholds[0]??null,count:s?.count??null};});
   data.detail={slug,title:group.title,scope:group.scope,stats:group.stats,trend,
    rows:group.top.slice((page-1)*20,page*20),topTen:group.top.slice(0,10),pages:Math.ceil(group.top.length/20)};
  }
  res.set('Cache-Control','public, max-age=120');
  return api?res.json(data):res.send(render(data));
 }
 for(const prefix of ['/ranking','/api/ranking'])routes.get([prefix,prefix+'/:slug',prefix+'/:slug/:year'],respond);
 return routes;
}
module.exports={router,paths};
