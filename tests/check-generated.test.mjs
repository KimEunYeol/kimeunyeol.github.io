import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {build,root,save} from '../scripts/build.mjs';
import {findGeneratedDifferences} from '../scripts/check-generated.mjs';

test('isolated generation leaves published working files unchanged',async()=>{
  const temporary=await mkdtemp(path.join(os.tmpdir(),'portfolio-generation-test-'));
  const before=await readFile(path.join(root,'index.html'));
  try{
    await build(temporary);
    assert.equal((await readFile(path.join(temporary,'index.html'),'utf8')).includes('<html lang="ko">'),true);
    assert.deepEqual(await readFile(path.join(root,'index.html')),before);
    assert.equal((await readFile(path.join(temporary,'assets/js/search-data.js'),'utf8')).startsWith('// Generated'),true);
    await assert.rejects(save('../outside.html','invalid',temporary),/Invalid generated output path/);
  }finally{await rm(temporary,{recursive:true,force:true});}
});

test('generated check detects changed and missing files without fixing them',async()=>{
  const temporary=await mkdtemp(path.join(os.tmpdir(),'portfolio-diff-test-'));
  const actual=path.join(temporary,'actual'),expected=path.join(temporary,'expected');
  try{
    await mkdir(actual);await mkdir(path.join(expected,'nested'),{recursive:true});
    await writeFile(path.join(actual,'index.html'),'old');
    await writeFile(path.join(expected,'index.html'),'new');
    await writeFile(path.join(expected,'nested/missing.html'),'generated');
    assert.deepEqual(await findGeneratedDifferences(actual,expected),[
      {path:'index.html',reason:'outdated'},
      {path:path.join('nested','missing.html'),reason:'missing'}
    ]);
    assert.equal(await readFile(path.join(actual,'index.html'),'utf8'),'old');
    await assert.rejects(readFile(path.join(actual,'nested/missing.html')),{code:'ENOENT'});
    await writeFile(path.join(actual,'index.html'),'new');
    await mkdir(path.join(actual,'nested'));await writeFile(path.join(actual,'nested/missing.html'),'generated');
    assert.deepEqual(await findGeneratedDifferences(actual,expected),[]);
  }finally{await rm(temporary,{recursive:true,force:true});}
});

test('retired public pages fail validation while source documents remain outside the public output',async()=>{
  const temporary=await mkdtemp(path.join(os.tmpdir(),'portfolio-retired-test-'));
  const actual=path.join(temporary,'actual'),expected=path.join(temporary,'expected');
  try{
    await mkdir(path.join(actual,'old-page'),{recursive:true});
    await mkdir(path.join(actual,'docs'));await mkdir(expected);
    await writeFile(path.join(actual,'old-page/index.html'),'retired generated page');
    await writeFile(path.join(actual,'docs/report.html'),'source document');
    assert.deepEqual(await findGeneratedDifferences(actual,expected),[
      {path:path.join('old-page','index.html'),reason:'unexpected'}
    ]);
    assert.equal(await readFile(path.join(actual,'old-page/index.html'),'utf8'),'retired generated page');
  }finally{await rm(temporary,{recursive:true,force:true});}
});
