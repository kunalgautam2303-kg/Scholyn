import {readFile,writeFile,readdir} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {CAREER_CANONICAL_DOMAIN} from "../../scripts/scholyn-seo/data-loader.mjs";

// Preserve alternate editorial material in the editorial build inputs. Each published
// career has one owner. The directory fields retain all domain memberships.
export async function publishDirectory(root){
  const data=path.join(root,"data");
  const read=async file=>JSON.parse(await readFile(path.join(data,file),"utf8"));
  // Keep existing bookmarked exam pages aligned with the same official portals.
  // Preserve historical PDFs and notices on their original hosts.
  const exams=JSON.parse(await readFile(path.join(root,"assets/directory-exams.json"),"utf8"));
  const oldPortals={
    afcat:"https://afcat.cdac.in/",
    "gate-for-pg":"https://gate2026.iitg.ac.in/",
    "gate-psychology-selected-programs":"https://gate2026.iitg.ac.in/",
    "nchm-jee":"https://nchm.gov.in/",
    "cuet-pg":"https://exams.nta.ac.in/CUET-PG/",
    "state-law-entrance-tests":"https://cbsecareerguidance.in/",
    "state-psc":"https://upsc.gov.in/",
    "state-public-service-exams":"https://upsc.gov.in/"
  };
  for(const [slug,old] of Object.entries(oldPortals)){
    const file=path.join(root,"exams",slug,"index.html");
    const route=exams.find(r=>r.id===slug || r.aliases?.includes(slug));
    if(!route?.url) continue;
    const html=await readFile(file,"utf8");
    await writeFile(file,html.replaceAll(old,(match,index)=>/[a-z0-9]/i.test(html.charAt(index+match.length))?match:route.url));
  }
  const owners=new Set();
  for(const domain of (await read("careers.json")).domains){
    for(const file of [domain.file,domain.file.replace(".json","-details.json")]){
      const doc=await read(file);
      const keep=[], related=new Set(doc.relatedCareerIds||[]);
      for(const career of doc.careers){
        const owner=CAREER_CANONICAL_DOMAIN.get(career.id);
        if(owner && owner!==domain.id) related.add(career.id);
        else {
          keep.push(career);
          if(file===domain.file){
            if(owners.has(career.id)) throw Error("Duplicate career "+career.id);
            owners.add(career.id);
          }
        }
      }
      if(related.size) await writeFile(path.join(data,file),JSON.stringify({...doc,careers:keep,relatedCareerIds:[...related]})+"\n");
    }
  }
  for(const id of CAREER_CANONICAL_DOMAIN.keys()) if(!owners.has(id)) throw Error("Missing canonical career "+id);
}

export async function preparePublicSite(root){
  await publishDirectory(root);
  // Only public guidance pages. Exclude accounts, private workspaces and noindex pages.
  const publicRoots=new Set(["about","careers","courses","exams","career-guidance","discover","universities","study-abroad","pathways","skills","planning","experts","counselor-library","faq","science-stream","commerce-stream","humanities-stream","courses-after-12th","for-parents"]);
  const loader='<script defer src="/assets/js/public-analytics.js"></script>';
  async function visit(folder){
    for(const entry of await readdir(folder,{withFileTypes:true})){
      const file=path.join(folder,entry.name);
      if(entry.isDirectory() && (folder!==root || publicRoots.has(entry.name))) await visit(file);
      if(!entry.isFile() || entry.name!=="index.html") continue;
      const html=await readFile(file,"utf8");
      if(!/name=["']robots["'][^>]*noindex/i.test(html) && !html.includes(loader))
        await writeFile(file,html.replace(/<\/head>/i,loader+"\n</head>"));
    }
  }
  await visit(root);
}
if(process.argv[1]===fileURLToPath(import.meta.url))
  await preparePublicSite(path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT||"_site"));
