'use strict';
const {Router}=require('express');
const {service}=require('../lib/ranking');
const {database}=require('../lib/db');
const {build}=require('../lib/companies');
const {render,directory,listURL}=require('../lib/company-pages');
const load=service(database,build);
async function paths(read=load){
 const {list,pages}=await read();
 return [...Array.from({length:pages},(_,i)=>listURL(i+1)),...list.filter(c=>c.indexable).map(c=>'/company/'+c.code)];
}
function router(read=load){
 const app=Router();
 app.get('/api/company-links',async(req,res)=>{
  const {links}=await read();
  res.set('Cache-Control','public, max-age=300').json(links);
 });
 app.get(['/companies','/companies/page/:page','/company/:code'],async(req,res)=>{
  const {page,code}=req.params;
  const missing=()=>res.status(404).set('X-Robots-Tag','noindex').send('기업 공시 정보를 찾을 수 없습니다.');
  if(code&&!/^\d{8}$/.test(code)||page&&!/^[1-9]\d{0,4}$/.test(page))return missing();
  if(page==='1')return res.redirect(301,'/companies');
  const data=await read();
  if(!data.list.length)return res.status(503).send('기업 자료를 준비하고 있습니다.');
  const firm=data.firms.get(code);
  if(code&&!firm||Number(page)>data.pages)return missing();
  res.set('Cache-Control','public, max-age=120');
  return res.send(firm?render(firm):directory(data,Number(page||1)));
 });
 return app;
}
module.exports={paths,router};
