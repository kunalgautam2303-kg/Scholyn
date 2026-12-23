// Study exercises are editorial examples, separate from admissions evidence.
const design = {
  "Product Design": [
    "Ergonomics, materials and manufacturing",
    "Start by watching someone use a familiar object. Translate the difficulty you see into a design brief, sketch alternatives and test a model for comfort, function and ease of manufacture.",
    "Redesign a bottle cap for someone using one hand. Sketch three grips and make two paper models. Ask two people to open each model, note where they struggle and show what you changed.",
    "Product design, model making, design research and product development",
    "Compare this with interaction design if you are drawn to how a screen works. Here the emphasis is on how people hold, use and live with physical objects."
  ],
  "Film and Video Communication": ["Script, framing and editing","Break a story into shots. Use framing, sound and the length of each cut to shape what an audience notices.","Tell a story in six shots without dialogue. Reorder two shots and ask a viewer how the meaning changed.","Direction, cinematography, editing and documentary production","Check access to cameras, recording equipment and editing suites."],
  "Exhibition Design": ["Space, narrative and visitor movement","Plan a route that helps a visitor discover a story through objects, light and signs.","Build a shoebox exhibition around three family objects. Mark the route and test whether a visitor can explain the story.","Exhibition planning, museum interpretation and spatial design","Look for work on accessibility, wayfinding and full-scale installations."],
  "Animation Film Design": ["Storyboarding, movement and timing","Study how a change in pose or the spacing of frames makes a character feel light, heavy or hesitant.","Draw a bouncing ball twice, first as rubber and then as stone. Compare the timing and shape at impact.","Animation, storyboarding, character design and visual development","Check how much time goes to drawing, stop motion and digital production."],
  "Graphic Design": ["Typography, composition and visual systems","Organise words and images so readers can tell what matters first, even at a distance.","Redesign a school event poster in black and white. Give someone five seconds to find the date and venue, then revise the hierarchy.","Identity design, publishing, packaging and information design","Ask to see student work in print and on screen."],
  "Ceramic and Glass Design": ["Material, surface and form","Explore how a vessel’s shape, wall thickness and finish change its use and appearance.","Make paper profiles of three cups. Compare their bases, grip and storage space. Leave kiln work to a supervised studio.","Tableware, lighting, craft and material development","Check supervised workshop access, firing costs and safety instruction."],
  "Furniture and Interior Design": ["Scale, joinery and human movement","Consider how the size and arrangement of furniture affect comfort, circulation and the use of a room.","Draw a scale plan of a reading corner. Move paper cut-outs of a chair, desk and shelf to keep a clear path.","Furniture development, interiors and spatial planning","Compare workshop facilities and full-size prototyping opportunities."],
  "Industrial Design": ["Manufacture, form and usability","Balance a user’s needs against production, maintenance and assembly constraints.","Sketch an exploded view of a pen. Propose a change that makes the refill easier to replace.","Industrial design, prototyping and product development","Look for projects developed with manufacturers."],
  "Communication Design": ["Visual systems, editorial design and information","Test how different ways of presenting information affect comprehension.","Turn a bus timetable into a map and a compact table. Time how quickly someone finds a connection.","Information design, branding and publications","Compare the emphasis on research, visual craft and digital media."],
  "Animation": ["Acting, storytelling and motion","Use timing and changes of pose to develop a character’s performance.","Storyboard one action for two characters with different moods. Test whether viewers recognise both moods.","Animation direction, story development and motion design","Check how individual films are mentored and assessed."],
  "Interaction Design": ["User research, interfaces and prototyping","Model how people complete a task, where errors arise and what feedback they need.","Prototype a ticket booking flow on paper. Ask a peer to change the travel date and recover from a mistake.","UX research, interaction design and service design","Check how students recruit participants and test accessibility."],
  "Mobility and Vehicle Design": ["Transport, ergonomics and vehicle form","Study how passengers enter, travel and exit under different space constraints.","Map a bus journey with luggage. Sketch a boarding layout and test the turning space on a scale plan.","Transport research, vehicle interiors and mobility design","Compare modelling facilities and industry project briefs."]
};
const routes = [
  [/Graduate entry/, "Complete a qualifying degree first. Check the university’s subject and marks rules before applying.", "Check the published duration, practical placements and attendance requirements."],
  [/Professional qualifications/, "Check foundation registration and the separate direct entry rules for eligible graduates.", "Compare examination stages, compulsory training and registration validity."],
  [/PhD/, "Read the department’s research areas and recent publications. Identify a potential supervisor, then verify qualifying degrees, entrance or fellowship routes, proposal format and interview criteria.", "Compare minimum registration time, funding period, coursework and thesis milestones."],
  [/PG Diploma|Postgraduate/, "Match your bachelor’s transcript to the required subjects, credits and marks. Check accepted entrance papers and whether the department needs a separate application.", "Check semester count, practical hours, dissertation or internship time and the final award."],
  [/Diploma|Certificate/, "Find the minimum school class or prior qualification for this exact award. Check subject, age and practical experience rules with the awarding body.", "Check total training hours, supervised placement, assessment and whether credits can transfer."],
  [/Overview/, "Identify the exact qualification first. Compare the school subjects and entry test for two awards in this field.", "Compare the award level, teaching mode and study period in both prospectuses."],
  [/.*/, "Check the Class 12 subject combination, minimum marks and any entrance or merit route. For a second degree or professional programme, check prior study and registration rules too.", "Check the number of semesters, exit awards, compulsory placements and internship period."]
];
const nidHandbook = "https://admissions.nid.edu/NIDA2027MP/download/BDES_IntegratedPathway_AdmissionsHandbook2027_28.pdf";
const nidProduct = "https://www.nid.edu/academics/programmes/bachelor-of-design-bdes/product-design-bdes.html";
export function courseGuide(row, refs, subjects) {
  const {title,degree,level,fields,summary,extra,check,source,url}=row;
  const name=title.startsWith(degree+" ") ? title.slice(degree.length+1) : title;
  const nid=degree==="B.Des" && source==="National Institute of Design";
  const studio=(nid || source==="IDC School of Design, IIT Bombay") && Object.hasOwn(design,name) && design[name];
  const [,entry,time]=routes.find(([re])=>re.test(level+" "+degree));
  const links=url?[[source,url]]:[];
  if(row.evidence && row.evidence.url!==url)links.push([row.evidence.source,row.evidence.url]);
  const sections=[];
  if(studio){
    const [focus,process,activity,work,fit]=studio;
    if(nid){
      if(name==="Product Design") links.unshift(["NID · Product Design curriculum",nidProduct]);
      links.push(["NID · 2027–28 admissions handbook",nidHandbook],["NID · Notices and application portal","https://admissions.nid.edu/"]);
    }
    sections.push(
      ["What you’ll explore",focus,process,fit],
      ["Entry route and duration",nid ?
        "NID describes a four-year B.Des on its curriculum page. For 2027–28, its handbook lists "+name+" at Ahmedabad under a 5½-year integrated master’s pathway. Check the campus and final award before choosing a preference." :
        "The 2026 IDC School of Design route at IIT Bombay uses CEED for M.Des applications. Check the current brochure for qualifying degrees, study mode, duration and the selection process for this stream.",
        nid ? "For the 2027–28 NID route, students from any recognised Class 12 stream can apply subject to the handbook’s qualifying-year, age and category rules. DAT Prelims is followed by DAT Mains for shortlisted candidates." : entry],
      ["Try a studio project",activity,"Keep the first attempt, feedback and final revision together. Explain the reason for one change in your own words."],
      ["Skills and possible directions",work+". Compare two student portfolios and look for evidence of research, experimentation and the ability to explain a design choice."],
      ["Studios, fees and materials","Ask for the fee schedule for your campus and intake. Add workshop charges, materials, software, printing, prototype costs, travel and accommodation. Ask which equipment students can borrow."]
    );
    return {lead:summary,sections,links,tasks:["Check the exact award and campus in the handbook","Complete the studio project and get feedback","Compare the full cost of two studios or programmes"]};
  }
  const [,focus,project,outlook]=subjects.find(([pattern])=>new RegExp(pattern,"i").test(name)) ||
    subjects.find(([pattern])=>new RegExp(pattern,"i").test(fields.join(" "))) || subjects.at(-1);
  const ref=refs[title];
  if(ref)links.push(["Institution website · "+new URL(ref).hostname.replace(/^www\./,""),ref]);
  if(!url)links.push(["UGC · Check the awarding institution","https://www.ugc.gov.in/"]);
  const lead=summary || (focus.startsWith("Look for") ? "Use the institution’s programme outline to explore "+name+". "+focus : "Areas to explore in "+name+" include "+focus.charAt(0).toLowerCase()+focus.slice(1).replace(/\.$/,"")+".");
  sections.push(
    [extra?"Programme evidence":"What to look for in the syllabus",extra || (summary ? focus : "Use a current syllabus to find a first-semester module, an advanced option and a sample assignment. Compare their prerequisites."),
      check || "Find the syllabus for "+title+". Mark which topics are compulsory, which are electives and how practical work is assessed."],
    ["Eligibility and admission",entry, "Check the current prospectus for "+title+" before selecting an entrance paper. Save the application and counselling deadlines separately."],
    ["Duration, fees and recognition",time,"Add tuition, examination charges, equipment, travel and living costs for the whole programme. Check the refund policy, recognition of the awarding body and any profession-specific approval."],
    ["Try the subject",project,extra ? focus : "Ask a teacher to challenge one assumption and revise your work."],
    ["Where it could lead",outlook,"Find two recent role descriptions that mention "+name+". Compare the required qualification with the skills you would practise. For regulated work, check registration and supervised training separately."]
  );
  if(row.bulletin) {
    const [paper,conditions]=row.bulletin;
    sections.splice(1,0,["University of Delhi · 2026–27",
      "Two-year postgraduate programme · CUET PG "+paper,conditions,
      "This is a check for one intake. Use the linked bulletin for the complete C1 and C2 routes, equivalents and any corrections. Confirm the paper again for a later intake."]);
  }
  if(!url) sections.push(["What this listing confirms","The title appears in institution records. The activities here are study ideas. Confirm the exact curriculum, availability and entry rules for your intake directly with the department."]);
  return {lead,sections,links,tasks:["Check the exact award, eligibility and subject requirements","Compare the syllabus and complete a practice task","Confirm duration, recognition and total cost"]};
}
