import {readFile,writeFile,mkdir,readdir,unlink,rmdir,realpath} from 'node:fs/promises';
import path from 'node:path';
import {summaryPath,renderShareDialog,renderPortfolioSummary} from './portfolio-sharing.mjs';
import {newestFirst} from './chronology.mjs';
import {fileURLToPath} from 'node:url';

export const root=fileURLToPath(new URL('../',import.meta.url));
export const profile=JSON.parse(await readFile(path.join(root,'content/profile.json'),'utf8'));
export const work=JSON.parse(await readFile(path.join(root,'content/work.json'),'utf8'));
profile.projects=newestFirst(profile.projects);
profile.personalProjects=newestFirst(profile.personalProjects);
profile.career=newestFirst(profile.career);
work.entries=newestFirst(work.entries);
export const publishedProjects=newestFirst([...profile.projects,...profile.personalProjects]);
export const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escape;
const introductionHtml=profile.introduction.map(paragraph=>`<p>${e(paragraph)}</p>`).join('');
const origin='https://kimeunyeol.github.io';
const navItems=[['/','소개'],['/projects/','프로젝트'],['/experience/','경력']];
export async function save(relative,contents){
  const target=path.resolve(root,relative);
  if(!target.startsWith(root)||!/\.(html|xml|txt)$/.test(target))throw new Error('Invalid generated output path');
  await mkdir(path.dirname(target),{recursive:true});await writeFile(target,contents,'utf8');
}
export async function pruneGeneratedPages(directory,allowed){
  if(!['projects','work'].includes(directory))throw new Error('Unsupported generated directory');
  const base=path.join(root,directory);
  const entries=await readdir(base,{withFileTypes:true}).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
  for(const entry of entries){
    if(!entry.isDirectory()||allowed.has(entry.name))continue;
    const target=path.join(base,entry.name);
    if(await realpath(target)!==target)throw new Error('Unexpected generated directory location');
    await unlink(path.join(target,'index.html')).catch(error=>{if(error.code!=='ENOENT')throw error;});
    await rmdir(target).catch(error=>{if(error.code!=='ENOTEMPTY'&&error.code!=='ENOENT')throw error;});
  }
}
const plainText=html=>html.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
const tags=technologies=>`<ul class="tech-list">${technologies.map(t=>`<li>${e(t)}</li>`).join('')}</ul>`;
const kindLabel=p=>p.kind==='ongoing'?'사내 개발':p.kind==='personal'?'개인 제작':'업무 프로젝트';
const isHome=route=>route==='/'||route==='/about/';
function navLinks(route){
  return navItems.map(([href,label])=>{
    const active=route===href||(href==='/'&&isHome(route));
    const inSection=href==='/projects/'&&(route.startsWith(href)||route.startsWith('/work/'));
    const current=active?' aria-current="page"':inSection?' aria-current="location"':'';
    return `<a href="${href}"${current}>${label}</a>`;
  }).join('');
}
export function page(title,description,body,route='/',extra=''){
  const styles=['site','search'];
  if(isHome(route))styles.push('home');
  if(route==='/projects/')styles.push('explorer');
  const stylesheets=styles.map(name=>`<link rel="stylesheet" href="/assets/css/${name}.css?v=explorer-20261209b">`).join('');
  let heading=0;
  const outlined=body.replace(/^[ \t]+$/gm,'').replace(/<h2(?![^>]*\bid=)([^>]*)>/g,(all,attrs)=>`<h2${attrs} id="section-${++heading}">`);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(title)} | ${e(profile.name)}</title><meta name="description" content="${e(description)}"><meta name="theme-color" content="#ffffff"><link rel="canonical" href="${origin}${route}"><meta property="og:type" content="website"><meta property="og:title" content="${e(title)} | ${e(profile.name)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${origin}${route}"><meta property="og:image" content="${origin}/assets/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(profile.name)} · ${e(profile.role)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${origin}/assets/og-image.png"><link rel="icon" href="/assets/favicon.svg?v=data-20261112" type="image/svg+xml">${stylesheets}<script type="module" src="/assets/js/site.js?v=explorer-20261209b"></script>${extra}</head><body${route===summaryPath?' class="summary-page"':''}><a class="skip-link" href="#main">본문으로 건너뛰기</a><header class="site-header"><div class="header-inner"><a class="wordmark" href="/">김은열 <span>/ Portfolio</span></a><nav class="primary-nav" aria-label="주 메뉴">${navLinks(route)}</nav><button class="search-open js-only" type="button" aria-label="전체 검색 열기" aria-haspopup="dialog" aria-controls="search-dialog">검색</button></div></header><div class="site-layout">${outlined}</div><footer class="site-footer"><span>${e(profile.name)} · ${e(profile.role)}</span>${isHome(route)?'':`<a href="${summaryPath}" data-portfolio-share aria-haspopup="dialog" aria-controls="portfolio-share-dialog">포트폴리오 공유</a>`}</footer><dialog id="search-dialog" class="search-dialog" aria-labelledby="search-title"><div class="dialog-heading"><h2 id="search-title">전체 검색</h2><button type="button" data-close-dialog>닫기</button></div><label class="visually-hidden" for="search-input">프로젝트, 기술명 또는 업무 내용</label><input id="search-input" autofocus class="search-input" type="search" autocomplete="off" placeholder="프로젝트, 기술명 또는 업무 내용"><p class="search-status" role="status" aria-live="polite"></p><ul class="search-results"></ul></dialog>${isHome(route)?'':renderShareDialog(profile.name,origin)}</body></html>`;
}
function document(title,intro,content,extraClass=''){return `<main id="main" class="content-main ${extraClass}"><header class="page-heading"><h1>${e(title)}</h1>${intro?`<p class="lead">${e(intro)}</p>`:''}</header>${content}</main>`;}
function table(caption,headers,rows){return `<div class="table-wrap"><table class="content-table"><caption class="visually-hidden">${e(caption)}</caption><thead><tr>${headers.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,index)=>`<td data-label="${e(headers[index])}">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function projectStages(entries) {
  return `<ul class="project-stages">${entries.map(entry=>`
    <li><strong>${e(entry.name)}</strong><span class="cell-meta">${[entry.period,entry.employer,entry.client,entry.position].filter(Boolean).map(e).join(' · ')}</span>
      ${entry.outcome ? `<p>${e(entry.outcome)}</p>` : ''}</li>`).join('')}</ul>`;
}
function projectExplorer(){
  const rows=publishedProjects.map((p,index)=>{
    const entries=profile.career.filter(entry=>entry.project===p.slug);
    const single=entries.length===1 ? entries[0] : null;
    const field=single ? [single.employer,single.client,single.position,p.role] : [kindLabel(p),p.role];
    const outcome=single?.outcome || p.outcome || p.summary;
    return `<li data-project-row="${e(p.slug)}" data-kind="${p.kind==='personal'?'personal':'work'}"${index===0?' class="is-selected"':''}>
      <div class="project-row-heading"><a class="project-title-link" href="/projects/${e(p.slug)}/">${e(p.name)}</a><span class="project-row-period">${e(single?.period || p.period)}</span></div>
      <div class="project-row-body">
        <div class="project-row-text">
          ${single && single.name!==p.name ? `<p class="cell-meta">${e(single.name)}</p>` : ''}
          <p class="cell-meta">${[...new Set(field)].filter(Boolean).map(e).join(' · ')}</p>
          <p class="project-outcome">${e(outcome)}</p>
          ${entries.length>1 ? `<details class="project-stage-disclosure"><summary>단계별 참여 이력 ${entries.length}건</summary>${projectStages(entries)}</details>` : ''}
          ${p.technologies.length ? `<p class="cell-meta">${e(p.technologies.slice(0,3).join(' · '))}</p>` : ''}
        </div>
        <div class="project-row-actions"><button class="preview-trigger js-only" type="button" data-project-select="${e(p.slug)}" aria-controls="preview-${e(p.slug)}" aria-label="${e(p.name)} 요약 보기" aria-pressed="${index===0?'true':'false'}">요약 보기</button></div>
      </div>
    </li>`;
  }).join('');
  const previews=publishedProjects.map((p,index)=>{
    const items=[['담당 업무',p.contributions[0]],['구현·검토 내용',p.decisions[0]?.body],['진행 상태',p.scope]].filter(([,text])=>text);
    return `<section class="project-preview" id="preview-${e(p.slug)}" data-project-preview="${e(p.slug)}"${index?' hidden':''}>
      <header class="preview-heading"><div><p class="eyebrow">${kindLabel(p)}</p><h2 tabindex="-1">${e(p.name)}</h2></div>
        <a href="/projects/${e(p.slug)}/" class="detail-link">자세히 보기</a></header>
      <p class="preview-summary">${e(p.summary)}</p>
      ${items.length ? `<div class="preview-columns">${items.map(([title,text])=>`<div><h3>${title}</h3><p>${e(text)}</p></div>`).join('')}</div>` : ''}
    </section>`;
  }).join('');
  return `<section class="project-explorer" aria-label="프로젝트 목록">
    <div class="explorer-toolbar js-only">
      <div class="project-filters" role="group" aria-label="프로젝트 구분"><button type="button" data-project-filter="all" aria-pressed="true">전체</button><button type="button" data-project-filter="work" aria-pressed="false">업무</button><button type="button" data-project-filter="personal" aria-pressed="false">개인</button></div>
      <label class="project-search"><span class="visually-hidden">프로젝트 이름 또는 기술로 검색</span><input type="search" data-project-search placeholder="프로젝트 또는 기술 검색"></label>
    </div><ul class="explorer-project-list">${rows}</ul>
    <p data-project-empty class="empty-message" hidden>검색 결과가 없습니다. 다른 프로젝트명이나 기술명으로 검색해 주세요.</p>
    <p class="explorer-count js-only" data-project-count aria-live="polite">${publishedProjects.length}개 프로젝트</p>
    <div class="project-previews js-only">${previews}</div></section>`;
}
function projectsIndex(){return document('프로젝트','데이터 수집·처리와 AI 백엔드 개발, 개인 제작 프로젝트를 모았습니다.',`${projectExplorer()}<p><a class="detail-link" href="/work/">프로젝트별 업무 기록 보기 →</a></p>`,'explorer-page');}
const flows={production:[['명세','등록'],['실행','가상 데이터'],['품질 검사','실패·누락 확인'],['증거','이력 조회']],serving:[['원천 수집','SOAP'],['데이터 전달','Kafka'],['전처리·추론','모델별 컨테이너'],['결과·이력','Redis / S3']],lake:[['원천 수집','Airflow'],['원본 보관','S3 / CSV'],['정제·갱신','Glue / PySpark'],['조회·검증','Parquet / Athena']]};
flows.security=[['수집 원천','테이블 추가'],['수집 작업','DAG 갱신'],['분류 기준','대상별 카테고리'],['관리 업무','AI 에이전트']];
flows.simulation=[['입력 정리','실적 데이터·CBM'],['제약조건','용량·시간·거리'],['모델링','Python / OR-Tools'],['결과 비교','AS-IS / TO-BE']];
flows.environment=[['데이터 관리','삭제 로직 테스트'],['운영 작업','로그 정리 DAG'],['수집 점검','작업 상태 확인'],['테이블 생성','자동 생성 기능 개선']];
function projectFigure(p){
  if(p.kind==='personal')return table(`${p.name} 제작 내용`,['구분','제작 내용'],p.features.map(feature=>[e(feature.label),e(feature.body)]));
  if(p.visual==='migration')return `<figure><div class="migration-flow"><div><span>기존 환경</span><strong>Airflow → S3</strong><small>Public Cloud</small></div><div><span>검토한 환경</span><strong>Airflow → 공유 스토리지</strong><small>Private IDC</small></div></div><figcaption>적재 경로 비교</figcaption></figure>`;
  if(!p.visual)return '';
  return `<figure><ol class="flow">${flows[p.visual].map(([label,tech])=>`<li><strong>${e(label)}</strong><span>${e(tech)}</span></li>`).join('')}</ol><figcaption>${p.kind==='ongoing'?'로컬 MVP 구성':'업무 구성을 단순화한 도식'}</figcaption></figure>`;
}
function casePage(p,index){
  const related=work.entries.filter(w=>w.project===p.slug);
  const entries=profile.career.filter(entry=>entry.project===p.slug);
  const single=entries.length===1 ? entries[0] : null;
  const next=publishedProjects[(index+1)%publishedProjects.length];
  const metadata=[['기간',single?.period || p.period],['분야',single?.client || p.organization],['직급·역할',[...new Set([single?.position,p.role].filter(Boolean))].join(' · ')]];
  if(single?.employer)metadata.push(['소속',single.employer]);
  if(single && single.name!==p.name)metadata.push(['참여 프로젝트',single.name]);
  const outcome=single?.outcome || p.outcome;
  return document(p.name,p.summary,`
    <dl class="case-meta">${metadata.map(([title,text])=>`<div><dt>${title}</dt><dd>${e(text)}</dd></div>`).join('')}</dl>
    ${p.links.map(link=>`<a class="detail-link service-link" href="${e(link.url)}" target="_blank" rel="noopener noreferrer">${e(link.label)} ↗</a>`).join('')}
    ${p.leadership ? `<section><h2>프로젝트 리딩</h2><p>${e(p.leadership)}</p></section>` : ''}
    ${outcome && outcome!==p.summary ? `<section><h2>담당 업무와 결과</h2><p>${e(outcome)}</p></section>` : ''}
    ${entries.length>1 ? `<section><h2>단계별 참여 이력</h2>${projectStages(entries)}</section>` : ''}
    ${projectFigure(p)}
    ${p.context ? `<section><h2>프로젝트 소개</h2><p>${e(p.context)}</p></section>` : ''}
    ${p.contributions.length ? `<section><h2>맡은 일</h2><ul>${p.contributions.map(s=>`<li>${e(s)}</li>`).join('')}</ul></section>` : ''}
    ${p.decisions.length ? `<section><h2>구현·검토 내용</h2>${p.decisions.map(d=>`<div class="decision"><h3>${e(d.title)}</h3><p>${e(d.body)}</p></div>`).join('')}</section>` : ''}
    ${p.technologies.length ? `<section><h2>사용 기술</h2>${tags(p.technologies)}</section>` : ''}
    ${p.scope ? `<section class="scope-note"><h2>진행 상태</h2><p>${e(p.scope)}</p></section>` : ''}
    ${related.length ? `<section><h2>관련 업무 기록</h2><ul class="related-list">${related.map(w=>`<li><a href="/work/${e(w.slug)}/">${e(w.title)} ↗</a></li>`).join('')}</ul></section>` : ''}
    <nav class="page-pager" aria-label="다른 프로젝트"><a href="/projects/">프로젝트 목록</a><a href="/projects/${e(next.slug)}/">${e(next.name)} →</a></nav>`,'article-page');
}
function workIndex(){return document('업무 기록','최근 수행한 작업부터 정리했습니다.',`<div class="note-list">${work.entries.map(w=>`<article><a href="/work/${w.slug}/"><h2>${e(w.title)} <span aria-hidden="true">↗</span></h2><p>${e(w.summary)}</p><span>${e(w.period)} · ${e(work.categories.find(c=>c.id===w.category).name)}</span></a></article>`).join('')}</div>`);}
function workPage(w,index){const project=publishedProjects.find(p=>p.slug===w.project);const next=work.entries[(index+1)%work.entries.length];return document(w.title,w.summary,`<p class="note-meta">${e(w.period)} · ${project?`<a href="/projects/${project.slug}/">${e(project.name)}</a>`:e(w.projectName)}</p><section><h2>배경</h2><p>${e(w.context)}</p></section><section><h2>한 일</h2><ol>${w.actions.map(s=>`<li>${e(s)}</li>`).join('')}</ol></section><section><h2>결과</h2><ul>${w.results.map(s=>`<li>${e(s)}</li>`).join('')}</ul></section><section class="scope-note"><h2>한 줄 요약</h2><p>${e(w.takeaway)}</p></section><section><h2>사용 기술</h2>${tags(w.technologies)}</section><nav class="page-pager" aria-label="다른 업무 기록"><a href="/work/">업무 기록 목록</a><a href="/work/${next.slug}/">다음 기록 →</a></nav>`,'article-page');}
function personalProjectsSection(){return `<section><h2>개인 제작</h2>${profile.personalProjects.map(p=>`<article class="personal-project"><h3><a href="/projects/${p.slug}/">${e(p.name)} ↗</a></h3><p>${e(p.outcome)}</p><p class="small-note">${e(p.period)} · ${e(p.role)}</p></article>`).join('')}</section>`;}
function experience(){
  const companies=profile.employment.companies.map(company=>`<section class="company-entry"><h2>${e(company.name)}</h2><p class="company-period">${e(company.period)} · ${e(company.role)}</p><p>${e(company.summary)}</p></section>`).join('');
  return document('경력','',`${companies}<p><a class="detail-link" href="/projects/">프로젝트별 역할과 성과 보기 →</a></p>`,'article-page');
}
function workOutcomes(){
  const current = profile.projects.find(project => project.kind === 'ongoing');
  const linkedProjects = new Set();
  const renderCareer = entry => {
    const project = profile.projects.find(project => project.slug === entry.project);
    const firstLink = project && !linkedProjects.has(project.slug);
    if (project) linkedProjects.add(project.slug);
    const title = firstLink
      ? `<a href="/projects/${e(project.slug)}/">${e(entry.name)}</a>`
      : e(entry.name);
    return `<li><div><h3>${title}</h3><p class="home-period">${e(entry.period)}</p></div><p>${e(entry.outcome ?? project?.outcome ?? project?.summary ?? '')}</p></li>`;
  };
  const recent = profile.career.slice(0, 3).map(renderCareer).join('');
  const earlier = profile.career.slice(3).map(renderCareer).join('');
  return `<section class="home-outcomes">
    <h2>업무별 성과</h2>
    <ul class="home-case-list">${recent}</ul>
    ${earlier ? `<details class="home-history"><summary>이전 프로젝트 ${profile.career.length - 3}건</summary><ul class="home-case-list">${earlier}</ul></details>` : ''}
  </section>
  <section class="home-current">
    <h2>현재 진행 중인 작업</h2>
    <h3><a href="/projects/${e(current.slug)}/">${e(current.name)}</a></h3>
    <p>${e(current.outcome)}</p>
  </section>`;
}

function about(){
  const [lead, ...background] = profile.introduction;
  const skills = [
    ['데이터 처리', 'Airflow · NiFi · Hive · S3 · Glue · PySpark · Parquet · Athena'],
    ['AI 운영 백엔드', 'Python · Docker · Kafka · Redis · SOAP 연계'],
    ['플랫폼 개발', 'FastAPI · Pydantic · SQLite'],
    ['운송 시뮬레이션', 'Python · OR-Tools · 실적 데이터 정제 · 결과 비교'],
    ['개발환경·운영 지원', 'Airflow · Docker · PostgreSQL · GitLab CI/CD · Runner']
  ];
  return document(profile.name, profile.role, `
    <div class="about-intro">
      <p>${e(lead)}</p>
      ${background.length ? `<details><summary>일하는 방식과 관심 분야</summary>${background.map(text => `<p>${e(text)}</p>`).join('')}</details>` : ''}
    </div>
    ${workOutcomes()}
    <section><h2>주로 다룬 기술</h2><dl class="home-skills">${skills.map(([area, stack]) => `<div><dt>${e(area)}</dt><dd>${e(stack)}</dd></div>`).join('')}</dl></section>
    ${personalProjectsSection()}
    <section><h2>전공·자격</h2><p>${e(profile.education)} · ${profile.certificates.map(e).join(' · ')}</p></section>`, 'article-page home-page');
}
function resume(){
  const recentEntries=profile.career.filter(row=>row.basis==='company-confirmed').slice(0,3);
  const recent=recentEntries.map(row=>{
    const project=profile.projects.find(p=>p.slug===row.project);
    return `<article><h3>${e(project.name)}</h3><p class="resume-meta">${e(row.period)} · ${e(project.role)}</p><p>${e(project.summary)}</p></article>`;
  }).join('');
  const otherLeads=profile.projects.filter(p=>p.leadership&&!recentEntries.some(row=>row.project===p.slug));
  const current=profile.projects.find(p=>p.kind==='ongoing');
  return document(profile.name,profile.role,`
    <section><h2>경력 요약</h2>${profile.employment.companies.map(company=>`<p><strong>${e(company.name)}</strong> · ${e(company.period)} · ${e(company.role)}<br>${e(company.summary)}</p>`).join('')}</section>
    <section><h2>최근 기업확인 프로젝트</h2>${recent}</section>
    <section><h2>프로젝트 리딩 경험</h2>${otherLeads.map(p=>`<p><strong>${e(p.name)}</strong> · ${e(p.role)}<br>${e(p.summary)}</p>`).join('')}</section>
    <section><h2>현재 개발 중인 플랫폼</h2><p><strong>${e(current.name)}</strong> · ${e(current.scope)}</p></section>
    <section><h2>주요 기술</h2><p>Python · Airflow · NiFi · PySpark · Kafka · FastAPI · Docker · OR-Tools</p></section>
    <section><h2>학력·자격</h2><p>${[profile.education,...profile.certificates].map(e).join(' · ')}</p></section>`,'resume-page');
}
export async function build(){
  await pruneGeneratedPages('projects',new Set(publishedProjects.map(p=>p.slug)));await pruneGeneratedPages('work',new Set(work.entries.map(w=>w.slug)));
  const pages=[[summaryPath,'포트폴리오','데이터·AI 개발 경험과 참여 프로젝트를 한 페이지로 정리했습니다.',renderPortfolioSummary(profile)],['/','소개',profile.description,about()],['/projects/','프로젝트','데이터·AI 프로젝트와 개인 제작 프로젝트.',projectsIndex()],['/about/','소개',profile.description,about()],['/experience/','경력','데이터 파이프라인과 AI 백엔드 개발 경력.',experience()],['/work/','업무 기록','프로젝트에서 했던 작업과 운영 문제를 정리했습니다.',workIndex()],['/resume.html','이력서',profile.description,resume()]];
  for(const [route,title,description,body]of pages)await save(route.endsWith('/')?route.slice(1)+'index.html':route.slice(1),page(title,description,body,route));
  await Promise.all(publishedProjects.map((p,i)=>save(`projects/${p.slug}/index.html`,page(p.name,p.summary,casePage(p,i),`/projects/${p.slug}/`))));
  await Promise.all(work.entries.map((w,i)=>save(`work/${w.slug}/index.html`,page(w.title,w.summary,workPage(w,i),`/work/${w.slug}/`))));
  await save('404.html',page('페이지를 찾을 수 없습니다','주소를 확인하거나 프로젝트 목록을 살펴보세요.',document('페이지를 찾을 수 없습니다','주소를 확인하거나 프로젝트 목록을 살펴보세요.','<p><a href="/projects/">프로젝트 목록으로 이동 →</a></p>'),'/404.html','<meta name="robots" content="noindex">'));
  const routes=[...pages.map(p=>p[0]),...publishedProjects.map(p=>`/projects/${p.slug}/`),...work.entries.map(w=>`/work/${w.slug}/`)];
  await save('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(r=>`<url><loc>${origin}${r}</loc></url>`).join('')}</urlset>`);
  await save('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  await writeFile(path.join(root,'.nojekyll'),'');
  const searchDocuments=[...pages.map(([url,title,summary,body])=>({url,title,summary,text:plainText(body)})),...publishedProjects.map(p=>({url:`/projects/${p.slug}/`,title:p.name,summary:p.summary,text:[p.context,p.role,p.leadership,...p.technologies,...p.contributions,...profile.career.filter(c=>c.project===p.slug).map(c=>[c.name,c.period,c.employer,c.client,c.position,c.outcome??p.outcome??p.summary].join(' '))].join(' ')})),...work.entries.map(w=>({url:`/work/${w.slug}/`,title:w.title,summary:w.summary,text:[w.context,...w.actions,...w.results,w.takeaway,...w.technologies].join(' ')}))];
  await writeFile(path.join(root,'assets/js/search-data.js'),`// Generated by scripts/build.mjs.\nexport const documents = ${JSON.stringify(searchDocuments,null,2)};\n`);
  console.log(`Built ${publishedProjects.length} projects, ${work.entries.length} work records and ${profile.career.length} career entries.`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await build();
