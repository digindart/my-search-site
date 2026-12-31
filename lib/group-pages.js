const {categories,layout,esc}=require('./pages');
const groups=categories.filter(c=>!['securities','insurance','banks'].includes(c.slug));
function groupCard(g,label='보수 정보 보기',{showDescription=true}={}){return `<a class="card" href="/groups/${g.slug}"><h2>${esc(g.title)}</h2>${showDescription?`<p>${esc(g.description)}</p>`:''}<span>${esc(label)} →</span></a>`;}
function groupIndex(counts=new Map()){
 const visible=groups.filter(g=>counts.get(g.slug)?.count>=15)
  .sort((a,b)=>counts.get(b.slug).count-counts.get(a.slug).count);
 const label=g=>{
  const item=counts.get(g.slug);
  return (item?.year ? `${item.year}년 ${item.count}건 · ` : '')+'보수 정보 보기';
 };
 return layout('기업그룹별 고액보수 정보','최신 사업연도 공시 보수가 15건 이상인 기업그룹을 공시 건수 순으로 살펴보세요.','/groups',`<p class="eyebrow">GROUPS / DISCLOSURE</p><h1>기업그룹별 고액보수 정보</h1><p class="lead directory-intro">그룹별 최신 사업연도에 공시 보수가 15건 이상인 기업그룹을 건수가 많은 순으로 표시합니다.</p><div class="cards">${visible.map(g=>groupCard(g,label(g),{showDescription:false})).join('')}</div><section><h2>조회 범위와 비교 기준</h2><p>각 페이지에 공개한 선정 회사 목록을 기준으로 집계합니다. 해당 연도의 공식 기업집단 전체 명단을 재현하거나 모든 계열사를 포함하는 것은 아닙니다. 이름이 비슷하다는 이유만으로 같은 그룹으로 묶지 않습니다.</p><p>현대그룹과 현대자동차그룹은 따로 제공합니다. 같은 사람이 여러 회사에서 받은 보수는 회사별 지급 내역으로 표시하며, 기본급·성과급·퇴직금 등이 포함된 공시 보수총액을 일반 직원 평균 연봉과 구분해야 합니다.</p><p><a href="/">기업 검색</a> · <a href="/industries">업권별 정보</a> · <a href="/methodology">자료 읽는 법</a></p></section>`);}
module.exports={groupCard,groups,groupIndex};
