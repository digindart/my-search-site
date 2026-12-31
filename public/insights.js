'use strict';
(()=>{
 const all=(s,root=document)=>[...root.querySelectorAll(s)];
 const one=(s,root=document)=>root.querySelector(s);
 const money=v=>(v/1e8).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})+'억';
 function toggle(id,action){
  const parent=document.getElementById(id);
  if(!parent)return;
  for(const b of all('button',parent))b.addEventListener('click',()=>{
   all('button',parent).forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
   action(b.dataset.key);
  });
 }
 for(const id of ['compare','threshold'])toggle(id,key=>{
  const box=one('#'+id+'-bars');
  const val=row=>JSON.parse(row.dataset.values)[key];
  const max=Math.max(...all('.measure',box).map(val));
  for(const group of all('.series',box)){
   all('.measure',group).sort((a,b)=>val(b)-val(a)).forEach((row,i)=>{
    const value=val(row);
    one('b',row).textContent=i+1;
    one('i',row).style.width=(max?100*value/max:0)+'%';
    one('strong',row).textContent=id==='compare'?money(value):value+'건 · '+(100*value/row.dataset.count).toFixed(1)+'%';
    group.append(row);
   });
  }
 });
 all('#stats th button').forEach((b,i)=>b.addEventListener('click',()=>{
  const body=one('#stats tbody'),th=b.parentElement;
  const asc=th.hasAttribute('aria-sort')?th.getAttribute('aria-sort')!=='ascending':i<2;
  all('#stats th').forEach(h=>h.removeAttribute('aria-sort'));
  th.setAttribute('aria-sort',asc?'ascending':'descending');
  all('tr',body).sort((a,b)=>{
   const x=a.cells[i].dataset.value,y=b.cells[i].dataset.value;
   if(!x||!y)return Number(!x)-Number(!y);
   return (asc?1:-1)*(i===1?x.localeCompare(y,'ko'):Number(x)-Number(y));
  }).forEach(r=>body.append(r));
 }));
 const series=JSON.parse(one('#trend-data').textContent);
 const choices=all('.checks input'),plot=one('#trend-plot');
 const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
 function draw(key){
  const active=series.filter((s,i)=>!choices.length||choices[i].checked);
  plot.replaceChildren();
  if(!active.length)plot.textContent='비교할 업종을 선택하세요.';
  const max=Math.max(0,...active.flatMap(s=>s.points.map(p=>p[key]??0)));
  for(const s of active){
   plot.append(el('h3',s.name));
   for(const p of s.points){
    const line=el('div','');line.className='trend';
    const rail=el('span','');rail.className='rail';
    const v=p[key],bar=el('i','');
    if(v!=null){bar.style.width=(max?100*v/max:0)+'%';rail.append(bar)}
    line.append(el('b',p.year+'년'),rail,el('strong',v==null?'자료 없음':key==='count'||key==='n10'?v+'건':money(v)),el('small',p.count?p.companies+'개사 · '+p.count+'건':''));
    plot.append(line);
   }
  }
 }
 toggle('trends',draw);
 choices.forEach(c=>c.onchange=()=>draw(one('#trends [aria-pressed=true]').dataset.key));
 draw('average');
 const people=one('#people tbody');
 if(people&&people.rows.length>20){
  const nav=el('nav','');nav.className='switch pages';nav.setAttribute('aria-label','순위 페이지');
  const show=i=>{
   [...people.rows].forEach((r,j)=>r.hidden=Math.floor(j/20)!==i);
   all('button',nav).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  };
  for(let i=0;i<Math.ceil(people.rows.length/20);i++){
   const b=el('button',i+1);b.onclick=()=>{show(i);people.closest('.scroll').scrollIntoView()};nav.append(b);
  }
  people.closest('.scroll').after(nav);show(0);
 }
})();
