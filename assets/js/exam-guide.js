// Pointers to the relevant lines of the notice, never inferred cut-offs or dates.
const checks = {
  "IBPS CSA":"Locate the state or UT vacancy table and the local language rules for Customer Service Associates.",
  "IBPS PO/MT":"Check the degree result cut-off date and the separate stages used for officer selection.",
  "IBPS RRB Office Assistants":"Check the bank’s local language and proficiency conditions for the Office Assistant post.",
  "IBPS RRB Officer Scale I":"Select Scale I before checking age, degree, language and interview requirements.",
  "IBPS Specialist Officers":"Match your degree title and specialisation to a single post code before choosing a professional knowledge paper.",
  JIPMAT:"Compare the participating IIMs’ separate Class 10 and 12 requirements, score use and selection policies.",
  NCET:"Match the language, domain subjects and teaching aptitude components to your intended teaching specialisation.",
  JECA:"Check which mathematics qualifications each MCA institution accepts and when they must have been completed.",
  JELET:"Match your diploma or science background to the lateral-entry branch and year of entry.",
  "JENPAS-UG":"Select the programme first. Match the paper, school subjects and medical fitness rules to that programme.",
  "ANM & GNM":"Compare the separate ANM and GNM conditions on schooling, residence, language and training.",
  JEMScN:"Check the nursing degree, professional registration and experience documents for the chosen specialisation.",
  JEPBN:"Check the prior nursing qualification, registration and work record for post-basic entry.",
  "JEMAS (PG)":"Find the qualifying degree and paper code for your exact allied health specialisation.",
  PUBDET:"Locate the Presidency University department and compare its Class 12 subject requirements with the paper you plan to take.",
  PUMDET:"Match your undergraduate major and credits to the department’s postgraduate paper.",
  "AP ICET":"Compare the mathematics conditions for MCA with the separate MBA requirements.",
  "AP PGCET":"Look up the subject test code and the specific bachelor’s subjects accepted by each department.",
  "AP LAWCET":"Choose the three-year or five-year route first, then verify its qualifying examination.",
  "AP PGLCET":"Confirm which law qualification or final-year status is accepted for LL.M. selection.",
  "AP EdCET":"Match your previous degree subjects to the teaching methodology option.",
  "AP ECET":"Check the branch equivalence table for your diploma or science degree and target entry year.",
  "AP PGECET":"Check which paper matches your branch and how national scores affect the counselling route.",
  "AP PECET":"Check the physical assessment, sports certificates and degree or diploma route separately.",
  "MAH MBA/MMS CET":"Verify which scores are accepted in each admission category and when centralised registration opens.",
  "MAH MCA CET":"Check prior mathematics and any bridge requirements for the universities on your list.",
  "MAH B.Design CET":"Confirm which design institutes participate and which visual or practical tasks appear in the current syllabus.",
  "MAH B.HMCT CET":"Check the qualifying school examination and the list of participating hospitality institutes.",
  "MAH B.Ed CET":"Look for teaching subject requirements and any separate English-medium test.",
  "MAH M.Ed CET":"Check the list of qualifying teacher education awards and the equivalence rules.",
  "MAH B.P.Ed CET":"Check sports participation evidence and physical assessment instructions.",
  "MAH M.P.Ed CET":"Verify the prior physical education degree, field assessment and fitness documents.",
  "MAH AAC CET":"List the practical papers, materials permitted at the centre and drawing time for each task.",
  TANCET:"Choose MBA or MCA and match the paper and academic prerequisites to that choice. Check counselling registration separately.",
  "CEETA-PG":"Find the subject paper that matches your qualifying branch and the postgraduate programme you want.",
  "Karnataka PGCET":"Compare course-specific papers and Karnataka eligibility clauses. Verify the year on the KEA archive before applying.",
  OJEE:"Use the paper code table to distinguish first-year, lateral-entry and postgraduate routes.",
  "KMAT Kerala":"Check the test session and each MBA institution’s accepted scores and selection steps.",
  "Kerala LL.B. entrance":"Use the separate prospectus for three-year graduate entry or the five-year integrated route.",
  JEECUP:"Find the polytechnic group code for your branch. Match it to the school subjects and qualification required.",
  "DCECE Bihar":"Select the polytechnic or paramedical group before checking age, school subjects and counselling documents."
};
const strategies=[
  [/Design|Arts/,"Make three alternative sketches for one brief. Time the final drawing and check whether another reader can understand your idea."],
  [/Medicine|Healthcare/,"Choose one listed science topic. Draw its main relationships from memory, then correct the diagram using your notes."],
  [/Law/,"Summarise a short passage in one sentence. For each inference, underline the words that support it."],
  [/Education/,"Explain a topic to two different age groups. Identify a common misconception and how to check understanding."],
  [/Sports/,"List each assessment component and the evidence or equipment required. Discuss physical preparation with a qualified coach."],
  [/Engineering|Computer|Science|Architecture/,"Choose a numerical or subject problem from the official sample. Record the method, assumptions and time taken. Repeat it without notes."],
  [/Management|Banking/,"Practise interpreting a small data table against a timer. Review which mistakes came from calculation and which came from reading the question."],
  [/./,"Choose a sample question from each listed section. Record the time spent and explain any mistakes in your own words."]
];
export function examGuide(row){
  const {title,fields,stages,source,note,url}=row;
  const hiring=stages.includes("Recruitment");
  const tip=checks[title];
  if(!tip) throw Error("Missing route notes for "+title);
  return {
    lead:note+".",
    sections:[
      ["Eligibility and route",tip,hiring?"Find the recruitment cycle, age cut-off, relaxation conditions, qualification date and post-specific vacancies in the detailed notification.":
        "Compare qualifying subjects, marks, final-year rules, category certificates and residence conditions with the current prospectus."],
      ["Paper pattern and syllabus","Open the "+title+" information bulletin from "+source+". Record the sections, language options, duration and marking rules, including any penalty for an incorrect response."],
      ["How to prepare",strategies.find(([re])=>re.test(fields.join(" ")))[1],"Use this as a practice idea only. Build a weekly plan from the published syllabus and repeat missed questions after two days."],
      ["Application, dates and fees","Check the notice year, last date and time for payment, correction window and admit card release. Confirm the fee for your category before paying on the authority’s portal. Save the submitted form and receipt."],
      [hiring?"After the test":"Results and counselling",hiring?"Check each stage’s shortlist, call letter and original document requirements. Follow the allotment and joining notices for the specific post.":"Download the scorecard. Check whether each institution needs a separate form, choice list, counselling registration or seat acceptance payment. Record reporting deadlines."]
    ],links:[[source,url]],tasks:["Verify the current notice and eligibility","Check dates, fees and the correct paper","Complete a sample and plan the next selection step"]
  };
}

// Old umbrella profiles conflate different stages (for example Class 12 and
// postgraduate admissions). Give those records their own decision points.
const routes={
  "cmat":["CMAT is an entrance test for participating postgraduate management programmes.","Match your bachelor’s qualification or final-year status to the current bulletin. Check each institution’s accepted scores and application process separately.","Use the latest syllabus to plan quantitative techniques, logical reasoning, language, general awareness and entrepreneurship practice. Review timed errors by section."],
  "ailet":["National Law University Delhi uses AILET for its notified law admissions.","Choose the school-leaver or postgraduate route. Match the qualifying award to the programme in NLU Delhi’s prospectus.","Use the sample for your programme. Compare the time spent reading a passage with time spent evaluating each answer."],
  "bank-exams":["Bank recruitment varies by post, bank and recruitment cycle. IBPS is one recruitment body.","Start with the vacancy notice for an assistant, probationary officer or specialist role. Check age, degree, language and experience as of its cut-off date.","Build a timed set from the listed reasoning, quantitative or language sections. Check for a separate professional paper."],
  "ca-foundation":["CA Foundation is the foundation stage of the ICAI chartered accountancy pathway.","Register after passing Class 10 or its recognised equivalent. To sit Foundation, you must have appeared in Class 12 or its recognised equivalent and registered with ICAI for at least four months by the first day of the exam month. Submit the separate exam form.","Download the ICAI material for the right scheme. Work through a journal entry, a law question and a quantitative problem, then compare the suggested answers."],
  "cat":["CAT is a selection test for postgraduate management programmes at the IIMs and other participating institutions.","Check the qualifying degree, final-year conditions and marks under the current CAT rules. Read each institute’s own shortlisting criteria.","Practise reading comprehension, data interpretation and logical reasoning, and quantitative aptitude. Compare accuracy by section after a timed mock."],
  "ceed":["CEED is a design examination used in postgraduate selection. Each participating institute manages its own admissions.","Check the qualifying degree or diploma and completion year in the CEED brochure. Then check the intended M.Des programme’s separate prerequisites.","Compare the computer-based questions with the drawing and design tasks. Annotate a sketch to explain the user need, constraints and decisions."],
  "cma-foundation":["CMA Foundation is the initial examination stage in the ICMAI cost and management accountancy pathway.","Check registration eligibility, the examination term and any direct-entry alternative for your previous qualification.","Use the current ICMAI syllabus to practise accounting entries, business mathematics and short questions on law and economics."],
  "cs-executive-entrance":["CSEET is the ICSI entrance route to the Company Secretary Executive Programme.","Check the qualifying school examination and possible exemptions. Match the examination session to the correct syllabus and registration rules.","Use ICSI’s specimen papers for your session. Separate business communication practice from legal reasoning and accounting work."],
  "ctet":["CTET assesses eligibility for teaching at specified school levels. Recruitment has its own selection requirements.","Select Paper I for Classes I–V, Paper II for Classes VI–VIII, or check eligibility for both. Verify the required teacher education qualification.","Compare the child development and language sections with the subject areas for your paper. Practise explaining why a classroom response supports learning."],
  "ftii":["FTII’s film and television admissions vary by specialisation. The prospectus identifies the courses open for the intake.","Select a discipline first. Verify the degree, subject background and any work samples or practical stages required for that specialisation.","Review the institute’s earlier entrance papers. Analyse how sound, camera position and editing change the meaning of one scene."],
  "gate-for-pg":["GATE scores can support admission to postgraduate and research programmes. The accepted papers depend on the department.","Check the current degree and year-of-study rules for sitting GATE. Separately check the qualifying discipline and paper codes accepted for the target postgraduate programme.","Download the syllabus and sample for the exact paper. Track general aptitude and subject errors separately, including how each question format is scored."],
  "gate-psychology-selected-programs":["The Psychology option in GATE’s Humanities and Social Sciences paper is relevant only where the receiving department accepts it.","Confirm the XH Psychology option in the current paper list. Ask the department which degrees and paper codes qualify for the intended programme.","Separate common aptitude and reasoning practice from the psychology component. Use past questions to identify weak research methods and theory topics."],
  "icar-aieea":["ICAR AIEEA (PG) covers master’s admissions in agriculture and allied disciplines. ICAR’s doctoral selection uses the separate AICE-JRF/SRF route.","Admission requires a qualifying bachelor’s degree in the relevant discipline, not Class 12 alone. Read the PG bulletin for degree-duration rules and limited three-year degree exceptions. For undergraduate ICAR quota admissions, check CUET (ICAR-UG) instead.","Match the major subject group to the NTA syllabus. Practise topic questions from that group and check the ICAR counselling conditions for each target award."],
  "iimc-entrance":["IIMC offers journalism and communication programmes with programme-specific selection routes.","Choose the language, campus and award. Check the IIMC notice for the accepted entrance paper or selection method and any additional application.","Use a current affairs item to practise fact checking, writing a concise lead and explaining the difference between news and opinion."],
  "ini-cet":["INI-CET is a postgraduate medical and dental selection route for participating Institutes of National Importance.","Match the medical or dental qualification, internship completion and registration evidence to the course and session in the AIIMS prospectus.","Review the relevant clinical subjects using timed questions. Compare the common prospectus with the institute-specific conditions for seat allocation."],
  "ipmat":["IIM Indore’s aptitude test is part of selection for its Integrated Programme in Management after school.","Check Class 10 and 12 requirements, qualifying year and date-of-birth conditions. Confirm whether another institute needs its own form.","Practise timed quantitative and verbal questions. Check the current section rules and shortlisting process before preparing for further stages."],
  "jee-paper-2":["JEE Main Paper 2 has separate routes for architecture and planning.","Identify Paper 2A for B.Arch or Paper 2B for B.Planning. Check school subject requirements and the institution’s admission rules for that specific award.","Practise mathematics and aptitude. Use the correct additional component for your route, drawing for architecture or planning-based questions for planning."],
  "mh-cet-law":["Maharashtra’s law admissions have separate entrance routes for five-year integrated and three-year law degrees.","Match school or graduate entry to the correct CET. Check candidature, reservation evidence and the separate centralised admission process.","Use the paper for your chosen duration. Time reading, legal reasoning and analytical questions under the published marking scheme."],
  "neet-pg":["NEET PG is a postgraduate medical selection route for participating programmes including MD and MS.","Check the qualifying MBBS or equivalent, medical registration and internship completion date. Confirm whether the intended institute uses a separate examination.","Group clinical questions by subject and review missed reasoning steps. Check counselling authority and eligibility for the intended seat category."],
  "net-jrf":["UGC NET has distinct outcomes for research fellowships, assistant professor eligibility and PhD admission.","Identify your intended outcome. Check the applicable award, minimum marks, subject choice and the age conditions specific to JRF.","Plan separately for the general paper and your selected subject. Compare both syllabi with current sample questions."],
  "nid-dat":["NID DAT is the Design Aptitude Test used in NID admissions. Select the exact award and campus in the current handbook.","For the 2027–28 school-entry route, compare the integrated master’s pathway with the B.Des campuses. Check the separate postgraduate handbook for regular M.Des entry.","Check the Prelims and Mains stages for your route. Practise observation, visual reasoning and explaining a design decision with annotated sketches."],
  "nift-entrance":["NIFT selection depends on the design, technology or management programme you choose.","Check your school subjects for undergraduate entry or degree for postgraduate entry. Match the programme to its specific NIFTEE components.","Read the testing matrix first. Separate general aptitude practice from creative, situation or interview preparation where required."],
  "nism-certifications":["NISM offers separate securities market certification examinations for different professional functions.","Find the series and module specified for your intended function. Check whether the certificate must be renewed and which renewal routes apply.","Use the module workbook and sample questions for the correct series. Record the pass threshold and any negative marking from its current test page."],
  "srfti":["SRFTI offers specialist film and screen media training. Selection depends on the course and intake.","Read the discipline-specific notice for the prior qualification, any required subjects and the selection stages.","Break down a short scene into image, sound and edit decisions. Check the institute’s sample tasks for the chosen discipline."],
  "state-law-entrance-tests":["State law examinations vary by state, institution and course length. This is a starting point for finding the appropriate authority.","Choose a state and degree length, then confirm the authority, qualifying award and state candidature rules. The guidance portal is a starting reference.","Compare legal reasoning and language sections using the official paper for your selected state and degree."],
  "tet":["Teacher eligibility tests vary by state and school level. CTET is the central example linked here.","Check which test the recruiting authority accepts and which teaching qualification matches the intended class range.","Use the appropriate level’s syllabus to prepare child development, pedagogy, language and subject questions."],
  "university-entrance-exams":["Universities may use a common entrance examination or run their own selection. CUET UG is one example.","Start from the programme page. Match the award, qualifying subjects and test papers before completing any form.","Check the accepted paper codes and language choices. Build a short practice set from the exact domain syllabus."]
};
export const hasRoute=row=>Object.hasOwn(routes,row.id);
export function routeGuide(row) {
  const [lead,entry,practice]=routes[row.id];
  const links=[["state-law-entrance-tests","tet","university-entrance-exams","bank-exams"].includes(row.id) ?
    ["Reference · "+new URL(row.url).hostname,row.url] : ["Official website · "+row.title,row.url]];
  if(row.id==="ca-foundation") links.push(["ICAI · Foundation eligibility FAQ","https://icai-call-sahayata.icai.org/assets/pdf/About-CA-Course-Oro-FAQ.pdf"]);
  if(row.id==="icar-aieea") links.push(["NTA · 2026–27 postgraduate bulletin","https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/05/202605091397132773.pdf"]);
  if(row.id==="nift-entrance")links.push(["NTA · NIFTEE","https://exams.nta.nic.in/NIFTEE/"]);
  if(row.id==="nid-dat")links.push(["NID · 2027–28 school-entry handbook","https://admissions.nid.edu/NIDA2027MP/download/BDES_IntegratedPathway_AdmissionsHandbook2027_28.pdf"]);
  return {lead,links,sections:[
    ["Who can apply",entry],
    ["Pattern and preparation",practice],
    ["Registration and fees","Locate the "+row.title+" notice for your session. Record application and payment deadlines separately, check the fee category and file requirements, and keep the submitted form and receipt."],
    ["Before exam day","Check the admission document for reporting time, identity evidence, permitted materials and any approved accommodations. Use the latest correction notice."],
    ["After the result",row.stages.some(s=>/Recruitment|Professional/.test(s)) || /eligibility|certification|foundation/i.test(row.level) ?
      "Save your score or certificate. Check any validity period, registration for a subsequent stage and the documents required for verification." :
      "Download your scorecard and check each department’s next deadline for applications, shortlisting or counselling. Confirm any seat acceptance, withdrawal and reporting rules."]],
    tasks:["Match the qualifying award to the current notice","Practise the right paper and review errors","Save receipts and track selection deadlines"]};
}
