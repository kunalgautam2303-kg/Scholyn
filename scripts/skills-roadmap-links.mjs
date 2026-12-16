// Link-only preview: provider pages inspected manually; no copied lessons or permission to ingest.
export const learningLinks = [
  {
    "id": "cs50-python",
    "sourceId": "cs50",
    "kind": "course",
    "title": "CS50’s Introduction to Programming with Python",
    "provider": "Harvard CS50",
    "url": "https://cs50.harvard.edu/python/syllabus/",
    "skillId": "python-basics",
    "note": "Introductory programming syllabus; check the provider for enrolment and certificate conditions.",
    "evidenceCheckedOn": "2026-12-16",
    "accessMode": "link_only",
    "status": "preview",
    "automationAllowed": false,
    "fee": null,
    "certificate": null
  },
  {
    "id": "mdn-web",
    "sourceId": "mdn",
    "kind": "resource",
    "title": "Learn web development",
    "provider": "MDN Web Docs",
    "url": "https://developer.mozilla.org/en-US/docs/Learn_web_development",
    "skillId": "web-basics",
    "note": "Structured front-end learning modules and practice tasks.",
    "evidenceCheckedOn": "2026-12-16",
    "accessMode": "link_only",
    "status": "preview",
    "automationAllowed": false,
    "fee": null,
    "certificate": null
  },
  {
    "id": "upsc-papers",
    "sourceId": "upsc",
    "kind": "exam",
    "title": "Previous year question papers",
    "provider": "UPSC",
    "url": "https://upsc.gov.in/examinations/previous-question-papers",
    "skillId": null,
    "note": "Official question paper archive; select the examination and year.",
    "evidenceCheckedOn": "2026-12-16",
    "accessMode": "link_only",
    "status": "preview",
    "automationAllowed": false,
    "fee": null,
    "certificate": null
  },
  {
    "id": "neet-documents",
    "sourceId": "nta",
    "kind": "exam",
    "title": "NEET UG documents",
    "provider": "National Testing Agency",
    "url": "https://neet.nta.nic.in/documents/",
    "skillId": null,
    "note": "Select the relevant cycle and confirm the latest notice.",
    "evidenceCheckedOn": "2026-12-16",
    "accessMode": "link_only",
    "status": "preview",
    "automationAllowed": false,
    "fee": null,
    "certificate": null
  }
];
const escape = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export function renderLearningLinks(kind) {
 const links=learningLinks.filter(x=>kind==='exam'?x.kind==='exam':x.kind!=='exam');
 return '<ul>'+links.map(x=>'<li><a href="'+escape(x.url)+'" rel="noopener noreferrer">'+escape(x.title)+'</a> — '+escape(x.provider)+'. '+escape(x.note)+'</li>').join('')+'</ul>';
}
const blocks={
 careers:'<h2>Explore skills before choosing a career</h2><p>Try introductory activities in six skill areas. These are exploration suggestions, not verified job requirements.</p><p><a href="/skills/">Explore skills and practice activities</a></p>',
 courses:'<h2>Online learning and skill courses</h2><p>External learning is separate from Indian academic qualifications. Check the provider for current access, fees and certificate conditions. Scholyn does not award certificates.</p>'+renderLearningLinks('learning')+'<p><a href="/skills/?view=courses">Explore skill learning resources</a></p>',
 exams:'<h2>Official preparation resources</h2><p>Use official documents for the correct exam and cycle. This starter list is not comprehensive; no question papers are hosted by Scholyn.</p>'+renderLearningLinks('exam')+'<p><a href="/discover/?type=Exam">More preparation guidance</a></p>',
 universities:'<h2>Colleges &amp; Universities</h2><p>Use the combined government/public institution directory to browse universities, colleges and standalone institutes. Check recognition and current admissions with the responsible authority.</p><p><a href="/discover/?type=Institution">Search government and public institutions</a> · <a href="/courses/">Explore academic courses</a> · <a href="/skills/">Explore skills</a></p>'
};
export function addSkillsNavigation(html) {
 return html.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, nav=>{
   if(!/scholyn-public-links|uni-links|<a\s+href="\/careers\/"|href="\.\.\/careers\/index\.html"/i.test(nav)||/href="(?:\.\.)?\/skills\/"/.test(nav))return nav;
   return nav.replace(/(<a\b[^>]*href="(?:\/careers\/|\.\.\/careers\/index\.html)"[^>]*>[\s\S]*?<\/a>)/i,'$1<a href="/skills/">Skills</a>');
 }).replace(/(<div><h4>Explore<\/h4><a href="\/careers\/">Careers<\/a>)(?!<a href="(?:\.\.)?\/skills\/">)/g,'$1<a href="/skills/">Skills</a>');
}
export function addRoadmapHub(html,type){
 let out=addSkillsNavigation(html).replaceAll('href="/skills/"','href="../skills/"');
 if(!blocks[type])return html;
 const block='<section class="container" data-skills-roadmap="'+type+'" aria-label="Related learning and discovery">'+blocks[type].replaceAll('href="/', 'href="../')+'</section>';
 const marker=new RegExp('<section class="container" data-skills-roadmap="'+type+'"[\\s\\S]*?<\\/section>');
 if(marker.test(out))return out.replace(marker,block);
 if(!/<\/main>/i.test(out))throw new Error('Missing main for '+type);
 return out.replace(/<\/main>/i,block+'\n</main>');
}
