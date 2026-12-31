'use strict';
const {esc:e}=require('./pages');
const {siteHeader}=require('./brand');
const {money}=require('./ranking-pages');
const {featured,directorySize}=require('./companies');
const origin='https://salaryinsight.co.kr';
const listURL=i=>i===1?'/companies':'/companies/page/'+i;
const link=(code,name)=>`<a href="/company/${code}">${e(name)}</a>`;
const shortcuts=()=>featured.map(([code,name])=>link(code,name)).join('');
const won=v=>money(Math.round(v));
const value=v=>`<strong title="${Math.round(v).toLocaleString('ko-KR')}원">${won(v)}</strong>`;
function layout({path,title,description,body,crumbs,index=true,items=[]}){
 const canonical=origin+path;
 const schema={'@context':'https://schema.org','@graph':[
  {'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,route],i)=>({'@type':'ListItem',position:i+1,name,item:origin+route}))},
  {'@type':'ItemList',itemListElement:items.map(({name,url},i)=>({'@type':'ListItem',position:i+1,name,url:origin+url}))}
 ]};
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>${e(title)} | Salary Insight</title><meta name="description" content="${e(description)}">
 <link rel="canonical" href="${canonical}">${index?'':'<meta name="robots" content="noindex,follow">'}
 <meta property="og:type" content="website"><meta property="og:site_name" content="Salary Insight">
 <meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${canonical}">
 <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>
 <link rel="stylesheet" href="/content.css"><link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/company.css"></head>
 <body>${siteHeader('search')}<main><nav class="crumb" aria-label="현재 위치">${crumbs.map(([text,url])=>`<a href="${url}">${e(text)}</a>`).join(' / ')}</nav>
 ${body}</main><footer><h2>자료를 읽기 전에</h2>
 <p>금융감독원 DART 연간 사업보고서의 개인별 보수 5억원 이상 상위 5인 자료 중 검증된 실명 공시를 집계합니다. 퇴직금과 일회성 상여 등이 포함될 수 있습니다. 전체 직원 평균연봉이나 신입 초봉과 다릅니다.</p>
 <p>DART 법인 고유번호와 사업연도로 구분하고 중복·익명·금액 검토 대상과 정정 여부가 불분명한 충돌 자료는 제외합니다. 공시 시점 이후 정정이 있을 수 있습니다. 금액은 원으로 계산하고 만원 단위로 반올림합니다.</p>
 <a href="/methodology">집계 기준</a> · <a href="https://dart.fss.or.kr/">DART 전자공시</a> · <a href="/ranking">대한민국 연봉 랭킹</a></footer></body></html>`;
}
const roots=[['기업 검색','/'],['기업별 연봉정보','/companies']];
function directory({list,pages},page){
 const slice=list.slice((page-1)*directorySize,page*directorySize);
 const path=listURL(page);
 return layout({path,title:'기업별 연봉정보 · 임직원 고액보수 공시 목록 '+page+'페이지',
 description:`${slice[0].name}부터 ${slice.at(-1).name}까지 ${slice.length}개사의 공시 보수 순위와 연도별 변화를 확인하세요.`,
 crumbs:page===1?roots:[...roots,[page+'페이지',path]],
 items:slice.map(f=>({name:f.name,url:'/company/'+f.code})),
 body:`<h1>기업별 연봉정보</h1><p>전체 ${list.length.toLocaleString('ko-KR')}개사 · 공시 회사명 순 · ${page} / ${pages}페이지</p>
 <form action="/" method="get"><input type="search" name="company" required maxlength="255" aria-label="회사명" placeholder="회사명으로 검색"><button>기업 검색</button></form>
 <div class="directory">${slice.map(f=>`<a href="/company/${f.code}"><b>${e(f.name)}</b><small>${f.years[0].year}년 · ${f.years[0].count}건 · DART ${f.code}</small></a>`).join('')}</div>
 <nav class="buttons" aria-label="목록 페이지">${Array.from({length:pages},(_,i)=>`<a href="${listURL(i+1)}"${page===i+1?' aria-current="page"':''}>${i+1}</a>`).join('')}</nav>`});
}
function yearPanel(y){
 const g=y.sector;
 const idx=g?g.peers.filter(f=>f.average>y.average).length+1:0;
 const note=g?`<p><a href="/insights/industry/${g.slug}/${y.year}">${e(g.name)} 업종</a>의 고액보수 공시 평균은 ${won(g.average)}입니다. ${e(y.name)}의 공시 평균은 업종 평균의 ${(100*y.average/g.average).toFixed(1)}%이며, 분석 대상 ${g.companies}개사 중 ${idx}위입니다.</p>`:'';
 return `<section id="year-${y.year}"><div class="line"><h2>${y.year}년 개인별 보수 순위</h2><a href="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${y.receipt}" rel="noopener noreferrer" target="_blank">DART 사업보고서 ↗</a></div>
 <p>${e(y.name)} · 공시 ${y.count}건${y.count<3?' · 표본이 적어 개별 보수에 따라 평균이 크게 달라질 수 있습니다.':''}${y.complete?'':' · 수집 중'}</p>
 <table><thead><tr>${['순위','이름','직위','보수총액','전년 대비 순위','관련 정보'].map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>
 ${y.people.map(r=>`<tr><td><b>${r.rank}위</b></td><td>${e(r.name)}</td><td>${e(r.position)}</td><td>${value(r.amount)}</td><td>${r.change===null?'–':r.change===0?'유지':(r.change>0?'▲ ':'▼ ')+Math.abs(r.change)+'위'}</td><td><a class="button" href="${e(r.news)}" target="_blank" rel="noopener noreferrer">더 알아보기</a></td></tr>`).join('')}</tbody></table>
 ${note}</section>`;
}
function render(f){
 const y=f.years[0],g=y.sector,old=f.years.find(v=>v.year===y.year-1);
 const path='/company/'+f.code;
 const description=`${y.year}년 ${f.name}의 고액보수 공시 ${y.count}건 중 최고액은 ${won(y.max)}, 중앙값은 ${won(y.median)}입니다. 개인별 순위와 사업보고서를 확인하세요.`;
 const peers=g?g.peers.filter(p=>p.code!==f.code).sort((a,b)=>Math.abs(a.average-y.average)-Math.abs(b.average-y.average)).slice(0,5):[];
 const ceiling=Math.max(...f.years.map(t=>t.max));
 const metrics=[['고액보수 공시',y.count+'건'],['최고 보수',won(y.max)],['공시 평균',won(y.average)],['중앙값',won(y.median)]];
 const trend=old?`전년 ${old.count}건의 평균 ${won(old.average)}과 비교하면 ${y.average===old.average?'같은 금액입니다.':Math.abs((y.average/old.average-1)*100).toFixed(1)+'% '+(y.average>old.average?'높습니다.':'낮습니다.')}`:'';
 const body=`<div class="meta">DART ${f.code}${f.stock?' · 종목코드 '+e(f.stock):''}${g?' · '+e(g.name):''}</div>
 <h1>${e(f.name)} 연봉정보 · 임직원 고액보수</h1>
 <div class="line"><p>${y.year}년 사업보고서 기준 · 자료 업데이트 ${y.updated}</p><nav class="buttons">${f.years.map(t=>`<a href="#year-${t.year}">${t.year}년 순위 ↓</a>`).join('')}</nav></div>
 <div class="metrics">${metrics.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</div>
 <p class="note">공시된 개인별 보수 기준입니다. 전 직원 평균연봉이나 초봉이 아닙니다.</p>
 <section class="review"><h2>${y.year}년 공시 요약</h2>
 <p>${e(f.name)}의 최고 보수는 ${won(y.max)}이며 10억원 이상 공시는 ${y.n10}건입니다. 공시 평균은 ${won(y.average)}입니다. ${trend}</p>
 ${old?'<small>사업연도별 공개 대상이 달라질 수 있어 개인별 연봉 인상률로 해석할 수 없습니다.</small>':''}</section>
 ${f.years.length>1?`<section><h2>연도별 고액보수 변화</h2>
 <div class="history">${[...f.years].reverse().map(t=>`<div class="period"><b>${t.year}년 · ${t.count}건</b>${[['평균',t.average],['중앙값',t.median],['최고',t.max]].map(([label,v])=>`<div class="bar"><span>${label}</span><i><em style="width:${100*v/ceiling}%"></em></i>${value(v)}</div>`).join('')}</div>`).join('')}</div></section>`:''}
 ${f.years.map(yearPanel).join('')}
 <p class="note">동액은 공동순위입니다. 전년 대비는 같은 법인의 동일 성명 공시를 기준으로 한 사내 순위 변화입니다. 동명이인은 구분하기 어려우며 비교 자료가 없으면 –로 표시합니다.</p>
 ${peers.length?`<section><h2>${e(g.name)} 업종에서 공시 평균이 가까운 기업</h2><nav class="buttons">${peers.map(p=>link(p.code,p.name)).join('')}</nav></section>`:''}
 <nav class="buttons"><a href="/companies">전체 기업 목록</a><a href="/?company=${encodeURIComponent(y.name)}&amp;match=exact">기존 기업 검색 결과</a><a href="/ranking/all/${y.year}">전체 고액보수 순위</a></nav>`;
 return layout({path,body,index:f.indexable,crumbs:[...roots,[f.name,path]],title:y.year+'년 '+f.name+' 연봉정보 및 임직원 고액보수 순위',description,
 items:f.years.map(t=>({name:t.year+'년 개인별 보수 순위',url:path+'#year-'+t.year}))});
}
module.exports={render,directory,listURL,shortcuts};
