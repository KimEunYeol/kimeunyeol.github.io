import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat,readdir,mkdir,writeFile,unlink,rmdir} from 'node:fs/promises';
import path from 'node:path';
import {root,profile,publishedProjects,work,escape,pruneGeneratedPages} from '../scripts/build.mjs';
import {documents as searchDocuments} from '../assets/js/search-data.js';
import {newestFirst} from '../scripts/chronology.mjs';

const activeRoutes=['/portfolio/','/','/resume.html','/about/','/experience/','/projects/','/work/',...publishedProjects.map(p=>`/projects/${p.slug}/`),...work.entries.map(w=>`/work/${w.slug}/`)];
const routes=[...activeRoutes,'/404.html'];
const target=route=>path.join(root,route.endsWith('/')?route+'index.html':route);
const documents=new Map(await Promise.all(routes.map(async route=>[route,await readFile(target(route),'utf8')])));
const privateLinks=/(?:mailto:|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|https?:\/\/(?:www\.)?(?:github\.com|instagram\.com|facebook\.com|linkedin\.com)\/|notion\.(?:com|so)|[A-Z]:\\)/i;
const approvedCodeLinks=[/https:\/\/github\.com\/KimEunYeol\/gain/];
const publicText=value=>approvedCodeLinks.reduce((text,pattern)=>text.replace(pattern,''),value);

test('public pages and internal anchors resolve without duplicate IDs',async()=>{
  for(const [route,html]of documents){
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size,route);
    for(const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)){
      const href=match[1];
      if(/^https?:/.test(href))continue;
      const url=new URL(href,'https://portfolio.example'+route);
      const destination=target(decodeURIComponent(url.pathname));
      assert.ok((await stat(destination)).isFile(),`${route}: missing destination`);
      if(url.hash&&path.extname(destination)==='.html')assert.ok((await readFile(destination,'utf8')).includes(`id="${decodeURIComponent(url.hash.slice(1))}"`),`${route}: missing anchor`);
    }
    assert.match(html,/<html lang="ko">/);
    assert.equal([...html.matchAll(/<h1(?:\s|>)/g)].length,1,route);
    assert.match(html,/<meta name="description" content="[^"]+">/);
    assert.equal(privateLinks.test(publicText(html)),false,`${route}: private contact or source link`);
  }
});

test('public profile contains professional fields and only the approved personal projects',()=>{
  assert.deepEqual(Object.keys(profile).sort(),['name','role','description','introduction','employment','projects','personalProjects','career','education','certificates'].sort());
  assert.ok(profile.projects.every(p=>['work','ongoing'].includes(p.kind)&&p.links.length===0));
  assert.deepEqual(profile.personalProjects.map(p=>({slug:p.slug,name:p.name})),[
    {slug:'music-club',name:'음악동아리'},
    {slug:'reptilelink',name:'랩타일링크'}
  ]);
  const personal=profile.personalProjects[0];
  assert.equal(personal.name,'음악동아리');
  assert.equal(personal.slug,'music-club');
  assert.equal(personal.kind,'personal');
  assert.deepEqual(personal.links,[
    {label:'서비스 보기',url:'https://gain-music-club.vercel.app'},
    {label:'코드 보기',url:'https://github.com/KimEunYeol/gain'}
  ]);
  assert.equal('visual' in personal,false);
  const reptile=profile.personalProjects.find(p=>p.slug==='reptilelink');
  assert.equal(reptile.kind,'personal');
  assert.deepEqual(reptile.links,[{label:'서비스 보기',url:'https://reptilelink.netlify.app/'}]);
  assert.equal(profile.education,'국립금오공과대학교 컴퓨터공학 학사');
  assert.ok(profile.certificates.every(c=>!/[0-9]/.test(c)));
  assert.equal(privateLinks.test(publicText(JSON.stringify({profile,work}))),false);
});

test('personal project pages use their own content across the site',()=>{
  const reptile=documents.get('/projects/reptilelink/');
  assert.match(reptile,/랩타일링크 제작 내용/);
  assert.doesNotMatch(reptile,/caption[^>]*>음악동아리 제작 내용/);
  for(const route of ['/','/projects/','/about/']){
    assert.match(documents.get(route),/href="\/projects\/reptilelink\/"/);
  }
  assert.match(reptile,/href="https:\/\/reptilelink\.netlify\.app\/"/);
  const music=documents.get('/projects/music-club/');
  assert.match(music,/href="https:\/\/gain-music-club\.vercel\.app"/);
  assert.match(music,/href="https:\/\/github\.com\/KimEunYeol\/gain"/);
  assert.match(music,/서비스 보기/);
  assert.match(music,/코드 보기/);
});

test('search and sitemap include only active public documents',async()=>{
  const urls=searchDocuments.map(d=>d.url);
  assert.equal(urls.length,new Set(urls).size);
  assert.deepEqual([...urls].sort(),[...activeRoutes].sort());
  for(const entry of searchDocuments){
    assert.ok((await stat(target(entry.url))).isFile());
    assert.ok(entry.title.trim()&&entry.summary.trim());
    assert.equal(privateLinks.test(publicText(JSON.stringify(entry))),false);
  }
  const sitemap=await readFile(path.join(root,'sitemap.xml'),'utf8');
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname).sort(),[...activeRoutes].sort());
});

test('retired source and identifying image directories are not published',async()=>{
  for(const relative of ['_config.yml','about.md','releases.md','_posts','_includes','_layouts','resources','assets/projects','.hallmark','blog/index.html','contact/index.html','releases/index.html','2016/06/08/example-content/index.html','2019/03/26/cleancode-content-1/index.html','2019/03/28/cleancode-content-2/index.html','2019/11/16/2019-03-26-MS-AI-machine-learning/index.html','feed.xml']){
    await assert.rejects(stat(path.join(root,relative)),{code:'ENOENT'});
  }
  for(const directory of ['projects','work']){
    const expected=(directory==='projects'?publishedProjects:work.entries).map(x=>x.slug).sort();
    const actual=(await readdir(path.join(root,directory),{withFileTypes:true})).filter(e=>e.isDirectory()).map(e=>e.name).sort();
    assert.deepEqual(actual,expected);
  }
});

test('a removed record cannot leave its generated index published',async()=>{
  const fixture=path.join(root,'projects','retired-record-test');
  await mkdir(fixture,{recursive:true});
  await writeFile(path.join(fixture,'index.html'),'<p>Retired record</p>');
  await writeFile(path.join(fixture,'keep.txt'),'unowned file');
  try{
    await pruneGeneratedPages('projects',new Set(publishedProjects.map(p=>p.slug)));
    await assert.rejects(stat(path.join(fixture,'index.html')),{code:'ENOENT'});
    assert.equal(await readFile(path.join(fixture,'keep.txt'),'utf8'),'unowned file');
  }finally{
    await unlink(path.join(fixture,'index.html')).catch(()=>{});
    await unlink(path.join(fixture,'keep.txt')).catch(()=>{});
    await rmdir(fixture);
  }
});

test('source relationships and HTML escaping remain valid',()=>{
  for(const entry of work.entries){
    assert.ok(work.categories.some(c=>c.id===entry.category));
    if(entry.project)assert.ok(profile.projects.some(p=>p.slug===entry.project));
  }
  assert.equal(escape('<img src=x onerror="alert(1)">'),'&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

test('history is newest first across project, work and career lists',()=>{
  const expectedProjects=['data-production-platform','ai-security-management','transport-optimization','internal-workflow-automation','music-club','reptilelink','data-lake-environment-support','infrastructure-transition','data-lake-upgrade','manufacturing-ai-backend','public-finance-analytics','manufacturing-process-collection','public-big-data-platform','smart-factory-mes'];
  const projectRows=[...documents.get('/projects/').matchAll(/data-project-row="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(projectRows,expectedProjects);
  const expectedNotes=['production-contract-boundaries','quality-evidence-validation','transport-simulation-validation','gitlab-pipeline-recovery','infrastructure-transition-review','lake-load-validation','nifi-hive-connection','model-serving-boundaries','kafka-consumer-polling'];
  const noteLinks=[...documents.get('/work/').matchAll(/<article><a href="\/work\/([^/]+)\/">/g)].map(m=>m[1]);
  assert.deepEqual(noteLinks,expectedNotes);
  const experience=documents.get('/experience/').match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.deepEqual([...experience.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(m=>m[1]),['누리꿈소프트','아이티스코']);
  assert.doesNotMatch(experience,/<table/);
  for(const company of profile.employment.companies){
    assert.ok(experience.includes(escape(company.period)));
    assert.ok(experience.includes(escape(company.summary)));
  }
  for(const c of profile.career){
    const detail=documents.get(`/projects/${c.project}/`).match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
    for(const value of [c.name,c.period,c.employer,c.position,c.client]){
      assert.ok(detail.includes(escape(value)),`${c.project}: ${value}`);
    }
  }
});

test('visitors land on the introduction and project navigation keeps its own route',()=>{
  const main=html=>html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.equal(main(documents.get('/')),main(documents.get('/about/')));
  for(const paragraph of profile.introduction)assert.ok(main(documents.get('/')).includes(escape(paragraph)));
  assert.doesNotMatch(main(documents.get('/')),/data-project-row/);
  assert.equal(searchDocuments.find(item=>item.url==='/').title,'소개');
  const expected=[['/','소개'],['/projects/','프로젝트'],['/experience/','경력']];
  for(const [route,html]of documents){
    const menu=html.match(/<nav class="primary-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
    assert.deepEqual([...menu.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m=>[m[1],m[2]]),expected,route);
    if(route==='/'||route==='/about/')assert.match(menu,/<a href="\/" aria-current="page">소개<\/a>/);
    if(route.startsWith('/projects/'))assert.match(menu,/<a href="\/projects\/" aria-current="(?:page|location)">프로젝트<\/a>/);
  }
  for(const project of publishedProjects)assert.match(documents.get(`/projects/${project.slug}/`),/href="\/projects\/">프로젝트 목록<\/a>/);
});

test('partial dates retain their precision and equal dates keep their order',()=>{
  const original=[{slug:'year-a',sortDate:'2026'},{slug:'old',sortDate:'2025-12'},{slug:'year-b',sortDate:'2026'},{slug:'new',sortDate:'2026-07'}];
  assert.deepEqual(newestFirst(original).map(x=>x.slug),['new','year-a','year-b','old']);
  assert.deepEqual(original.map(x=>x.slug),['year-a','old','year-b','new']);
  assert.ok(profile.personalProjects.every(p=>p.sortDate==='2026'&&p.period==='2026'));
  assert.throws(()=>newestFirst([{slug:'undated'}]),/chronology date/);
});

test('recent projects use company-confirmed dates and distinguish follow-up support',()=>{
  assert.equal(profile.employment.period,'2020.06–2026.11');
  const recent=profile.career.filter(c=>c.basis==='company-confirmed');
  assert.deepEqual(recent.map(c=>c.period),['2026.09.07–2026.10.30','2026.07.06–2026.09.04','2025.12.01–2025.12.31']);
  for(const row of recent){
    const project=profile.projects.find(p=>p.slug===row.project);
    assert.equal(row.period,project.period);
    assert.equal(row.name,project.name);
    for(const route of ['/resume.html','/portfolio/']){
      assert.ok(documents.get(route).includes(escape(project.summary)),route);
    }
  }
  const transport=documents.get('/projects/transport-optimization/');
  const support=documents.get('/projects/data-lake-environment-support/');
  assert.match(transport,/2026\.07/);
  assert.match(transport,/OR-Tools/);
  assert.match(transport,/AS-IS/);
  assert.match(support,/2026년 1월에는 후속 기술지원/);
  assert.match(support,/구축안/);
  assert.match(support,/Runner/);
  const articleText=[transport,support].map(html=>html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1].replace(/<[^>]*>/g,' ')).join(' ');
  assert.doesNotMatch(articleText,/VND|\d+%|\b\d{2}[A-Z]-\d{4,5}\b/);
  assert.match(documents.get('/work/gitlab-pipeline-recovery/'),/2026\.01\.15/);
});

test('projects page lists every project with a direct detail link and working filters',()=>{
  const html=documents.get('/projects/');
  assert.doesNotMatch(html,/data-project-preview|preview-trigger|project-previews|요약 보기/);
  assert.match(html,/data-project-filter="all"/);
  assert.match(html,/data-project-filter="work"/);
  assert.match(html,/data-project-filter="personal"/);
  assert.match(html,/data-project-search/);
  assert.match(html,new RegExp(`data-project-count[^>]*>${publishedProjects.length}개 프로젝트`));
  assert.equal([...html.matchAll(/data-project-row="/g)].length,publishedProjects.length);
  assert.equal([...html.matchAll(/aria-label="[^"]+ 상세 보기"/g)].length,publishedProjects.length);
  assert.equal([...html.matchAll(/aria-label="[^"]+ 상세 보기">상세 보기 →<\/a>/g)].length,publishedProjects.length);
  for(const project of publishedProjects){
    assert.match(html,new RegExp(`data-project-row="${project.slug}"`),project.slug);
    assert.match(html,new RegExp(`href="/projects/${project.slug}/" aria-label="[^"]+ 상세 보기"`),project.slug);
  }
});

test('published pages use production metadata and current work takeaways',()=>{
  for(const route of activeRoutes){
    const html=documents.get(route);
    assert.ok(html.includes(`<link rel="canonical" href="https://kimeunyeol.github.io${route}">`),route);
    assert.ok(html.includes(`<meta property="og:url" content="https://kimeunyeol.github.io${route}">`),route);
    assert.doesNotMatch(html,/content="noindex/);
    assert.doesNotMatch(html,/127\.0\.0\.1|localhost|디자인 테스트/);
  }
  for(const entry of work.entries){
    const html=documents.get(`/work/${entry.slug}/`);
    assert.ok(entry.takeaway?.trim());
    assert.ok(html.includes(escape(entry.takeaway)));
    assert.equal([...html.matchAll(/<h2[^>]*>한 줄 요약<\/h2>/g)].length,1);
    assert.doesNotMatch(html,/덧붙이면|<p>undefined<\/p>/);
    assert.ok(searchDocuments.find(item=>item.url===`/work/${entry.slug}/`).text.includes(entry.takeaway));
  }
});

test('every page advertises the 1200x630 share image',async()=>{
  const png=await readFile(path.join(root,'assets','og-image.png'));
  assert.equal(png.subarray(1,4).toString('latin1'),'PNG');
  assert.equal(png.readUInt32BE(16),1200);
  assert.equal(png.readUInt32BE(20),630);
  const image='https://kimeunyeol.github.io/assets/og-image.png';
  for(const route of routes){
    const html=documents.get(route);
    assert.ok(html.includes(`<meta property="og:image" content="${image}">`),route);
    assert.ok(html.includes('<meta property="og:image:width" content="1200">'),route);
    assert.ok(html.includes('<meta property="og:image:height" content="630">'),route);
    assert.match(html,/<meta property="og:image:alt" content="[^"]+">/,route);
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'),route);
    assert.ok(html.includes(`<meta name="twitter:image" content="${image}">`),route);
    assert.doesNotMatch(html,/rel="preload"[^>]*og-image/,route);
  }
});

test('footer sharing on detail pages targets the public one-page portfolio',()=>{
  const target='https://kimeunyeol.github.io/portfolio/';
  for(const [route,html]of documents){
    const footer=html.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)[1];
    if(route==='/'||route==='/about/'){
      assert.doesNotMatch(html,/href="\/(?:portfolio\/|work\/|resume\.html)"/);
      continue;
    }
    assert.match(footer,/href="\/portfolio\/" data-portfolio-share/);
    assert.doesNotMatch(footer,/href="\/resume\.html"/);
    assert.ok(html.includes(`readonly value="${target}"`),route);
    const telegram=html.match(/href="(https:\/\/t\.me\/share\/url[^\"]+)"/)[1].replaceAll('&amp;','&');
    assert.equal(new URL(telegram).searchParams.get('url'),target);
    assert.match(html,/id="portfolio-share-dialog"/);
  }
});

test('one-page portfolio preserves approved project facts and detail links',()=>{
  const html=documents.get('/portfolio/');
  const main=html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.match(html,/<body class="summary-page">/);
  for(const project of publishedProjects){
    assert.ok(main.includes(escape(project.name)));
    assert.ok(main.includes(`/projects/${project.slug}/`));
  }
  assert.ok(main.includes(escape(profile.projects.find(p=>p.slug==='data-production-platform').scope)));
  assert.ok(main.includes(escape(profile.personalProjects.find(p=>p.slug==='music-club').scope)));

});

test('site keeps the one-page resume but offers no PDF download action',async()=>{
  const pdf=await readFile(path.join(root,'assets/resume.pdf'));
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  for(const [route,html] of documents){
    assert.doesNotMatch(html,/href="[^"]*resume\.pdf|이력서 PDF 저장/,route);
  }
  const resume=documents.get('/resume.html').match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.equal([...resume.matchAll(/<article>/g)].length,3);
  for(const role of profile.career.filter(c=>c.basis==='company-confirmed').slice(0,3))assert.ok(resume.includes(escape(role.period)));
  assert.ok(resume.includes(escape(profile.education)));
});

test('quantitative results, leadership and the corrected school name are published',()=>{
  const pages=['/','/resume.html','/portfolio/','/experience/'].map(route=>documents.get(route)).join(' ');
  const facts=['33,344행','51개 검증','약 1,400개 DAG','일 최대 약 2GB','2개 사업장','컨테이너 4개','국립금오공과대학교','2020.06.15–2026.11.30'];
  for(const fact of facts)assert.ok(pages.includes(fact),fact);
  assert.match(documents.get('/experience/'),/33,344행/);
  for(const route of ['/projects/transport-optimization/','/projects/data-lake-upgrade/','/projects/data-lake-environment-support/','/projects/manufacturing-ai-backend/','/projects/data-production-platform/'])assert.match(documents.get(route),/<main[^>]*>/,route);
  for(const slug of ['transport-optimization','data-lake-upgrade','internal-workflow-automation','manufacturing-ai-backend']){
    const project=profile.projects.find(p=>p.slug===slug);
    assert.ok(project.leadership&&project.leadership.length>20,slug);
    assert.ok(documents.get(`/projects/${slug}/`).includes(escape(project.leadership)),slug);
  }
  assert.equal(profile.projects.some(p=>p.kind==='ongoing'),false);
  assert.doesNotMatch(pages,/지금은 사내 데이터 플랫폼|현재 진행 중인 작업|현재 개발 중인 플랫폼/);
});
