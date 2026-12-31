'use strict';
const {siteHeader}=require('./brand');
const {esc:e}=require('./pages');
const {minimum,trends}=require('./insights');
const root='/insights/industry',origin='https://salaryinsight.co.kr';
const columns=[['rank','순위'],['name','업종명'],['companies','기업 수'],['count','공시 건수'],['average','평균 보수'],['median','중앙값'],['max','최고 보수'],['total','보수 합계'],['n10','10억 이상'],['n20','20억 이상'],['change','전년 대비 평균 증감률']];
const metrics={average:'평균 보수',median:'중앙값',max:'최고 보수',count:'공시 건수',n10:'10억원 이상 건수'};
const limits={n10:'10억원',n20:'20억원',n50:'50억원',n100:'100억원'};
const labels=['5억 미만','5억~10억 미만','10억~20억 미만','20억~50억 미만','50억~100억 미만','100억 이상'];
const n=v=>v.toLocaleString('ko-KR'),pct=v=>v==null?'–':v.toFixed(1)+'%',delta=v=>(v>0?'+':'')+pct(v);
const money=v=>(v<0?'−':'')+(Math.abs(v)/1e8).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})+'억';
const safeJSON=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const url=(y,g)=>root+'/'+(g?g.slug+'/':'')+y.year;
const warning=g=>g.small?'<small class="warn">표본 수 부족</small>':'';
const anchor=(y,g)=>`<a href="${url(y,g)}">${e(g.name)}</a>${warning(g)}`;
const select=(options,id)=>`<div class="switch" id="${id}">${Object.entries(options).map(([key,text],i)=>`<button data-key="${key}" aria-pressed="${i===0}">${text}</button>`).join('')}</div>`;
const table=(headers,rows,id='')=>`<div class="scroll" tabindex="0"><table id="${id}"><thead><tr>${headers.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const tr=values=>'<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
function tiles(y,g){
 const s=g||y.summary;
 const values=[['분석 대상 기업',n(s.companies)+'개사'],['고액보수 공시',n(s.count)+'건'],['평균 보수총액',money(s.average)],['보수 중앙값',money(s.median)],
 ...(g?[['최고 보수',money(s.max)],['10억원 이상 비중',pct(100*s.n10/s.count)],['전체 업종 평균 대비',pct(100*s.average/y.summary.average)],['상위 10% 기준',money(s.p90)]]:
 [['10억원 이상 공시',n(s.n10)+'건'],['평균 보수 1위',e(y.groups.find(a=>!a.small)?.name||'–')]])];
 return `<div class="tiles ${g?'four':''}">${values.map(([key,value])=>`<div>${key}<strong>${value}</strong></div>`).join('')}</div>`;
}
function bars(y,counts=false){
 const id=counts?'threshold':'compare';
 const keys=counts?limits:Object.fromEntries(Object.entries(metrics).slice(0,3));
 const field=Object.keys(keys)[0],rows=[...y.groups].sort((a,b)=>b[field]-a[field]);
 const max=rows[0][field];
 const row=(g,i)=>`<div class="measure" data-values='${JSON.stringify(Object.fromEntries(Object.keys(keys).map(k=>[k,g[k]])))}' data-count="${g.count}">
 <b>${i+1}</b><div>${anchor(y,g)}<small>공시 ${n(g.count)}건</small></div>
 <span class="rail"><i style="width:${max?100*g[field]/max:0}%"></i></span>
 <strong>${counts?g.n10+'건 · '+pct(100*g.n10/g.count):money(g.average)}</strong></div>`;
 const small=rows.filter(g=>g.small);
 return `<section><h2>${counts?'고액보수 공시 건수 순위':'업종별 보수 비교'}</h2>
 ${select(keys,id)}<div class="box" id="${id}-bars"><div class="series">${rows.filter(g=>!g.small).map(row).join('')}</div>
 ${small.length?'<h3>표본 수 부족</h3><div class="series">'+small.map(row).join('')+'</div>':''}</div></section>`;
}
function grid(y){
 return `<section><div class="heading"><h2>업종별 종합 통계</h2><a class="download" href="/api${root}/export.csv?year=${y.year}">CSV 다운로드 ↓</a></div>
 <p>순위는 평균 보수 기준입니다. 열 제목을 누르면 정렬됩니다. 금액 단위는 억원입니다.</p>
 ${table(columns.map(([key,h])=>`<button data-sort="${key}">${h} ↕</button>`),y.groups.map((g,i)=>'<tr>'+columns.map(([k])=>{
 const v=k==='rank'?i+1:g[k];
 return `<td data-value="${e(v??'')}">${k==='name'?anchor(y,g):k==='change'?delta(v):['average','max','median','total'].includes(k)?money(v):n(v)}</td>`;
 }).join('')+'</tr>'),'stats')}</section>`;
}
function stack(g){
 return `<span class="stack">${g.bins.map((v,i)=>`<span class="c${i}" style="width:${100*v/g.count}%" title="${labels[i]} · ${v}건 · ${pct(100*v/g.count)}">${v/g.count>=.17?pct(100*v/g.count):''}</span>`).join('')}</span>`;
}
function distribution(rows,detailGroup){
 if(detailGroup){
  const g=detailGroup;
  return `<section class="single-distribution"><h2>보수 구간별 분포</h2>
  <div class="box"><p>${e(g.name)} · 공시 ${n(g.count)}건</p>
  <dl>${labels.map((label,i)=>`<div><dt><i class="c${i}"></i>${label}</dt><dd>${n(g.bins[i])}건 · ${pct(100*g.bins[i]/g.count)}</dd></div>`).join('')}</dl>
  ${stack(g)}</div></section>`;
 }
 return `<section><h2>보수 구간별 분포</h2><p>각 업종의 전체 유효 공시를 100%로 봅니다. 색 구간에 마우스를 올리거나 막대를 누르면 건수와 비중을 볼 수 있습니다.</p>
 <div class="box"><div class="legend">${labels.map((text,i)=>`<span><i class="c${i}"></i>${text}</span>`).join('')}</div>
 ${rows.map(g=>`<details ${rows.length===1?'open':''}><summary><b>${e(g.name)} · ${g.count}건</b>
 ${stack(g)}</summary>
 <div class="breakdown">${g.bins.map((v,i)=>`<span><i class="c${i}"></i>${labels[i]} <b>${v}건 · ${pct(100*v/g.count)}</b></span>`).join('')}</div></details>`).join('')}</div></section>`;
}
function concentration(y,rows){
 return `<section><h2>상위 10% 진입 기준과 보수 집중도</h2>
 <p>공시 보수의 90번째 백분위수(P90)입니다. P90과 상위 10%의 보수 합계는 계산 방식이 다릅니다.</p>
 ${table(['업종','공시 건수','상위 10% 기준','상위 건수','상위 합계','전체 합계 대비','평균 − 중앙값','평균 / 중앙값'],
 [...rows].sort((a,b)=>b.p90-a.p90).map(g=>tr([anchor(y,g),g.count,'<b>'+money(g.p90)+'</b>',g.topCount,money(g.topSum),pct(g.share),money(g.gap),g.ratio.toFixed(2)+'배'])))}</section>`;
}
function history(list,y,g){
 const years=trends(list);
 const choices=g?[g]:y.groups;
 const series=choices.map(c=>({slug:c.slug,name:c.name,points:years.map(t=>{
  const r=t.groups.find(a=>a.slug===c.slug);
  return r?{year:t.year,companies:r.companies,...Object.fromEntries(Object.keys(metrics).map(k=>[k,r[k]]))}:{year:t.year};
 })}));
 const growth=choices.filter(c=>c.change!=null).sort((a,b)=>b.change-a.change);
 return `<section><h2>연도별 보수 변화</h2><p>최근 검증된 사업연도 중 최대 5개를 비교합니다. 막대 옆에는 기업 수와 공시 건수를 함께 표시합니다.</p>
 ${select(metrics,'trends')}<div class="box">
 ${g?'':`<details><summary>비교 업종 선택 · 기본값은 평균 상위 5개</summary><div class="checks">${choices.map((c,i)=>`<label><input type="checkbox" value="${c.slug}" ${i<5?'checked':''}>${e(c.name)}</label>`).join('')}</div></details>`}
 <div id="trend-plot"></div>
 <script type="application/json" id="trend-data">${safeJSON(series)}</script>
 <details ${g?'open':''}><summary>연도별 통계표</summary>${table(['업종','연도','기업 수','공시 건수','평균','중앙값','최고','10억원 이상'],series.flatMap(c=>c.points.map(r=>tr([e(c.name),r.year,...(r.count?[r.companies,r.count,money(r.average),money(r.median),money(r.max),r.n10]:Array(6).fill('–'))]))))}</details></div>
 ${growth.length?`<h3>${y.year}년 전년 대비 평균 보수 증감률${g?'':' 순위'}</h3>
 ${table(['업종','공시 건수','평균 증감률','양년 공통 기업 수','공통 기업 평균 증감률'],growth.map(c=>tr([anchor(y,c),c.count,delta(c.change),c.commonCount,delta(c.commonChange)])))}`:'<p>직전 연도 비교 자료가 없습니다.</p>'}</section>`;
}
function commentary(y,g,list){
 const leaders=y.groups.filter(c=>!c.small).slice(0,3),s=g||leaders[0];
 if(!s)return '';
 const old=list.find(a=>a.year===y.year-1)?.groups.find(c=>c.slug===s.slug);
 const byMedian=y.groups.filter(c=>!c.small).sort((a,b)=>b.median-a.median);
 const medianLeader=byMedian[0];
 return `<section class="analysis"><h2>${y.year}년 ${g?e(g.name):'업종별'} 분석</h2>
 ${g?`<p>${e(g.description)} 공시 ${n(g.count)}건 중 ${g.n20}건(${pct(100*g.n20/g.count)})이 20억원 이상입니다.</p>`:`<p>평균 보수가 높은 업종은 ${leaders.map(t=>e(t.name)+' '+money(t.average)).join(', ')} 순입니다. 중앙값은 ${e(medianLeader.name)} 업종이 ${money(medianLeader.median)}으로 가장 높았습니다.</p>`}
 <p>${e(s.name)} 업종의 평균은 ${money(s.average)}, 중앙값은 ${money(s.median)}입니다. 두 값의 차이는 ${money(Math.abs(s.gap))}입니다. 상위 ${s.topCount}건이 이 업종 공시 보수 합계의 ${pct(s.share)}를 차지합니다.</p>
 ${old?`<p>전년도 평균은 ${money(old.average)}입니다. ${y.year}년 증감률은 ${delta(s.change)}입니다. 분석 기업 수는 ${y.year-1}년 ${old.companies}개사, ${y.year}년 ${s.companies}개사입니다.</p>`:''}</section>`;
}
function detail(y,g){
 return `<section><h2>기업별 평균 보수 순위</h2><p>개인별 고액보수 공시의 평균입니다. 공시 1~2건인 기업은 소수의 공시가 평균을 결정합니다.</p>
 ${table(['순위','회사명','공시 건수','평균 보수','중앙값','최고 보수'],g.firms.map((f,i)=>tr([i+1,`<a href="/?company=${encodeURIComponent(f.name)}&amp;match=exact&amp;year=${y.year}">${e(f.name)}</a>`,f.count+(f.count<3?' · 소표본':''),money(f.average),money(f.median),money(f.max)])))}</section>`;
}
function individuals(y,g){
 return `<section><h2>개인별 고액보수 TOP 100</h2><p>공시 ${g.count}건 중 상위 ${g.top.length}건 · 동일 금액은 공동순위입니다.</p>
 ${table(['순위','이름','회사명','직위','보수총액','관련 정보'],g.top.map(r=>tr([r.rank,e(r.name),e(r.company),e(r.position),'<strong>'+money(Number(r.amount))+'</strong>',`<a class="button" target="_blank" rel="noopener noreferrer" href="${e(r.news)}">더 알아보기</a>`])),'people')}</section>`;
}
function notes(y,g){
 const a=y.audit,s=g||y.summary;
 return `<footer><h2>자료 출처와 집계 기준</h2>
 <p>${y.year}년 사업보고서 · ${s.companies}개사 · 유효 공시 ${n(s.count)}건 · 자료 업데이트 ${y.updated||'확인 중'} · <a href="https://dart.fss.or.kr/">금융감독원 DART</a></p>
 <p>본 자료는 금융감독원 전자공시시스템(DART)에 공개된 사업보고서 등 공식 공시자료 중 Salary Insight가 수집한 고액보수 자료를 기반으로 작성되었습니다.</p>
 <p>본 페이지에서 제공하는 평균 보수총액 및 보수 분포는 공시된 고액보수 대상의 통계이며 해당 기업 또는 업종 전체 직원의 평균연봉이나 소득분포를 의미하지 않습니다.</p>
 <p>공시상 보수총액에는 급여, 상여금, 퇴직금 및 기타 보수가 포함될 수 있습니다. 연도별 수집 범위 및 공시 대상의 차이에 따라 통계 결과가 달라질 수 있습니다.</p>
 <p>사업보고서 개인별 보수 5억원 이상 상위 5인 자료에서 DART 법인 고유번호로 해당 연도의 승인된 주 업종을 연결했습니다. 은행·금융지주 및 게임·콘텐츠 등 기존 업권 기준으로 은행·게임 단독 랭킹과 범위가 다릅니다.</p>
 <p>해당 연도 전체 ${n(a.source)}건 중 익명·이름 누락 ${a.masked}건, 금액·단위·식별정보 검토 ${a.invalid}건, 동일 중복 ${a.duplicate}건, 동일 법인·성명에서 금액 또는 직위가 다른 공시 ${a.conflict}건, 복수 접수번호 ${a.filing}건, 미분류 ${y.unknown.length}개사 ${a.unclassified}건을 제외했습니다. 보유한 접수번호만으로 모든 사후 정정을 확인할 수 없습니다.</p>
 <p>평균은 공시 금액 합계를 건수로 나눈 값이며 합계는 기업 전체 인건비가 아닙니다. 중앙값은 정렬 후 가운데 금액이며 짝수일 때는 가운데 두 값의 평균입니다. 원 단위로 계산한 뒤 화면에서 억원 단위로 반올림합니다. 전년 대비 평균 증감률은 개인의 연봉 상승률이 아닙니다. 공통 기업은 양쪽 연도에 같은 업종으로 포함된 법인에 한정합니다.</p>
 <p>P90은 오름차순으로 정렬한 공시의 첫 위치를 0으로 두고 (건수 − 1) × 0.9 위치에서 선형보간합니다. 집중도는 공시 건수의 10%를 올림한 만큼만 포함하며 경계의 동액도 정해진 건수만 셉니다. ${minimum}건 미만 업종은 표본이 작아 변동이 클 수 있습니다. 전체 근로자의 상위 10%나 임금 격차를 의미하지 않습니다.</p>
 <a href="/methodology">자료 정제 기준</a> · <a href="/">기업 검색</a> · <a href="/ranking/year/${y.year}">연봉 랭킹</a></footer>`;
}
function render(list,y,g){
 const canonical=origin+url(y,g),s=g||y.summary;
 const title=y.year+'년 '+(g?g.name+' 고액보수 평균 및 연봉 순위':'업종별 고액보수 평균 순위')+' | Salary Insight';
 const desc=`${y.year}년 ${g?g.name:'주요 업종'} ${s.companies}개사 공시 ${n(s.count)}건의 평균은 ${money(s.average)}입니다. 중앙값과 상위 10% 기준, 연도별 변화를 비교하세요.`;
 const crumbs=[['기업 검색','/'],['업종별 인사이트',url(y)],...(g?[[g.name,url(y,g)]]:[])];
 const schema={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:origin+path}))};
 const rows=g?[g]:y.groups;
 const industryLinks=`<section><h2>업종별 상세 인사이트</h2><nav class="links">${y.groups.map(c=>anchor(y,c)).join('')}</nav></section>`;
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${e(title)}</title><meta name="description" content="${e(desc)}"><link rel="canonical" href="${canonical}">
 ${s.small?'<meta name="robots" content="noindex,follow">':''}<meta property="og:type" content="website"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:url" content="${canonical}">
 <script type="application/ld+json">${safeJSON(schema)}</script>
 <link rel="stylesheet" href="/content.css"><link rel="stylesheet" href="/brand.css"><link rel="stylesheet" href="/insights.css"><script defer src="/insights.js"></script></head>
 <body>${siteHeader('insights')}<main>
 <div class="intro"><div><div class="kicker">INDUSTRY COMPENSATION INSIGHT</div>
 <h1>${g?y.year+'년 '+e(g.name)+' 고액보수 인사이트':'업종별 고액보수 인사이트'}</h1>
 <p>${g?`<a href="${url(y)}">← 전체 업종 비교</a>`:'금융감독원 전자공시 자료를 기반으로 국내 주요 산업의 고액보수 수준과 보상 구조를 비교합니다.'}</p></div>
 <nav class="years" aria-label="사업연도">${list.filter(t=>!g||t.groups.some(c=>c.slug===g.slug)).map(t=>`<a href="${url(t,g)}" ${t===y?'aria-current="page"':''}>${t.year}년${t.complete?'':' 수집 중'}</a>`).join('')}</nav></div>
 ${y.complete?'':'<p>자료 수집 중으로 통계가 달라질 수 있습니다.</p>'}${warning(s)}
 ${tiles(y,g)}<p class="scope">공시된 고액보수 기준 · 전체 직원의 평균연봉이 아닙니다.${g?'':' 미분류 '+y.unknown.length+'개사는 제외했습니다.'}</p>
 ${g?detail(y,g):industryLinks+bars(y)+grid(y)}${distribution(rows,g)}${g?'':bars(y,true)}${concentration(y,rows)}${history(list,y,g)}
 ${commentary(y,g,list)}${g?individuals(y,g):''}
 </main>${notes(y,g)}</body></html>`;
}
module.exports={render,columns};
