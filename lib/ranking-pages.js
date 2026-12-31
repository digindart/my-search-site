'use strict';
const {esc}=require('./pages');
const {siteHeader}=require('./brand');
const {thresholds}=require('./ranking');
const origin='https://salaryinsight.co.kr';
const intro='금융감독원 전자공시 자료를 기반으로 대한민국 기업의 고액보수 수령자와 보상 수준을 확인하세요.';
const disclaimer='본 정보는 금융감독원 전자공시시스템(DART)에 공개된 기업의 사업보고서 등 공식 공시자료를 기반으로 제공합니다. 공시상 보수총액에는 급여, 상여금, 퇴직금 및 기타 보수가 포함될 수 있으며, 일반적인 계약연봉과 다를 수 있습니다. 본 순위는 수집된 공시자료를 기준으로 하며 대한민국 전체 근로자의 연봉 순위를 의미하지 않습니다.';
const num=n=>n.toLocaleString('ko-KR');
function money(value){
 const n=(BigInt(value)+5000n)/10000n,e=n/10000n,m=n%10000n;
 return (e?num(e)+'억'+(m?' ':''):'')+(m?num(m)+'만':'')+'원';
}
const amount=v=>`<strong title="${num(BigInt(v))}원">${money(v)}</strong>`;
const link=(url,text,active=false)=>`<a href="${esc(url)}"${active?' aria-current="page"':''}>${esc(text)}</a>`;
const pageUrl=(base,page)=>base+(page>1?'?page='+page:'');
const badge=r=>`<b class="place ${r.rank<=3?'medal':''}">${r.rank}</b>`;
function cards(d){
 return `<div class="deck">${d.cards.map(c=>`<article><div class="cardtop"><h2>${esc(c.title)}</h2><span>TOP 100</span></div>
 <p>공시 ${num(c.count)}건</p>${c.preview.map(r=>`<div class="person">${badge(r)}<div>${esc(r.name)}<small>${esc(r.company)}</small></div>${amount(r.amount)}</div>`).join('')}
 <a class="view" href="${c.url}">${esc(c.title)} 전체 순위 보기 →</a></article>`).join('')}</div>`;
}
function plot(title,items,format){
 const max=Math.max(...items.map(i=>Number(i[1])));
 return `<figure><figcaption>${title}</figcaption>${items.map(([key,value])=>`<div class="bar"><div>${esc(key)}<b>${value==null?'자료 없음':format(value)}</b></div><div class="track"><i style="width:${max?Number(value)*100/max:0}%"></i></div></div>`).join('')}</figure>`;
}
function charts({stats,topTen,trend}){
 const labels=['5억 이상 10억 미만','10억 이상 20억 미만','20억 이상 50억 미만','50억 이상 100억 미만','100억 이상'];
 const count=n=>num(n)+'건';
 return `<h2>보수 분포와 연도별 추이</h2><div class="plots">
 ${plot('상위 '+topTen.length+'건 보수총액',topTen.map(r=>[r.name+' · '+r.company,r.amount]),money)}
 ${plot('보수 구간별 공시 건수',labels.map((l,i)=>[l,stats.bins[i]]),count)}
 ${plot('연도별 최고 보수총액',trend.map(t=>[t.year+'년',t.max]),money)}
 ${plot('연도별 10억원 이상 공시',trend.map(t=>[t.year+'년',t.ten]),count)}</div>`;
}
function movement(row,year){
 if(row.previousRank==null)return '–';
 const dir=row.change>0?'up':row.change<0?'down':'same';
 const text=row.change===0?'순위 유지':(row.change>0?'▲ ':'▼ ')+num(Math.abs(row.change))+'위';
 return `<span class="movement ${dir}">${text}</span><small>${year-1}년 ${num(row.previousRank)}위</small>`;
}
function detail(d){
 const g=d.detail,s=g.stats,first=g.topTen[0],prior=g.trend.find(t=>t.year===d.year-1)?.count;
 const diff=prior==null?'전년도 비교 자료가 없습니다.':prior===s.count?'전년도와 건수가 같습니다.':`전년보다 ${num(Math.abs(s.count-prior))}건 ${s.count>prior?'늘었습니다':'줄었습니다'}.`;
 const metrics=[['공시 건수',num(s.count)+'건'],['최고 보수',money(s.max)],['공시 평균',money(s.average)],['중앙값',money(s.median)],...thresholds.map((t,i)=>[t+'억원 이상',num(s.thresholds[i])+'건'])];
 return `<section class="metrics">${metrics.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</section>
 <p class="note">해당 범위의 전체 유효 공시 기준입니다. 공시 평균은 전체 직원의 평균 연봉과 다릅니다.</p>
 <section class="insight"><h2>${d.year}년 ${esc(g.title)} 공시 요약</h2>
 <p>공시 보수는 총 ${num(s.count)}건으로 ${diff} 최고 보수는 ${esc(first.company)} ${esc(first.name)}의 ${money(s.max)}입니다. 상위 ${g.topTen.length}건의 합계는 ${money(s.topSum)}입니다.</p>
 <p>공시 건수가 가장 많은 기업은 ${esc(s.companies.join(', '))}이며 ${s.companies.length>1?'각각 ':''}${s.most}건입니다.</p></section>
 <h2>보수총액 순위 <small>${(d.page-1)*20+1}–${(d.page-1)*20+g.rows.length} / ${Math.min(s.count,100)}건</small></h2>
 <p class="note">동액은 공동순위입니다. ${prior==null?'비교할 전년도 자료가 없어 순위 변동을 –로 표시합니다.':'▲ 상승 · ▼ 하락 · – 비교 불가. 같은 분류에서 법인 고유번호와 성명이 일치하는 공시를 전년도 100위 밖까지 비교합니다. 개인 식별자가 없어 같은 회사의 동명이인은 구분하기 어렵습니다.'}</p>
 <table><thead><tr>${['순위','이름','회사명','직위','보수총액','전년 대비 순위','관련 정보'].map(t=>'<th scope="col">'+t+'</th>').join('')}</tr></thead><tbody>
 ${g.rows.map(r=>`<tr><td>${badge(r)}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.company)}</td><td>${esc(r.position)}</td><td>${amount(r.amount)}</td><td>${movement(r,d.year)}</td>
 <td><a class="more" target="_blank" rel="noopener noreferrer" href="${esc(r.news)}">더 알아보기</a></td></tr>`).join('')}</tbody></table>
 <nav class="pills pages" aria-label="순위 페이지">${Array.from({length:g.pages},(_,i)=>link(pageUrl(d.base,i+1),String(i+1),i+1===d.page)).join('')}</nav>
 ${charts(g)}<h2>다른 연봉 랭킹</h2><nav class="pills">${d.cards.filter(c=>c.slug!==g.slug).map(c=>link(c.url,c.title)).join('')}</nav>`;
}
function render(d){
 const g=d.detail,year=d.year,canonical=origin+pageUrl(d.base,d.page);
 const heading=g?year+'년 '+g.title+' 고액보수 순위 TOP 100':'대한민국 연봉 랭킹';
 const title=(g?heading:year+'년 '+heading)+(d.page>1?' · '+d.page+'페이지':'')+' | Salary Insight';
 const desc=g?year+'년 '+g.title+' 공시 '+num(g.stats.count)+'건의 최고 보수는 '+money(g.stats.max)+'입니다. '+g.scope+' '+d.page+'페이지에서 순위를 확인하세요.':year+'년 '+intro;
 const crumbs=[['기업 검색','/'],['대한민국 연봉 랭킹','/ranking'],[year+'년','/ranking/year/'+year]];
 if(g)crumbs.push([g.title,pageUrl(d.base,d.page)]);
 const schema={'@context':'https://schema.org','@graph':[
  {'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:origin+path}))},
  {'@type':'ItemList',itemListElement:g?g.rows.map(r=>({'@type':'ListItem',position:r.rank,name:r.name+' · '+r.company+' · '+money(r.amount),url:r.source})):d.cards.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.title,url:origin+c.url}))}
 ]};
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${canonical}">
 ${g&&g.stats.count<3?'<meta name="robots" content="noindex,follow">':''}
 <meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canonical}">
 <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
 <link rel="stylesheet" href="/content.css"><link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/ranking.css"></head>
 <body>${siteHeader('ranking')}<main><nav class="trail">${crumbs.map(([name,path])=>link(path,name)).join(' / ')}</nav>
 <h1>${esc(heading)}</h1><p class="lead">${g?esc(g.scope):intro}</p>
 <nav class="pills" aria-label="사업연도">${d.years.map(y=>link(y.url,y.year+'년'+(y.complete?'':' · 수집 중'),y.year===year)).join('')}</nav>
 ${d.complete?'':'<p>해당 연도는 수집 중으로 집계가 달라질 수 있습니다.</p>'}
 ${!g?'<p class="note">카드에는 상위 3건을 표시합니다. 전체 순위는 공시 건수에 따라 최대 100건까지 제공합니다.</p>':''}
 ${g?detail(d):cards(d)}</main>
 <footer><h2>자료 출처와 집계 범위</h2><p>기준 사업연도 ${year}년 · 자료 업데이트 ${d.updated} · <a href="https://dart.fss.or.kr/">금융감독원 DART</a> · <a href="/methodology">정제 기준</a></p>
 <p>수집한 연간 사업보고서에서 개인별 보수 5억원 이상 상위 5인으로 공개된 실명 자료를 회사별로 집계합니다. 익명 공시와 금액 검토 대상은 제외하고 동일한 중복 건은 한 번만 셉니다. 같은 회사·연도에 접수번호가 다르거나 동명이인의 내역을 구분할 수 없는 경우에는 확인 전까지 제외합니다. 업종 순위는 해당 연도에 분류가 승인된 회사만 포함합니다. 원 단위로 순위를 정하고 만원 단위로 반올림해 표시합니다.</p>
 <p>${disclaimer}</p></footer></body></html>`;
}
module.exports={render,money};
