(() => {
  "use strict";

  // Editorial planning prompts, not admission cut-offs or psychometric scores.
  const links = {
    subjects: "../pathways/#subjects",
    careers: "../discover/?type=Career",
    courses: "../discover/?type=Course",
    exams: "../discover/?type=Exam",
    colleges: "../universities/",
    skills: "../skills/",
    assessment: "../assessment/"
  };
  const definitions = {
    secondary: {
      label: "Class 9–10",
      heading: "Which Class 11 subjects should you explore?",
      compare: "Compare Class 11 streams and vocational options",
      cta: ["Check subject pathways", links.subjects],
      question: "What would you like to explore first?",
      paths: [
        ["science","Science","Maths, experiments or life sciences","Physics, chemistry and maths and/or biology, depending on the school","Check whether your target programme asks for a specific science or maths subject.","Try one maths problem set and one biology or lab activity."],
        ["commerce","Commerce","Business, money and how organisations work","Accountancy, business studies and economics are common options","Check whether your preferred economics, finance or analytics courses require maths.","Compare a simple business budget and a data or economics exercise."],
        ["humanities","Arts & Humanities","Writing, society, policy, people or creative work","History, political science, psychology, languages and arts vary by school","Check the portfolio, entrance test or subject requirements for your target courses.","Read two viewpoints on an issue and make a short written or visual response."],
        ["vocational","Vocational / skill-based","Practical work and building things","School skill subjects, diplomas and other applied routes","Verify the qualification, recognition and routes into further study.","Ask your school which practical subjects are offered and visit one workshop."]
      ],
      warnings: [["Check the actual subject list","A stream label is less useful than the subjects your school actually offers."],["Work backwards from two courses","Look up the subjects each course asks for before you drop one."],["Try the daily work","Compare a real sample task from your two favourite options."]],
      watch: "Don't choose a stream only because friends are taking it or because one subject went well in one exam.",
      myths: [
        ["Science is the only route to a good career.","Every route has trade-offs. Compare what you enjoy doing with the actual requirements for the courses you may want."],
        ["All schools offer the same combinations.","Schools and boards differ. Ask your school for its written subject combinations."],
        ["A vocational subject automatically rules out further study.","That depends on the qualification and the programme. Check progression routes before choosing."]
      ],
      faq: [
        ["Do I have to choose between PCM and PCB?","Ask what combinations your school offers, then check the subjects required by the courses you're considering."],
        ["Can I keep maths with Commerce or Humanities?","Some schools offer it. Check whether the school offers Core or Applied Mathematics and whether your target programme accepts it."],
        ["How do I compare two streams if my marks are similar?","Try a real task from each and ask which work you would enjoy practising most weeks."],
        ["Can I change my subjects later?","Ask your school about change deadlines and board rules before you enrol."],
        ["Where is the full Class 10 stream guide?","Use Open the Class 10 guide at the top. The full guide has its own Scholyn student sign-in."]
      ],
      next: [["Subject Pathways",links.subjects],["Careers Library",links.careers]]
    },
    senior: {
      label: "Class 11–12",
      heading: "Build an exam plan around courses you actually want",
      compare: "Compare entrance pathways and a backup",
      cta: ["Explore the exam library", links.exams],
      question: "Which kind of programme are you considering?",
      paths: [
        ["technical","Engineering & technology","Applied maths, engineering or computing","JEE and state or institute routes are possible starting points","The rules for taking an exam and for accepting a seat can differ.","Pick two programmes; compare their entrance and subject requirements."],
        ["life","Health & life sciences","Health, life sciences, biology or lab work","Compare NEET-based medical routes with the individual rules for other science degrees","A medical route and a life sciences degree are different decisions.","List one medical and one life sciences course and compare their requirements."],
        ["business","Business, commerce & economics","Markets, organisation, analytics or finance","University-specific processes and CUET-based routes may apply","A university may require different subjects from another university for a similarly named course.","Check two programme pages before selecting your entrance test subjects."],
        ["arts","Law, design & humanities","Writing, problem-solving, design or public affairs","Compare law entrances, design portfolios or institutional admission routes","Tests, interviews and portfolio requirements depend on the institution.","Read one sample paper or portfolio brief and make a practice plan."]
      ],
      warnings: [["Choose degree-first","Pick the courses first, then the tests."],["Make a calendar","Track each application, document and exam date from its official notice."],["Choose a real backup","Pick an alternative you would actually be willing to study."]],
      watch: "Treat schedules, cut-offs and qualified subject combinations as cycle-specific. Confirm them with the exam authority and the institution.",
      myths: [
        ["Passing one test automatically makes me eligible everywhere.","Institutions can have additional requirements for the program and counselling process."],
        ["I need to prepare for every exam.","Start with the courses you want, then look for overlap across a primary route and your backups."],
        ["I can ignore my school subjects once I start entrance prep.","Your subjects may be part of eligibility and your school work can reinforce exam preparation."]
      ],
      faq: [
        ["How should I choose CUET subjects?","Read the university’s requirements for your exact course. Check age, qualifying subjects and required tests in the current documents."],
        ["How can I balance boards and entrance prep?","Use common topics for both, then set separate time for board-style writing and timed entrance practice."],
        ["Where do I check each year's rules?","Use the official exam bulletin and the university or counselling authority. Don't plan around a social media screenshot."],
        ["How do I pick a backup exam?","Start with an acceptable backup course, then choose a route with reasonable overlap in subjects and preparation."]
      ],
      next: [["Exam Library",links.exams],["Course Library",links.courses]]
    },
    graduate: {
      label: "After Class 12",
      heading: "Compare realistic college and training choices",
      compare: "Compare four post-school routes",
      cta: ["Explore the college and university library", links.colleges],
      question: "What kind of next step would you seriously consider?",
      paths: [
        ["local","Local or state college","A familiar location or lower living costs","Compare course content, commuting and access to practical work","Tuition is only part of the cost; include travel and materials.","Shortlist two programmes within commuting distance."],
        ["public","Public or national institute","A particular department or campus away from home","Research the actual counselling process and total cost of attendance","Entrance performance, category and programme rules can matter.","Read the programme requirements and check which counselling route applies."],
        ["private","Private or specialised programme","A particular curriculum, studio or placement setup","Compare written costs, accreditation and the outcomes for your exact course","Verify the refund policy before making a non-refundable payment.","Ask for a course outline, fee schedule and published placement data."],
        ["training","Diploma, apprenticeship or planned gap","Applied learning or more time to make a decision","Compare qualification recognition and progression routes","A gap needs a reason, a review date and an alternative if the plan changes.","Write a four-week plan and check one recognized training or apprenticeship route."]
      ],
      warnings: [["Compare full cost","Include housing, travel, equipment and application charges."],["Check the actual course","Compare curriculum, facilities and outcomes for your department."],["Read the rules before paying","Confirm deadlines, seat acceptance and refund terms in writing."]],
      watch: "A headline placement figure does not show how most students in a course did.",
      myths: [
        ["The highest package describes an average graduate.","Look for typical outcomes, who was included and the proportion of the cohort placed."],
        ["The institution's reputation is the whole story.","Look specifically at the programme, teachers, labs or studios and chances to build experience."],
        ["A backup choice means giving up on the first one.","A viable backup lets you wait for the first option without getting stuck."]
      ],
      faq: [
        ["How do I compare two colleges on cost?","Write down fees, accommodation, travel, materials and deposits for the whole course before comparing."],
        ["What if an institution asks for a seat deposit?","Read the official deadline, refund terms and payment instructions. Ask for unclear conditions in writing."],
        ["How can I compare placement outcomes?","Look for typical outcomes, the cohort size and the method used to report them."],
        ["What if I am still undecided?","Choose a reversible next step: review two syllabuses, speak with a student or attend an official open day."]
      ],
      next: [["College and university library",links.colleges],["Course Library",links.courses]]
    },
    college: {
      label: "College student",
      heading: "Choose a next step you can test this term",
      compare: "Compare work, study and a career switch",
      cta: ["Explore practical skills", links.skills],
      question: "Which outcome matters most this year?",
      paths: [
        ["work","Internship or first job","Try a role and earn work experience","Build a relevant project, résumé and a list of roles","Check what actual role descriptions ask for instead of buying a generic certificate.","Pick a role and make one work sample to match it."],
        ["postgrad","Postgraduate study","Build deeper expertise or open a specialist route","Compare course fit, qualification requirements, fees and funding","Published entry requirements are more useful than a universal GPA target.","Read three admission pages and list their differences."],
        ["switch","Career switch or portfolio","Try a different field while finishing your degree","Make a small project that demonstrates skills in the new field","Start with a test project before making a costly commitment.","Pick one practical task from the target field and ask for feedback."],
        ["exam","Competitive or professional exams","Work toward a specific exam-based or licensed route","Read the current official requirements and plan preparation with a backup","Separate exam eligibility from the chances of an offer or placement.","Check one official bulletin and set a realistic review date."]
      ],
      warnings: [["Test with real work","Build a small project against an actual job or course requirement."],["Check requirements in writing","Read the official course or exam page before planning around it."],["Schedule a review","Decide what evidence would make you continue or change direction."]],
      watch: "A course or certificate does not guarantee a job, salary, interview or admission.",
      myths: [
        ["More certificates always make a stronger portfolio.","A few relevant examples that show what you did can tell an employer more about your skills."],
        ["My degree decides every role I can apply for.","Some roles require a specific qualification. Others assess your portfolio, projects and transferable skills."],
        ["I have to commit to one plan immediately.","Try a small work sample, a conversation or a short class first, then compare what you learned."]
      ],
      faq: [
        ["What if I have no internship experience?","Start with a small project, volunteer task or coursework example that you can explain clearly."],
        ["Should I work first or pursue a postgraduate degree?","Compare what each path offers for your target role, then check the time and cost you can realistically commit."],
        ["What if a course advertises a placement guarantee?","Read the written terms and exclusions, and look for outcomes from the exact programme."],
        ["How do I test a career switch?","Try a project resembling the work and get feedback from someone in that field before committing."]
      ],
      next: [["Skills library",links.skills],["Career library",links.careers]]
    }
  };

  const common = [
    ["Support","What support is available?", [["school","School or college resources","Ask a teacher or adviser what is available."],["family","Family or mentor support","Review the shortlist with someone you trust."],["solo","Mostly self-guided","Use written requirements and low-cost practice resources."]]],
    ["Work style","What kind of first step would you do?", [["research","Compare written requirements","Check two official course or role pages."],["practice","Try a small sample task","Spend a short session on work typical of the route."],["ask","Talk to someone in the field","Ask one focused question about the actual day-to-day work."]]],
    ["Time","How quickly do you need to decide?", [["soon","A decision is due soon","Write down hard deadlines first."],["term","I have this term","Schedule a trial and review in a few weeks."],["early","I'm exploring early","Keep options open and review them later."]]],
    ["Priority","What matters most in the comparison?", [["cost","Keep costs manageable","Compare all direct and living costs."],["fit","Studying something I enjoy","Compare how you feel doing a real sample task."],["flex","Keep my next options open","Check what each route enables and rules out."]]]
  ];

  function makeStage(id, d) {
    const cards = d.paths.map(([key,title,bestFor,starting,check,first]) => ({
      id: id + "-" + key, title, bestFor, first,
      tag: "Option to explore",
      matrix: [bestFor, starting, check, first],
      points: [starting, check]
    }));
    const questions = [[
      "Interest", d.question, d.paths.map(([key,title,bestFor]) => [key,title,bestFor])
    ], ...common].map(([tag,label,options],n) => ({
      key: "q" + (n + 1), tag, label, options: options.map(([val,title,sub]) => ({val,title,sub}))
    }));
    return {
      id, shortLabel: d.label,
      jumpLabels: ["01 Decision Helper","02 Compare Options","03 Myths vs Facts","04 Student Q&A"],
      sec1Eyebrow: "01 / 04 · " + d.label,
      sec1Heading: d.heading,
      sec1Subcopy: "Answer five short prompts to get a starting point, an alternative and a Family Brief. These are ideas to explore, not a score or a prediction.",
      ctaText: d.cta[0] + " →", ctaUrl: d.cta[1],
      checklistTitle: "Three checks before you decide",
      steps: d.warnings.map(([title,desc],n) => ({id: id+"-check-"+n,title,desc})),
      watchOut: d.watch,
      dimensions: questions.map(q=>q.tag),
      finder: {
        questions,
        evaluate(answers) {
          const preferred = cards.find(c=>c.id===id+"-"+answers.q1) || cards[0];
          const alternatives = cards.filter(c=>c!==preferred);
          const altIndex = answers.q5 === "cost" ? 0 : answers.q3 === "practice" ? 2 : 1;
          const backup = alternatives[altIndex];
          const notes = questions.slice(1).map(q=>q.options.find(o=>o.val===answers[q.key])?.sub).filter(Boolean);
          return {
            fitTag:"A starting point",
            title:preferred.title, planB:backup.title,
            reasoning:"Start with the route you picked, then compare it against your priority. " + notes[3],
            alert:notes[2],
            opens:[preferred.matrix[1],notes[0]], closes:[preferred.matrix[2]],
            next30:notes[1]+" "+preferred.first,
            parentScript:"I want to compare "+preferred.title+" with "+backup.title+" and decide after I've checked requirements and tried a sample task.",
            url:d.cta[1]
          };
        }
      },
      compare:{
        eyebrow:"02 / 04 · OPTIONS",heading:d.compare,
        subcopy:"Pick two cards to compare directly, or open the full matrix. Descriptions are starting points, not eligibility decisions.",
        matrixCols:["Who might explore it","Starting points","What to verify","First step"],cards,
        tieBreaker:(a,b)=>"Pick one thing to verify for "+a.title+" and one for "+b.title+" before choosing."
      },
      myths:{eyebrow:"03 / 04 · REALITY CHECK",heading:"What’s true, and what’s not?",items:d.myths.map(([myth,fact])=>({myth,fact}))},
      faqs:d.faq.map(([q,a])=>({q,a})),
      nextStrip:{
        text:"Keep exploring on Scholyn:",
        links:[...d.next.map(([label,url])=>({label,url,isModal:false})),{label:"Full assessment",url:links.assessment,isModal:true}]
      }
    };
  }

  window.ScholynGuidanceStages = Object.fromEntries(Object.entries(definitions).map(([id,stage])=>[id,makeStage(id,stage)]));
})();
