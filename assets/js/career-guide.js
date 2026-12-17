const paths = [
  ["12","Look up a recent entry notice or professional profile. Compare required qualifications, selection method and the experience expected before taking responsibility for a team."],
  ["3","Compare a technical diploma, a relevant degree and supervised workplace training. Look for equipment access, assessed practical hours and the exact certificate requested by employers."],
  ["45","Compare customer contact, record keeping, language and shift expectations in two entry notices. Check which tests or role-specific credentials apply."],
  ["6789","Check local ITI, skill centre and apprenticeship listings for the trade. Verify minimum age, education, supervision, protective equipment and certification before undertaking any practical work."]
];
export function careerGuide(row, pages, {work,practice:activities}) {
  const {code,note,title}=row;
  const [focus,practice]=activities[code.slice(0,4)] || activities[code.slice(0,3)] || activities[code.slice(0,2)];
  const health=/^(22|32|53)/.test(code);
  const entry=health ? "Find the qualification and supervised practice required for this exact scope of work. Check recognised institutions and registration with the relevant professional authority." :
    paths.find(([groups])=>groups.includes(code[0]))[1];
  const page=pages[code], volume=Number(code[0])<6?"A":"B";
  const links=[];
  if (page && row.id.startsWith("nco-")) {
    links.push(["DGE · Occupational descriptions, volume II-"+volume+" · page "+page,
      "https://dge.gov.in/sites/default/files/2024-05/National_Classification_of_Occupations_Vol_II-"+volume+"-2015.pdf#page="+page]);
  }
  links.push([row.source,row.url],["National Career Service · Career information","https://www.ncs.gov.in/"]);
  const cloud=title==="Cloud Solutions Architect";
  return {
    lead:cloud?"Plan how applications, storage and networks fit together. Compare reliability, cost and access needs before recommending an architecture." :
      work[code.slice(0,3)],
    sections:[
      ["Work and responsibilities","Occupation family · "+note,cloud?"Translate a service goal into a design. Decide what happens when a component fails, estimate costs and explain your choices to developers and service owners." :
        "Use the DGE reference for "+code+" to investigate "+title+". Identify the work output, who uses it and which decisions belong to a supervisor.",
        "The wider family covers related jobs. Compare the exact title and duties with a current job description, especially where several titles share one code."],
      ["Education and entry",entry,"At school, ask a teacher or counsellor which subjects keep your preferred training route open. Check the latest admission notice before deciding."],
      ["Skills and practice",focus,cloud?"Draw a hosting plan for a fictional school website. Show where files live and what visitors see during a service interruption. Explain how you would control costs.":practice,
        "Keep your first and revised versions. Describe one change you made after feedback and how you measured improvement."],
      ["Workplace and progression","Ask a practitioner which tasks are routine, which need supervision and how hours or location vary. Compare a trainee vacancy with a senior one in "+note+". Note the additional responsibility, tools and experience."],
      ["Pay and job offers","Compare recent offers for the same role, region and experience level. Separate fixed pay, allowances, shifts and temporary contracts. An occupation code alone gives no salary or vacancy information."]
    ], links, tasks:["Find the role in the official classification","Try the practice exercise and ask for feedback","Compare qualifications in two recent role descriptions"]
  };
}
