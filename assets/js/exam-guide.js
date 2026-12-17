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
