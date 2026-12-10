import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build,root} from './build.mjs';

export async function findGeneratedDifferences(actualRoot,expectedRoot){
  const differences=[];
  const expectedFiles=new Set();
  async function visit(relative=''){
    const entries=await readdir(path.join(expectedRoot,relative),{withFileTypes:true});
    for(const entry of entries){
      const filename=path.join(relative,entry.name);
      if(entry.isDirectory()){await visit(filename);continue;}
      if(!entry.isFile())throw new Error(`Unexpected generated entry: ${filename}`);
      expectedFiles.add(filename);
      const expected=await readFile(path.join(expectedRoot,filename));
      try{
        const actual=await readFile(path.join(actualRoot,filename));
        if(!actual.equals(expected))differences.push({path:filename,reason:'outdated'});
      }catch(error){
        if(error.code!=='ENOENT')throw error;
        differences.push({path:filename,reason:'missing'});
      }
    }
  }
  await visit();
  const sourceDirectories=new Set(['node_modules','content','scripts','tests','docs']);
  async function findRetiredPages(relative=''){
    const entries=await readdir(path.join(actualRoot,relative),{withFileTypes:true});
    for(const entry of entries){
      if(entry.name.startsWith('.')||(!relative&&sourceDirectories.has(entry.name)))continue;
      const filename=path.join(relative,entry.name);
      if(entry.isDirectory())await findRetiredPages(filename);
      else if(entry.isFile()&&entry.name.endsWith('.html')&&!expectedFiles.has(filename)){
        differences.push({path:filename,reason:'unexpected'});
      }
    }
  }
  await findRetiredPages();
  return differences.sort((a,b)=>a.path.localeCompare(b.path));
}

export async function checkGenerated(){
  const temporary=await mkdtemp(path.join(os.tmpdir(),'portfolio-check-'));
  try{
    await build(temporary);
    return await findGeneratedDifferences(root,temporary);
  }finally{await rm(temporary,{recursive:true,force:true});}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const differences=await checkGenerated();
  if(differences.length){
    console.error('Generated files differ from source. Rebuild and review missing, changed, or retired pages:');
    for(const item of differences)console.error(`  ${item.reason}: ${item.path}`);
    process.exitCode=1;
  }else console.log('Generated files match source; working files were not rewritten.');
}
