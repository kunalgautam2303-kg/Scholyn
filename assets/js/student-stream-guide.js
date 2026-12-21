(function () {
      "use strict";
      const root = document.getElementById("streamWorkspace");
      function openGuide(session) {
        if (!session?.uid || !root.hidden) return;
        root.hidden = false;
        initialize();
      }
      window.addEventListener("scholyn-auth-ready", event => openGuide(event.detail?.session));
      openGuide(window.ScholynVerifiedSession);

      function initialize() {
      const STAGE_DATA = {
        /* =========================================================
           STAGE 1: CLASS 9-10 (5-FACTOR COUNSELLOR STREAM SESSION)
        ========================================================= */
        secondary: {
          id: 'secondary',
          shortLabel: 'Class 9–10',
          angle: -35,
          jumpLabels: ['01 Counsellor Helper', '02 Compare Streams', '03 Myths vs Facts', '04 Class 9–10 Q&A'],
          sec1Eyebrow: '01 / 04 · CLASS 9–10 COUNSELLOR SESSION',
          sec1Heading: 'Find your best Class 11 stream & subjects',
          sec1Subcopy: 'Answer 5 quick questions a real career counsellor asks—covering your natural subjects, Maths comfort, learning style, exam stamina, and family goals—to get Plan A, Plan B, and a parent brief.',
          ctaText: 'Check Subject Pathways →',
          ctaUrl: '../pathways/#subjects',
          checklistTitle: '3 Zero-Regret Rules Before You Lock Your Stream (Tick as you check)',
          steps: [
            { id: 's9-1', title: 'Separate marks from interest', desc: 'Pick subjects you can study for 2 hrs without draining out—not just tuition marks.' },
            { id: 's9-2', title: 'Check the "Maths Gate" first', desc: 'Core Maths vs. Applied Maths vs. No Maths decides more degrees than stream names.' },
            { id: 's9-3', title: 'Pick a smart 5th subject', desc: 'Use CS, Economics, Psychology, or Legal Studies to test a career or boost your board %.' }
          ],
          watchOut: 'Never pick Science just because you scored 90%+ in Class 10, and never drop Maths casually without checking if your target degrees (Engineering, DU Eco Hons, B.Sc. CS) require it.',
          dimensions: ['Subject Pull', 'Maths Gate', 'Work Style', 'Exam Stamina', 'Family Priority'],
          finder: {
            questions: [
              {
                key: 'q1',
                tag: 'Subject Pull',
                label: 'Which school subjects feel most natural to you?',
                options: [
                  { val: 'pcm', title: 'Maths, Physics & Computers', sub: 'Solving puzzles, coding, how things work' },
                  { val: 'pcb', title: 'Biology & Chemistry', sub: 'Human body, health, nature, labs' },
                  { val: 'com', title: 'Numbers, Money & Business', sub: 'Markets, finance, organizing, startups' },
                  { val: 'hum', title: 'English, Social Studies & Art', sub: 'Debating, law, design, people, history' }
                ]
              },
              {
                key: 'q2',
                tag: 'Maths Gate',
                label: 'How comfortable are you taking Maths in Class 11–12?',
                options: [
                  { val: 'core', title: 'Ready for Core Maths', sub: 'Can handle calculus & algebra' },
                  { val: 'applied', title: 'Prefer Applied Maths', sub: 'Stats, finance & practical maths' },
                  { val: 'none', title: 'Want to drop Maths', sub: 'Perform much better without it' }
                ]
              },
              {
                key: 'q3',
                tag: 'Work Style',
                label: 'How do you enjoy solving problems in daily life?',
                options: [
                  { val: 'build', title: 'Building & Tech Systems', sub: 'Code, machines, logical formulas' },
                  { val: 'care', title: 'Helping People & Research', sub: 'Healthcare, psychology, lab discovery' },
                  { val: 'lead', title: 'Leading, Selling & Strategy', sub: 'Managing teams, money, decisions' },
                  { val: 'create', title: 'Writing, Designing & Arguing', sub: 'Visuals, law, policy, storytelling' }
                ]
              },
              {
                key: 'q4',
                tag: 'Exam Stamina',
                label: 'How do you handle intense competitive exams (JEE / NEET)?',
                options: [
                  { val: 'high', title: 'Bring on the challenge', sub: 'Okay with 4–6 hrs/day focused prep' },
                  { val: 'moderate', title: 'Prefer balanced competition', sub: 'CUET, CLAT, IPMAT, Design + boards' },
                  { val: 'practical', title: 'Prefer skills & projects', sub: 'Less rat-race, more real-world output' }
                ]
              },
              {
                key: 'q5',
                tag: 'Family Priority',
                label: 'What matters most to you & your parents for college?',
                options: [
                  { val: 'govt', title: 'Top Govt Seat / High ROI', sub: 'IIT, AIIMS, DU, NLU, IIM — low debt' },
                  { val: 'open', title: 'Keep maximum doors open', sub: 'Still exploring exact career' },
                  { val: 'fast', title: 'Faster 3–4 yr career start', sub: 'Prefer not to study 7–9 years (like MBBS+MD)' }
                ]
              }
            ],
            evaluate: (ans) => {
              const { q1, q2, q3, q4, q5 } = ans;
              let planA, planB, fifthSubject, reasoning, alert = null, opens, closes, next30, parentScript, fitTag = 'High Fit · Counsellor Verified';

              // Catch classic real-world mismatches like a real counsellor!
              if (q1 === 'pcm' && q2 === 'none') {
                alert = 'Counsellor Mismatch Check: You enjoy tech/science but want to drop Maths. Without Maths, B.Tech Engineering closes—so we are steering you toward UI/UX Design, BCA, or Product tracks where Maths is optional.';
                fitTag = 'Recalibrated Fit · Smart Pivot';
              } else if (q1 === 'pcb' && (q5 === 'fast' || q4 === 'practical')) {
                alert = 'Counsellor Reality Check: MBBS + PG takes 8–9 years with intense NEET competition. Since you prefer a faster or more practical runway, consider Biotech, Psychology, Pharmacy, or Allied Health alongside NEET.';
                fitTag = 'Balanced Fit · Watch Timeline';
              } else if (q1 === 'com' && q2 === 'none' && q5 === 'govt') {
                alert = 'Counsellor Tip: Dropping Maths closes DU Economics (Hons) and BMS/BFIA. If you can handle Applied Maths, keeping it unlocks much stronger government commerce & management seats.';
              }

              if (q1 === 'pcm' && q2 === 'core') {
                fifthSubject = q3 === 'lead' ? 'Economics' : q3 === 'create' ? 'Fine Arts / Engineering Graphics' : 'Computer Science';
                planA = `Science (PCM) + ${fifthSubject}`;
                planB = q4 === 'high' ? 'State CETs + CUET (B.Sc. CS / Eco) + IPMAT' : 'CUET UG (DU Eco/CS) + UCEED (IIT Design) + IPMAT';
                reasoning = `Your comfort with Core Maths and ${q3 === 'build' ? 'building systems' : 'analytical problem-solving'} makes PCM your highest-leverage choice. ${q4 === 'high' ? 'With strong exam stamina, JEE Main/Adv + BITSAT is a realistic primary track.' : 'Even without extreme JEE coaching burnout, PCM unlocks IIT Design (UCEED), DU Economics, and Data Science.'}`;
                opens = ['B.Tech Engineering, AI, Data Science & Architecture', 'IIT/NID Product Design (UCEED) & Aviation', 'All Commerce, Economics, IIM IPM & Law routes stay open'];
                closes = ['MBBS / Medical sciences (require Biology)'];
                next30 = 'Check if your school offers Computer Science or Economics as your 5th subject, and review Class 11 NCERT Maths & Physics chapters 1–2.';
                parentScript = '“PCM with ' + fifthSubject + ' keeps Engineering, Data Science, Economics, Design, and IIM Management all open so we don’t lock into one narrow lane too early.”';
              } else if (q1 === 'pcb') {
                fifthSubject = q3 === 'create' ? 'Psychology' : q2 === 'core' ? 'Biotechnology (avoid PCMB unless top in both)' : 'Psychology / Biotechnology';
                planA = `Science (PCB) + ${fifthSubject}`;
                planB = 'CUET UG (Biotech / Psychology / Life Sciences) + IISER (IAT) + CLAT';
                reasoning = `Your pull toward Biology & Chemistry fits healthcare and life sciences naturally. ${q4 === 'high' && q5 !== 'fast' ? 'With strong exam stamina, targeting NEET UG while keeping CUET as a backup gives you maximum safety.' : 'Pairing PCB with Psychology or Biotech gives you strong 3–4 year degrees without depending solely on NEET cutoffs.'}`;
                opens = ['MBBS, BDS, AYUSH & Nursing via NEET UG', 'Biotechnology, Genetics, Pharmacy & Nutrition (CUET / IISER)', 'Clinical Psychology, Law (CLAT) & Design'];
                closes = ['B.Tech Engineering & B.Sc. Computer Science (without Maths)'];
                next30 = 'Decide honestly between MBBS (long 8–9 yr medical path) vs. 3–4 yr Life Sciences/Psychology, and pick Psychology or Biotech as your 5th subject.';
                parentScript = '“I want to take PCB with ' + fifthSubject + ' so we can prepare for NEET/Life Sciences with a strong CUET backup—and avoid overloading with PCMB.”';
              } else if (q1 === 'com' || (q1 === 'pcm' && q2 !== 'core')) {
                const mathsLabel = q2 === 'none' ? 'Without Maths' : q2 === 'core' ? 'Core Maths' : 'Applied Maths';
                fifthSubject = q2 === 'none' ? (q3 === 'create' ? 'Legal Studies / Entrepreneurship' : 'Informatics Practices / Entrepreneurship') : mathsLabel;
                planA = q2 === 'none' ? `Commerce (Accounts, BST, Eco) + ${fifthSubject}` : `Commerce + ${mathsLabel}`;
                planB = q2 === 'none' ? 'CLAT (BBA LL.B. at NLUs) + CA / CS Foundation' : 'IPMAT (5-Yr IIM) + CUET (DU Eco/BMS) + CA / CFA';
                reasoning = `Your interest in business/numbers combined with ${q2 === 'none' ? 'avoiding heavy calculus' : 'practical/core maths comfort'} makes Commerce your sharpest high-ROI path. ${q4 === 'practical' ? 'It also leaves room for real-world financial skills, internships, and entrepreneurship.' : 'It gives you direct access to India’s top government commerce, IIM IPM, and CA routes.'}`;
                opens = q2 === 'none'
                  ? ['CA / CS / CMA & B.Com (Hons)', 'BBA, Digital Marketing, Brand & Startups', 'Corporate Law (CLAT — 5-Yr BBA LL.B.)']
                  : ['DU SRCC / Economics (Hons) / BMS / BFIA via CUET', 'IIM 5-Year Integrated Management (IPMAT) & CA / CFA', 'FinTech, Business Analytics & Corporate Law'];
                closes = q2 === 'none' ? ['DU Economics (Hons) & BMS/BFIA (require Maths)', 'Engineering & Medicine'] : ['Engineering & Medicine (require Physics/Chem/Bio)'];
                next30 = 'Confirm whether your school offers Applied Maths (CBSE 241) or Core Maths, and explore 3 careers: Chartered Accountancy, Finance/Economics, and IIM IPM.';
                parentScript = '“Commerce with ' + fifthSubject + ' is one of India’s highest-ROI streams—it opens top DU colleges, IIM 5-year IPM, CA, and Corporate Law without Science burnout.”';
              } else {
                fifthSubject = q2 !== 'none' ? 'Economics + Applied/Core Maths' : q3 === 'care' ? 'Psychology' : 'Legal Studies / Fine Arts';
                planA = `Humanities (Pol Sci, History, English) + ${fifthSubject}`;
                planB = 'CUET UG (DU Liberal Arts / Journalism / Eco) + UCEED/NID Design';
                reasoning = `Your strength in communication, people, and ${q3 === 'create' ? 'creative/legal thinking' : 'society & strategy'} shines brightest in Humanities. ${q4 === 'moderate' || q4 === 'practical' ? 'The balanced board workload lets you prepare seriously for CLAT, Design (NID/UCEED), or CUET from Class 11.' : 'You can pair high board percentages with top national law, policy, or civil services preparation.'}`;
                opens = ['National Law Universities (CLAT / AILET)', 'Product & Communication Design (NID / UCEED / NIFT)', 'Public Policy, Journalism, Psychology, UPSC' + (q2 !== 'none' ? ' & Economics (Hons)' : '')];
                closes = ['Engineering & Medical sciences'];
                next30 = 'Pick 1 career-aligned elective (Legal Studies, Psychology, Economics, or Fine Arts) and try one past paper of CLAT or NID just to feel the vibe.';
                parentScript = '“Humanities gives me the strongest runway for top national colleges like NLUs (CLAT), IIT/NID Design, DU, and UPSC—where Humanities students consistently top the rankings.”';
              }

              return {
                fitTag,
                title: planA,
                planB,
                reasoning,
                alert,
                opens,
                closes,
                next30,
                parentScript,
                url: '../pathways/#subjects'
              };
            }
          },
          compare: {
            eyebrow: '02 / 04 · COMPARE STREAMS',
            heading: 'Compare the 4 Indian Class 11 streams side by side',
            subcopy: 'Click "+ Save" on any stream to add it to your Family Brief.',
            cards: [
              { id: 'cmp-pcm', tag: 'Science · Maths', title: 'PCM (Physics, Chem, Maths)', bestFor: 'Students who enjoy logic, problem-solving, tech, or want maximum options open.', points: ['Unlocks: B.Tech, Architecture, Data Science + Commerce/Law/Arts later', 'Workload: High (daily practice needed)', 'Smart 5th Subject: Computer Science or Economics'] },
              { id: 'cmp-pcb', tag: 'Science · Bio', title: 'PCB (Physics, Chem, Bio)', bestFor: 'Students drawn to medicine, healthcare, human biology, biotech, or psychology.', points: ['Unlocks: MBBS, BDS, Biotech, Pharmacy, Psychology, Law', 'Workload: High (conceptual depth + NEET prep)', 'Smart 5th Subject: Psychology or Biotechnology'] },
              { id: 'cmp-com', tag: 'Business & Finance', title: 'Commerce (± Maths)', bestFor: 'Students interested in money, companies, markets, CA, startups, or management.', points: ['Unlocks: CA/CS, B.Com, BBA/BMS, IIM IPM, Finance, Economics (with Maths)', 'Workload: Moderate to High', 'Smart 5th Subject: Applied/Core Maths or Entrepreneurship'] },
              { id: 'cmp-hum', tag: 'People, Law & Design', title: 'Humanities / Arts', bestFor: 'Students strong in communication, critical thinking, creativity, society, or law.', points: ['Unlocks: Law (NLUs), Design (NID/UCEED), UPSC, Psychology, Media', 'Workload: Balanced (great time for CLAT/CUET/Design)', 'Smart 5th Subject: Economics, Psychology, or Legal Studies'] }
            ]
          },
          myths: {
            eyebrow: '03 / 04 · CLASS 9–10 REALITY CHECK',
            heading: '3 stream-selection myths you should ignore',
            items: [
              { myth: '“I scored 92% in Class 10, so I must take Science or I’m wasting my marks.”', fact: 'Class 10 Science is introductory. Class 11–12 Physics & Chemistry jump sharply in depth. High scorers thrive in Commerce + Maths or Humanities + Law/Design when it fits their strengths.' },
              { myth: '“Taking PCMB (both Maths and Biology) is the safest choice.”', fact: 'For most students, PCMB splits focus and lowers both board percentage and entrance rank. Pick either PCM or PCB unless you genuinely love and excel at both.' },
              { myth: '“Humanities and Commerce have fewer high-paying careers than Science.”', fact: 'Corporate Lawyers (NLUs), Chartered Accountants, Investment Bankers, Product Designers (IIT/NID), and IIM Managers earn at par with—or higher than—most engineering graduates.' }
            ]
          },
          faqs: [
            { q: 'I don’t know what career I want yet. How do I still pick a safe Class 11 stream?', a: 'Pick the stream that matches your 2 strongest subjects AND keeps your biggest doors open. PCM keeps tech + business + law open; Commerce + Maths keeps finance + economics + management + law open. You do not need a final job title in Class 10.' },
            { q: 'What actually happens if I drop Maths after Class 10?', a: 'You cannot apply for B.Tech Engineering, Architecture, B.Sc. Computer Science/Physics/Maths, DU B.A. Economics (Hons), or DU BMS/BFIA. However, Medicine (NEET), Law (CLAT), Design (NID/NIFT), B.Com, BBA, CA, Psychology, and Journalism remain completely open.' },
            { q: 'What is the real difference between Core Maths and Applied Maths (CBSE)?', a: 'Core Maths includes heavy calculus, 3D geometry, and trigonometry needed for Engineering (JEE) and pure Sciences. Applied Maths replaces those with financial maths, statistics, and data interpretation—ideal for Commerce, BBA, CA, and CUET/IPMAT.' },
            { q: 'How do I talk to my parents if they want Science and I want Commerce or Humanities?', a: 'Show them a structured plan instead of just saying "I don’t like Science." Save your counsellor report into My Plan and show them: (1) the exact national exam (CLAT, IPMAT, CUET, UCEED), (2) top government colleges (NLUs, IIMs, SRCC, IIT Design), and (3) real career paths.' },
            { q: 'Should I start JEE or NEET coaching in Class 9 or 10?', a: 'Not mandatory. In Class 9–10, strong NCERT Maths/Science fundamentals, reading speed, and genuine curiosity matter far more than intense coaching. Early burnout in Class 10 often hurts performance in Class 12.' },
            { q: 'Does my board (CBSE vs ICSE vs State Board) affect college admissions after Class 12?', a: 'No. National exams (JEE, NEET, CUET, CLAT, IPMAT) are open to all recognized boards equally. CBSE aligns closely with NCERT, which is the base textbook for JEE, NEET, and CUET.' }
          ],
          nextStrip: {
            text: 'Want to check exact university subject eligibility or browse real Indian careers?',
            links: [
              { label: 'Subject Pathways ↗', url: '../pathways/#subjects', isModal: false },
              { label: 'Explore Careers ↗', url: '../discover/?type=Career', isModal: false },
              { label: 'Full Assessment ↗', url: '../assessment/index.html', isModal: true }
            ]
          }
        },

        /* =========================================================
           STAGE 2: CLASS 11-12 (5-FACTOR EXAM & BOARD COUNSELLOR)
        ========================================================= */
        senior: {
          id: 'senior',
          shortLabel: 'Class 11–12',
          angle: 18,
          jumpLabels: ['01 Exam Counsellor', '02 Compare Exams', '03 Myths vs Facts', '04 Class 11–12 Q&A'],
          sec1Eyebrow: '01 / 04 · CLASS 11–12 COUNSELLOR SESSION',
          sec1Heading: 'Build your 1 Primary + 2 Backup exam stack',
          sec1Subcopy: 'Answer 5 diagnostic questions about your stream, board standing, daily study hours, and college goals to get a realistic exam plan—without burnout or missed deadlines.',
          ctaText: 'Explore Careers & Rules →',
          ctaUrl: '../discover/?type=Career',
          checklistTitle: '3 Class 11–12 Must-Do Rules (Tick as you complete)',
          steps: [
            { id: 's11-1', title: 'Lock 1 Primary + 2 Backups', desc: 'Pick exams with overlapping syllabi so your NCERT prep multiplies across all three.' },
            { id: 's11-2', title: 'Protect 75% Board + CUET rules', desc: 'For DU via CUET, only choose Class 12 board subjects; for IIT/NIT, protect 75% boards.' },
            { id: 's11-3', title: 'Track forms from October', desc: 'CLAT (Dec), JEE Session 1 (Jan), and NID/UCEED (Jan) close months before boards.' }
          ],
          watchOut: 'CLAT (Law) happens in December of Class 12—before your board exams! Waiting until March means missing top national seats.',
          dimensions: ['Current Stream', 'Board Health', 'Prep Stage', 'Target Outcome', 'Backup Style'],
          finder: {
            questions: [
              {
                key: 'q1',
                tag: 'Current Stream',
                label: 'Which stream are you currently studying in Class 11–12?',
                options: [
                  { val: 'pcm', title: 'Science (PCM)', sub: 'Physics, Chemistry, Maths' },
                  { val: 'pcb', title: 'Science (PCB)', sub: 'Physics, Chemistry, Biology' },
                  { val: 'com', title: 'Commerce', sub: 'With or without Maths' },
                  { val: 'hum', title: 'Humanities / Arts', sub: 'Social sciences, languages, arts' }
                ]
              },
              {
                key: 'q2',
                tag: 'Board Health',
                label: 'Where do your school / pre-board marks currently stand?',
                options: [
                  { val: '85plus', title: '85%+ (Strong)', sub: 'NCERT basics are solid' },
                  { val: '70to85', title: '70%–85% (Steady)', sub: 'Need to guard 75%+ carefully' },
                  { val: 'below70', title: 'Below 70% (Needs rescue)', sub: 'Boards feel shaky right now' }
                ]
              },
              {
                key: 'q3',
                tag: 'Prep Stage',
                label: 'How consistent is your entrance exam preparation right now?',
                options: [
                  { val: 'strong', title: 'Regular mocks & revision', sub: '3–5 hrs/day focused self-study' },
                  { val: 'mid', title: 'On & off / juggling school', sub: '1–2 hrs/day beyond school' },
                  { val: 'late', title: 'Just starting / overwhelmed', sub: 'Need the smartest high-yield plan' }
                ]
              },
              {
                key: 'q4',
                tag: 'Target Outcome',
                label: 'What type of college outcome do you want most?',
                options: [
                  { val: 'govt', title: 'Top Govt Institute', sub: 'IIT, NIT, AIIMS, DU, NLU, IIM' },
                  { val: 'private', title: 'Top Private / Hybrid', sub: 'BITS, Ashoka, NMIMS, Christ, VIT' },
                  { val: 'creative', title: 'Law / Design / Pivot', sub: 'CLAT, NID, UCEED, Liberal Arts' }
                ]
              },
              {
                key: 'q5',
                tag: 'Backup Style',
                label: 'How do you feel about taking a drop year if needed?',
                options: [
                  { val: 'nodrop', title: 'No drop year — want a seat now', sub: 'Need strong backups this year' },
                  { val: 'open', title: 'Open to 1 drop only if close', sub: 'Aiming high first' }
                ]
              }
            ],
            evaluate: (ans) => {
              const { q1, q2, q3, q4, q5 } = ans;
              let alert = null, fitTag = 'High Fit · Counsellor Plan';

              if (q2 === 'below70' && q1 === 'pcm' && q4 === 'govt') {
                alert = 'Counsellor Priority Alert: IITs/NITs/IIITs enforce a 75% Class 12 board criteria. Pause advanced JEE problems for 4 weeks and lock NCERT board chapters first so you don’t lose eligibility!';
                fitTag = 'Board-First Recalibration';
              } else if (q3 === 'late' && q5 === 'nodrop') {
                alert = 'Counsellor Smart Pivot: Starting late with a No-Drop rule means you should prioritize high-yield NCERT exams (CUET UG, State CETs, or Aptitude tests) instead of chasing low-probability extreme cutoffs.';
              }

              if (q4 === 'creative') {
                return {
                  fitTag,
                  title: 'Law & Design Stack: CLAT / AILET or UCEED / NID',
                  planB: 'CUET UG (DU / Central Univs) + SLAT / NIFT / Private Liberal Arts',
                  reasoning: `Regardless of your ${q1.toUpperCase()} stream, Law and Design exams reward reading speed, logic, and visual thinking over rote syllabus size—making them ideal even if you are pivoting in Class 12.`,
                  alert,
                  opens: ['Top National Law Universities (5-Yr BA/BBA LL.B.)', 'IIT B.Des (UCEED) & NID Design programmes', 'Strong CUET backup across Central Universities'],
                  closes: ['Missing Oct–Nov registration windows (CLAT & NID/UCEED happen before boards!)'],
                  next30: 'Take 1 timed past paper of CLAT or UCEED this weekend to benchmark your natural score, and mark the exact application deadline.',
                  parentScript: '“Law (CLAT) and Design (IIT UCEED/NID) are national-level government pathways open to all streams—and we’re pairing them with CUET as a safe backup.”',
                  url: '../discover/?type=Career'
                };
              }
              if (q1 === 'pcm') {
                return {
                  fitTag,
                  title: q3 === 'late' || q2 === 'below70' ? 'High-Yield PCM Stack: Boards + State CET + CUET UG' : 'Core PCM Stack: JEE Main + BITSAT / State CET + CUET',
                  planB: q5 === 'nodrop' ? 'VITEEE / MET / COMEDK + CUET (B.Sc. CS / Economics)' : 'JEE Main Apr Attempt + State CET + BITSAT',
                  reasoning: `With ${q2 === 'below70' ? 'boards needing immediate protection' : 'NCERT as your shared base'}, focusing on high-weightage Physics & Chemistry chapters lifts both your board % and entrance percentile simultaneously.`,
                  alert,
                  opens: ['IITs / NITs / IIITs (with 75%+ boards)', 'Top State Govt Engineering Colleges (MHT-CET, KCET, WBJEE)', 'DU B.Sc. CS, Maths & Economics via CUET'],
                  closes: ['Ignoring Class 12 boards below 75% (blocks JoSAA NIT/IIT seats)'],
                  next30: 'Lock your top 15 high-weightage NCERT chapters in Physics & Chemistry, and take 1 full-length timed mock every Sunday with a 2-hour mistake log.',
                  parentScript: '“We are focusing on 1 primary exam + 2 overlapping backups (State CET & CUET) while protecting the 75% board rule—no scattered coaching overload.”',
                  url: '../discover/?type=Course'
                };
              }
              if (q1 === 'pcb') {
                return {
                  fitTag,
                  title: 'Medical & Life Sciences: NEET UG + CUET UG + IISER (IAT)',
                  planB: 'CUET UG (Biotech / Psychology / Microbiology) + AIIMS Paramedical / Pharmacy',
                  reasoning: `Because NEET UG has intense single-attempt cutoff pressure, pairing line-by-line NCERT Biology prep with CUET UG ensures you have prestigious Central University seats ready even without a drop year.`,
                  alert,
                  opens: ['MBBS, BDS, AYUSH & Nursing via NEET UG', 'DU / BHU Life Sciences, Biotech & Psychology via CUET', '5-Year BS-MS Research at IISERs via IAT'],
                  closes: ['Relying on NEET alone with zero backup if cutoffs spike'],
                  next30: 'Audit NCERT Class 11 & 12 Biology line-by-line, and list 3 non-MBBS CUET backup courses you’d genuinely enjoy.',
                  parentScript: '“We are giving NEET our full NCERT focus while keeping CUET Life Sciences and IISER as smart government backups so there is zero panic in June.”',
                  url: '../discover/?type=Course'
                };
              }
              return {
                fitTag,
                title: 'Commerce & Humanities: CUET UG + IPMAT + CLAT',
                planB: 'NPAT (NMIMS) / SET (Symbiosis) / Christ Univ + State Merit',
                reasoning: `Your Class 12 NCERT preparation directly powers CUET UG domain papers. Adding 45–60 mins daily of Quantitative Aptitude + Reading Comprehension unlocks 5-year IIM IPM and top private management colleges.`,
                alert,
                opens: ['DU Top Colleges (SRCC, St. Stephen’s, Hindu, LSR) via CUET', '5-Year Integrated BBA+MBA at IIM Indore / Rohtak / Ranchi', 'Top Law & Private Business Schools'],
                closes: ['Picking CUET domain subjects you did not study in Class 12 (DU rejects unstudied domains)'],
                next30: 'Verify your exact CUET subject combination against DU’s CSAS eligibility rules, and start 30 mins/day of Reading Comprehension + Quant.',
                parentScript: '“My Class 12 NCERT prep directly covers CUET for Delhi University, and adding aptitude prep unlocks IIM 5-year IPM and NLUs at the same time.”',
                url: '../discover/?type=Course'
              };
            }
          },
          compare: {
            eyebrow: '02 / 04 · COMPARE EXAMS',
            heading: 'Compare major Indian entrance exams at a glance',
            subcopy: 'Save the exams that fit your stream into My Plan.',
            cards: [
              { id: 'cmp-jee', tag: 'PCM Only', title: 'JEE Main & Advanced', bestFor: 'B.Tech at IITs, NITs, IIITs, and top state engineering colleges.', points: ['Timing: Jan & Apr (Main), May (Adv)', 'Core Prep: NCERT + Problem Speed in PCM', 'Key Rule: 75% Class 12 board criteria for IIT/NIT'] },
              { id: 'cmp-neet', tag: 'PCB Only', title: 'NEET UG', bestFor: 'MBBS, BDS, AYUSH, and B.Sc. Nursing across govt & private colleges.', points: ['Timing: Typically May (single attempt/year)', 'Core Prep: 100% NCERT Biology + Chem + Physics', 'Key Rule: High cutoff competition; keep CUET backup'] },
              { id: 'cmp-cuet', tag: 'All Streams', title: 'CUET UG', bestFor: 'DU (SRCC, St. Stephen’s, Hindu), BHU, JNU, and 250+ universities.', points: ['Timing: Typically May–June', 'Core Prep: Class 12 NCERT Domains + English + GT', 'Key Rule: Take only Class 12 board subjects for DU'] },
              { id: 'cmp-clat-ipm', tag: 'All Streams', title: 'CLAT & IPMAT', bestFor: '5-year Integrated Law (NLUs) and 5-year IIM Management (IPM).', points: ['Timing: CLAT in Dec (Class 12!); IPMAT in May', 'Core Prep: Reading, Legal/Logical Reasoning, Quant', 'Key Rule: Open to Science, Commerce & Arts equally'] }
            ]
          },
          myths: {
            eyebrow: '03 / 04 · CLASS 11–12 REALITY CHECK',
            heading: '3 Class 11–12 mistakes that cost students a year',
            items: [
              { myth: '“Class 12 board marks don’t matter anymore because of entrance exams.”', fact: 'IITs/NITs enforce the 75% board rule, IIMs weigh Class 10 & 12 scores heavily later, and many private/state universities admit directly on board percentage.' },
              { myth: '“I will finish boards in March and then fill entrance exam forms.”', fact: 'By March, registration for CLAT, JEE Session 1, NID, UCEED, and several private universities is already closed. Track forms from October.' },
              { myth: '“Writing 10 different entrance exams automatically improves my odds.”', fact: 'Scattered prep lowers every score. Mastering 1 primary syllabus + 2 overlapping backups beats writing 10 unrelated exams.' }
            ]
          },
          faqs: [
            { q: 'How do I balance Class 12 Boards with JEE, NEET, or CUET prep?', a: 'Use NCERT as your shared backbone. Solve subjective board derivations on weekdays and timed MCQ tests on weekends. From January onward, shift 60% focus to boards if your pre-board score is below 80%.' },
            { q: 'Can I appear in CUET UG subjects that I did not study in Class 12?', a: 'Delhi University (CSAS) strictly mandates appearing in CUET only in subjects you passed in Class 12. Always check the target university’s bulletin before selecting CUET papers.' },
            { q: 'What if I am in Class 12 Science and realized I don’t want Engineering or Medicine?', a: 'You are not trapped! Science students can apply for CUET (Economics, B.Com, Psychology), CLAT (Law), IPMAT (IIM Management), and UCEED/NID (Design) right after Class 12 without losing a year.' },
            { q: 'How many mock tests should I take before the actual entrance exam?', a: 'Aim for 15–20 full-length timed mock tests in the final 3 months, and spend 2 hours analyzing mistakes after every mock—that is where rank jumps happen.' },
            { q: 'Should I take a dummy school in Class 11–12 for coaching?', a: 'Only if you have strong self-discipline and a proven routine. Many students lose structure and sleep in dummy schools, and CBSE has tightened attendance compliance.' },
            { q: 'When should parents start checking college fees and shortlisting backups?', a: 'Between October and January of Class 12—before exam stress peaks. Shortlist 3 dream, 3 realistic, and 2 safe colleges using official university fee pages.' }
          ],
          nextStrip: {
            text: 'Explore verified careers, undergraduate courses, or take the full psychometric profile:',
            links: [
              { label: 'Careers Library ↗', url: '../discover/?type=Career', isModal: false },
              { label: 'Courses Library ↗', url: '../discover/?type=Course', isModal: false },
              { label: 'Full Assessment ↗', url: '../assessment/index.html', isModal: true }
            ]
          }
        },

        /* =========================================================
           STAGE 3: AFTER CLASS 12 (5-FACTOR COUNSELLING & DROP)
        ========================================================= */
        graduate: {
          id: 'graduate',
          shortLabel: 'After Class 12',
          angle: 72,
          jumpLabels: ['01 Seat Counsellor', '02 Compare Routes', '03 Myths vs Facts', '04 After-12th Q&A'],
          sec1Eyebrow: '01 / 04 · AFTER CLASS 12 COUNSELLOR SESSION',
          sec1Heading: 'Should you freeze, upgrade, or take a drop?',
          sec1Subcopy: 'Answer 5 practical questions about your score, course vs. brand preference, budget, and drop readiness to get a clear, financially smart admission verdict.',
          ctaText: 'Compare Courses & Routes →',
          ctaUrl: '../discover/?type=Course',
          checklistTitle: '3 Counselling Rules Before You Pay Any Fee (Tick as you check)',
          steps: [
            { id: 's12-1', title: 'Order preferences by true desire', desc: 'List Dream (20%), Realistic (50%), Safe (30%)—never rank a lower college above your dream.' },
            { id: 's12-2', title: 'Verify 3–5 yr official total cost', desc: 'Check tuition + hostel on the official university website and confirm UGC/AICTE status.' },
            { id: 's12-3', title: 'Use Float/Slide & check refund dates', desc: 'Most upgrades happen in Round 2/3, CSAB, or DU Spot Rounds. Keep refund rules in writing.' }
          ],
          watchOut: 'Never pay a non-refundable private college seat-lock fee in panic before checking Round 2/3 cutoffs of JoSAA, DU CSAS, or State CET counselling.',
          dimensions: ['Result Band', 'Brand vs Course', 'Family Budget', 'Drop Readiness', 'Location'],
          finder: {
            questions: [
              {
                key: 'q1',
                tag: 'Result Band',
                label: 'Where do your exam / board results stand right now?',
                options: [
                  { val: 'good', title: 'Strong rank / score', sub: 'Getting solid govt or top private options' },
                  { val: 'border', title: 'Borderline / mixed', sub: 'Good college + lower branch OR vice versa' },
                  { val: 'missed', title: 'Missed my target completely', sub: 'Thinking about a drop year or pivoting' }
                ]
              },
              {
                key: 'q2',
                tag: 'Brand vs Course',
                label: 'If forced to choose, what matters more to you?',
                options: [
                  { val: 'brand', title: 'Top College Brand & Peers', sub: 'Strong alumni, exposure, campus life' },
                  { val: 'course', title: 'Exact Branch / Course I Love', sub: 'CS, Finance, Law, Design' },
                  { val: 'roi', title: 'Low Fee & Zero Loan', sub: 'High return on investment' }
                ]
              },
              {
                key: 'q3',
                tag: 'Family Budget',
                label: 'What is your family’s comfortable total degree budget (3–4 yrs)?',
                options: [
                  { val: 'low', title: 'Govt / Low-Fee Priority', sub: 'Want minimal debt & scholarships' },
                  { val: 'mid', title: 'Moderate with good ROI', sub: 'Okay with reputed private if worth it' },
                  { val: 'flex', title: 'Flexible for top quality', sub: 'Prioritizing best campus & exposure' }
                ]
              },
              {
                key: 'q4',
                tag: 'Drop Readiness',
                label: 'Honestly—how do you feel about taking a full drop year?',
                options: [
                  { val: 'nodrop', title: 'Do not want a drop year', sub: 'Ready to start college now' },
                  { val: 'maybe', title: 'Unsure — only if truly worth it', sub: 'Need an honest rule' },
                  { val: 'ready', title: '100% self-driven for 1 drop', sub: 'Know the exact gap I missed' }
                ]
              },
              {
                key: 'q5',
                tag: 'Location',
                label: 'Are you open to relocating to another city/state for a better seat?',
                options: [
                  { val: 'anywhere', title: 'Yes — anywhere in India', sub: 'Opens national & metro ecosystems' },
                  { val: 'homestate', title: 'Prefer home state / nearby', sub: 'Lower hostel cost & comfort' }
                ]
              }
            ],
            evaluate: (ans) => {
              const { q1, q2, q3, q4, q5 } = ans;
              let alert = null, fitTag = 'Counsellor Admission Verdict';

              if (q1 === 'missed' && q4 === 'ready' && q3 === 'low') {
                alert = 'Counsellor Guardrail: A 1-year drop is financially low-cost, but ONLY take it if you were close to the cutoff or had a clear disruption—and commit to weekly full mocks from Month 1.';
              } else if (q3 === 'low' && q2 === 'brand') {
                alert = 'Counsellor ROI Check: Avoid taking a ₹15–25L loan for a private brand tag when an accredited State/Central Govt seat + skill-stacking gives far better debt-free freedom.';
              }

              if (q1 === 'missed' && q4 === 'ready') {
                return {
                  fitTag: 'Conditional 1-Year Drop',
                  title: 'Structured 1-Year Drop (Strict 3-Guardrail Plan)',
                  planB: 'Next cycle: Fill Primary Exam + CUET UG + State CET so you never face a 2nd drop',
                  reasoning: `Because you are self-driven and know why you missed this attempt, 1 focused drop can pay off—provided you treat it like a disciplined 9-month job with weekly mocks.`,
                  alert,
                  opens: ['Shot at top Govt seats (IIT/NIT/AIIMS/DU/NLU) with low fees', 'Stronger fundamentals before entering college'],
                  closes: ['Taking a second drop casually (cap yourself strictly at 1 drop)'],
                  next30: 'Write down the exact 3 reasons you lost marks this year, build a 36-week syllabus + Sunday mock calendar, and share it with your parents.',
                  parentScript: '“I only want 1 structured drop year with weekly mock scorecards—and we will fill CUET and State CET backups next year too.”',
                  url: '../discover/?type=Course'
                };
              }
              if (q2 === 'roi' || q3 === 'low') {
                return {
                  fitTag: 'High-ROI Debt-Free Route',
                  title: `Govt / Accredited ${q5 === 'homestate' ? 'Home-State' : 'Central & State'} Seat + Skill Stacking`,
                  planB: 'Wait through CSAB / DU Spot / State Mop-up Rounds before locking any private backup',
                  reasoning: `Protecting your family from heavy undergraduate loans gives you massive career freedom. An accredited low-fee degree paired with internships and portfolios beats an overpriced average private campus.`,
                  alert,
                  opens: ['Zero or minimal education loan at graduation', 'Freedom to fund a top MBA/MS/certification later', 'Full eligibility for national scholarships & fee waivers'],
                  closes: ['Panic-locking an expensive private seat before final government counselling rounds'],
                  next30: 'Stay in Float/Upgrade through all counselling rounds and verify total 3–4 year official fees (tuition + hostel) on each college’s .ac.in/.edu.in website.',
                  parentScript: '“Choosing an accredited government or high-ROI seat keeps us debt-free, and we can invest a fraction of the saved fees into real career skills.”',
                  url: '../discover/?type=Course'
                };
              }
              if (q2 === 'course') {
                return {
                  fitTag: 'Branch-First Strategy',
                  title: 'Lock Your Preferred Course in an Accredited Campus',
                  planB: 'Use Float/Slide in counselling to upgrade campus quality without losing your branch',
                  reasoning: `Since you know the exact field you want to work in, choosing the right curriculum and internship ecosystem matters more than chasing an unrelated branch just for a campus tag.`,
                  alert,
                  opens: ['Higher CGPA & genuine motivation over 3–4 years', 'Direct alignment with internships, projects, and placements', 'Stronger profile for PG or off-campus roles'],
                  closes: ['Getting stuck in a branch you dislike for 4 years'],
                  next30: 'Check 10 LinkedIn profiles of recent graduates from the exact department (not just the college homepage) to verify real outcomes.',
                  parentScript: '“We are prioritizing the exact degree I want in a UGC/AICTE-verified campus after checking real alumni outcomes—not just billboard ads.”',
                  url: '../discover/?type=Course'
                };
              }
              return {
                fitTag: 'Brand & Peer-Group Upgrade',
                title: `Multi-Round Upgrade Strategy (${q5 === 'anywhere' ? 'All-India' : 'Home-State'} Counselling)`,
                planB: 'Keep 1 refundable safety seat ONLY with written UGC refund dates',
                reasoning: `With your ${q1 === 'good' ? 'strong score' : 'borderline rank'} and preference for campus exposure, staying in Float/Upgrade mode through later rounds typically unlocks significantly better peer groups and alumni networks.`,
                alert,
                opens: ['Stronger alumni network, clubs & campus placement reach', 'Option to take a Minor degree or build coding/finance skills on the side'],
                closes: ['Freezing in Round 1 out of anxiety when Round 2/3 upgrades are still open'],
                next30: 'Build your preference list strictly in order of true desire (never reverse-engineer cutoffs) and verify official refund cutoffs in writing.',
                parentScript: '“We will stay in Float mode through the official counselling rounds and only pay refundable deposits so we don’t miss a higher upgrade.”',
                url: '../discover/?type=Course'
              };
            }
          },
          compare: {
            eyebrow: '02 / 04 · COMPARE ADMISSION ROUTES',
            heading: 'Compare your 4 post-Class 12 admission routes',
            subcopy: 'Save the route that fits your scores and family budget.',
            cards: [
              { id: 'cmp-central', tag: 'Highest ROI', title: 'Central & National Govt', bestFor: 'IITs, NITs, AIIMS, DU, BHU, NLUs, IIM IPM.', points: ['Route: JEE, NEET, CUET, CLAT, IPMAT', 'Fee Profile: Low to Moderate + statutory waivers', 'Watch-Out: Strict preference order matters'] },
              { id: 'cmp-state', tag: 'Strong Value', title: 'State Govt Universities', bestFor: 'Home-state quota engineering, medical, commerce & law seats.', points: ['Route: State CETs (MHT-CET, KCET, WBJEE, REAP, etc.)', 'Fee Profile: Very affordable with state scholarships', 'Watch-Out: Check autonomous vs. affiliated syllabus'] },
              { id: 'cmp-private', tag: 'Modern & Flexible', title: 'Top Private Universities', bestFor: 'BITS, Ashoka, NMIMS, Christ, VIT, Manipal, Symbiosis.', points: ['Route: Dedicated tests, SAT, CUET, or merit', 'Fee Profile: Higher — verify total 3–5 yr cost + hostel', 'Watch-Out: Verify UGC/AICTE/NAAC & real median salary'] },
              { id: 'cmp-drop', tag: 'High Stakes', title: '1-Year Structured Drop', bestFor: 'Students who missed narrowly & have high self-discipline.', points: ['Route: Dedicated repeat attempt + backup exams', 'Fee Profile: Low direct cost, high discipline cost', 'Watch-Out: Only drop once; avoid unscheduled study'] }
            ]
          },
          myths: {
            eyebrow: '03 / 04 · AFTER CLASS 12 REALITY CHECK',
            heading: '3 admission myths that trap families in June–August',
            items: [
              { myth: '“A college’s ‘Highest Package ₹50 LPA’ billboard means everyone gets placed well.”', fact: 'Highest packages are often 1–2 off-campus outliers. Always look for the MEDIAN salary and % of students placed in your exact department.' },
              { myth: '“If I don’t get a Tier-1 college right after 12th, my career is over.”', fact: 'Thousands of top engineers, managers, lawyers, and founders come from Tier-2/3 colleges through internships, portfolios, GATE/CAT, and skills.' },
              { myth: '“Private colleges never refund fees if I get a government seat later.”', fact: 'UGC issues clear fee-refund rules every cycle. Keep written refund dates and receipts before paying any seat-lock deposit.' }
            ]
          },
          faqs: [
            { q: 'College Brand vs. Preferred Branch — how do I actually choose?', a: 'If you are sure about a specialized field (CS, Architecture, Law), pick the right branch in a good accredited college. If you are still exploring (consulting, management, product, UPSC), a top campus with strong peers and alumni often gives a bigger lift.' },
            { q: 'Should I take a drop year or join a decent college right now?', a: 'Drop ONLY if you genuinely want it yourself, were close to the cutoff or had a clear disruption, and can sustain 8–10 months of solo routine. Otherwise, joining college now and building skills or targeting PG exams later is healthier.' },
            { q: 'How do I check if a private university is genuinely legitimate?', a: 'Verify 4 things on official portals: UGC recognition (plus AICTE/BCI/NMC where relevant), NAAC grade / NIRF data, official fee PDF on their own .ac.in/.edu.in domain, and real alumni on LinkedIn.' },
            { q: 'What does Freeze, Float, and Slide mean in Indian counselling?', a: 'Freeze = lock your allotted seat and exit upgrades. Float = keep your seat safe while trying for higher preferences in OTHER colleges. Slide = stay in the same college but try to upgrade your branch.' },
            { q: 'Is a partial drop (joining college while re-preparing) a good idea?', a: 'It is tough because college attendance and exams take time. It works only if your college has relaxed attendance and you need a small score jump.' },
            { q: 'Should I take an education loan for an undergraduate private degree?', a: 'Practical thumb rule: avoid borrowing more than 1× to 1.5× of the realistic starting annual median salary of that exact course.' }
          ],
          nextStrip: {
            text: 'Compare courses, check alternative pathways, or take the full assessment:',
            links: [
              { label: 'Courses Library ↗', url: '../discover/?type=Course', isModal: false },
              { label: 'Pathways & Costs ↗', url: '../pathways/', isModal: false },
              { label: 'Full Assessment ↗', url: '../assessment/index.html', isModal: true }
            ]
          }
        },

        /* =========================================================
           STAGE 4: COLLEGE STUDENT (5-FACTOR CAREER ACCELERATOR)
        ========================================================= */
        college: {
          id: 'college',
          shortLabel: 'College Student',
          angle: 128,
          jumpLabels: ['01 Career Counsellor', '02 Compare Paths', '03 Myths vs Facts', '04 College Q&A'],
          sec1Eyebrow: '01 / 04 · COLLEGE CAREER COUNSELLOR SESSION',
          sec1Heading: 'Build your 90-day next-role plan',
          sec1Subcopy: 'Answer 5 honest questions about your college year, degree fit, goal, CGPA, and biggest gap to get a concrete 90-day placement, PG, or career-switch roadmap.',
          ctaText: 'Open Scholyn Skills →',
          ctaUrl: '../skills/?stage=18',
          checklistTitle: '3 College Execution Rules (Tick as you build)',
          steps: [
            { id: 'sc-1', title: 'Commit to 1 lane for 6 months', desc: 'Pick Tech/Data, Business/Finance, Design, or a PG exam instead of chasing 5 trends.' },
            { id: 'sc-2', title: 'Ship 2–3 proof-of-work projects', desc: 'Replace generic certificate screenshots with live GitHub repos, case studies, or portfolios.' },
            { id: 'sc-3', title: 'Land 1 real internship early', desc: 'Use alumni outreach and portfolio links to get hands-on experience before final year.' }
          ],
          watchOut: 'Waiting until final-year placement season to build your first project, resume, or aptitude prep leaves too little runway.',
          dimensions: ['College Year', 'Degree Fit', 'Main Goal', 'CGPA Band', 'Biggest Gap'],
          finder: {
            questions: [
              {
                key: 'q1',
                tag: 'College Year',
                label: 'Which stage of college are you in right now?',
                options: [
                  { val: 'early', title: '1st or 2nd Year', sub: 'Exploring lanes & building foundation' },
                  { val: 'mid', title: '3rd Year (Pre-Final)', sub: 'Internship & exam decision window' },
                  { val: 'final', title: 'Final Year / Fresh Grad', sub: 'Need job offers or PG admit soon' }
                ]
              },
              {
                key: 'q2',
                tag: 'Degree Fit',
                label: 'Do you actually want a career inside your current degree?',
                options: [
                  { val: 'yes', title: 'Yes — staying in my field', sub: 'Want to go deeper & get top roles' },
                  { val: 'pivot', title: 'No — want to switch lanes', sub: 'E.g., non-tech to Data, Product, Design' }
                ]
              },
              {
                key: 'q3',
                tag: 'Main Goal',
                label: 'What is your primary goal right after graduation?',
                options: [
                  { val: 'job', title: 'High-Growth Job / Placement', sub: 'Tech, Data, Finance, Marketing, Product' },
                  { val: 'pg', title: 'Top PG Exam (CAT / GATE / UPSC)', sub: 'IIMs, IIT M.Tech, PSUs, Civil Services' },
                  { val: 'abroad', title: 'Masters Abroad / Research', sub: 'GRE, IELTS, SOP & research profile' }
                ]
              },
              {
                key: 'q4',
                tag: 'CGPA Band',
                label: 'Where does your current CGPA / percentage stand?',
                options: [
                  { val: 'high', title: '8.0+ (75%+)', sub: 'Clears almost all shortlists' },
                  { val: 'mid', title: '7.0–7.9 (65%–74%)', sub: 'Safe for most companies & exams' },
                  { val: 'low', title: 'Below 7.0', sub: 'Need portfolio to beat GPA filters' }
                ]
              },
              {
                key: 'q5',
                tag: 'Biggest Gap',
                label: 'What feels like your biggest hurdle right now?',
                options: [
                  { val: 'portfolio', title: 'No real projects or internships', sub: 'Resume feels empty' },
                  { val: 'tier', title: 'Non-target college / low placements', sub: 'Need off-campus strategy' },
                  { val: 'clarity', title: 'Confused about exact job role', sub: 'Too many options, no focus' }
                ]
              }
            ],
            evaluate: (ans) => {
              const { q1, q2, q3, q4, q5 } = ans;
              let alert = null, fitTag = '90-Day Counsellor Sprint';

              if (q4 === 'low' && (q3 === 'pg' || q3 === 'abroad')) {
                alert = 'Counsellor Profile Check: A CGPA below 7.0 can hurt IIM/MS shortlists. Prioritize lifting your remaining semester grades AND gaining 1–2 years of strong work experience to offset GPA.';
                fitTag = 'Profile-Repair Strategy';
              } else if (q2 === 'pivot' && q5 === 'portfolio') {
                alert = 'Counsellor Switch Rule: You can switch from any degree, but NEVER with certificates alone—ship 2 public case studies or projects in your target role within 45 days.';
              }

              if (q3 === 'pg') {
                return {
                  fitTag,
                  title: 'Focused PG Track (CAT / GATE / UPSC) + Safety Internship',
                  planB: 'Keep 1 employable skill stack ready so you can work 1–2 yrs if you need a 2nd attempt',
                  reasoning: `In ${q1 === 'early' ? '1st/2nd year' : q1 === 'mid' ? '3rd year' : 'final year'}, pairing steady PG prep with ${q4 === 'low' ? 'CGPA recovery' : '1 real internship'} protects both your exam odds and long-term employability.`,
                  alert,
                  opens: ['IIMs / Top B-Schools (CAT/XAT) or IIT M.Tech / PSUs (GATE)', 'Major career reset even from a Tier-3 college'],
                  closes: ['Dropping everything without a backup skill or ignoring CGPA'],
                  next30: 'Take 1 diagnostic mock of CAT or GATE this week, map weak areas, and protect your semester GPA above 7.5+.',
                  parentScript: '“I am preparing for my PG exam with a clear 1-year timeline while keeping a real internship/skill backup so there’s zero wasted gap.”',
                  url: '../skills/?stage=18'
                };
              }
              if (q3 === 'abroad') {
                return {
                  fitTag,
                  title: 'Global Masters / Research Profile Builder',
                  planB: 'Top Indian PG (GATE / CAT) or 1–2 years industry experience before applying abroad',
                  reasoning: `Global admits weigh 4 pillars equally: CGPA, relevant projects/research papers, LORs from professors/managers, and GRE/IELTS. Starting structured profile-building now makes your application stand out.`,
                  alert,
                  opens: ['Top MS / MiM / Research programs globally', 'Merit scholarships & TA/RA assistantships'],
                  closes: ['Applying with weak SOPs or zero domain projects'],
                  next30: 'Shortlist 6 target programs, check their GRE/IELTS & GPA minimums, and start 1 faculty-guided project or internship.',
                  parentScript: '“We are building my GPA, research/work portfolio, and test scores step by step so we can target high-ROI global universities and scholarships.”',
                  url: '../skills/?stage=18'
                };
              }
              return {
                fitTag: q2 === 'pivot' ? 'Portfolio-Led Career Switch' : 'Placement & Off-Campus Engine',
                title: q2 === 'pivot' ? 'Bridge-Role Portfolio Switch (Data / Product / UI-UX / Marketing)' : (q5 === 'tier' ? 'Off-Campus Proof-of-Work & Referral Sprint' : 'Campus & Off-Campus Job Readiness Sprint'),
                planB: 'Target fast-growing startups for your first 6–12 months of experience, then jump to top brands',
                reasoning: `${q4 === 'low' || q5 === 'tier' ? 'When campus brand or GPA isn’t doing the heavy lifting, visible proof of work (live projects + cold outreach) is your strongest equalizer.' : 'With solid academics, shipping 2–3 real projects and practicing mock interviews will convert shortlists into offers.'}`,
                alert,
                opens: ['Direct roles in Software, Data Analytics, Finance, Design, or Growth', 'Stronger work-ex profile if you ever target an MBA later'],
                closes: ['Relying on passive course certificates or waiting only for campus placement drives'],
                next30: 'Pick 1 exact job role, build 1 end-to-end public project in 21 days, put it on a clean 1-page ATS resume, and send 15 tailored alumni/founder outreach messages.',
                parentScript: '“I’m focusing on 1 target job role for the next 90 days—building 2 real projects and applying to internships and off-campus roles every week.”',
                url: '../skills/?stage=18'
              };
            }
          },
          compare: {
            eyebrow: '02 / 04 · COMPARE POST-COLLEGE PATHS',
            heading: 'Compare the 4 main paths after graduation',
            subcopy: 'Save the track you want to plan for.',
            cards: [
              { id: 'cmp-job', tag: 'Immediate Income', title: 'Direct Job / Placements', bestFor: 'Students ready to earn, learn on the job, and build experience.', points: ['Key Asset: 2–3 strong projects + 1 internship + 1-page resume', 'Best Start: 2nd–3rd year skill building', 'Upside: Financial independence + stronger future MBA/MS profile'] },
              { id: 'cmp-mba', tag: 'Management & Strategy', title: 'MBA (CAT / XAT / GMAT)', bestFor: 'Switching into Consulting, Finance, Product, or Leadership.', points: ['Key Asset: High percentile + strong 10th/12th/UG academics', 'Best Start: Pre-final year or with 1–2 years work experience', 'Upside: Major career leap from any undergraduate stream'] },
              { id: 'cmp-gate', tag: 'Core Tech & PSUs', title: 'GATE / M.Tech / MS', bestFor: 'Deep engineering, AI/Research, IIT/IISc Masters, or PSU jobs.', points: ['Key Asset: Core subject mastery + previous year papers', 'Best Start: 3rd year (can attempt GATE in 3rd year)', 'Upside: Top research/PSU roles even from Tier-3 colleges'] },
              { id: 'cmp-govt', tag: 'Public Sector & Certs', title: 'UPSC / RBI / CA / CFA', bestFor: 'Students committed to civil services, banking, or specialized finance.', points: ['Key Asset: Multi-year patience + strict attempt limit plan', 'Best Start: Final year with a solid Plan B skill', 'Upside: High prestige & stability — cap max drop years'] }
            ]
          },
          myths: {
            eyebrow: '03 / 04 · COLLEGE REALITY CHECK',
            heading: '3 college career myths holding undergraduates back',
            items: [
              { myth: '“Certificates from 10 online courses will get me hired.”', fact: 'Recruiters skim past generic certificates in 2 seconds. One real deployed project, GitHub repo, or live case study beats 10 completion certificates.' },
              { myth: '“My college is Tier-3, so good companies will never interview me.”', fact: 'Off-campus hiring, startup internships, GATE/CAT, and public portfolios level the playing field every day.' },
              { myth: '“I must do an MBA right after college or I’ll fall behind.”', fact: 'Working for 1–2 years first gives you real business context, higher MBA admission points, and clarity on whether you even need an MBA.' }
            ]
          },
          faqs: [
            { q: 'I’m in a non-tech degree (B.Com / BA / BBA) — can I still enter high-growth fields?', a: 'Yes. Data Analytics (Excel + SQL + Power BI), Digital Marketing, Financial Modelling, UI/UX Design, and Product Operations hire strongly from non-tech degrees when backed by 2–3 solid projects.' },
            { q: 'How much does CGPA actually matter for jobs and PG exams?', a: 'Keep it above 7.0–7.5 to clear automated campus shortlists and keep IIM/MS doors open. Above 8.0, extra time is usually better spent on internships, projects, and interview prep.' },
            { q: 'How do I get my first internship if every listing asks for experience?', a: 'Build 2 mini-projects solving real problems for small businesses or startups, put them in a 1-page portfolio, and send concise personalized notes to startup founders or team leads.' },
            { q: 'Should I prepare for CAT/GATE right in college or after getting a job?', a: 'In 3rd year, you can attempt GATE or start CAT basics without quitting your placement search. Having a job offer in hand removes financial and mental pressure during PG prep.' },
            { q: 'What should a strong 1-page student resume contain?', a: 'Header (name, email, LinkedIn/GitHub/Portfolio), Education (CGPA), 1–2 Internships or Leadership roles, 2–3 Detailed Projects (what you built + result), and a tight Skills section.' },
            { q: 'How do I judge if a paid "placement guarantee" bootcamp is worth it?', a: 'Check real alumni outcomes on LinkedIn, read refund fine print carefully, and verify whether you can learn the same core stack via structured self-study + projects first.' }
          ],
          nextStrip: {
            text: 'Explore role skill tracks, career paths, or take the full psychometric profile:',
            links: [
              { label: 'Scholyn Skills ↗', url: '../skills/?stage=18', isModal: false },
              { label: 'Careers Library ↗', url: '../discover/?type=Career', isModal: false },
              { label: 'Full Assessment ↗', url: '../assessment/index.html', isModal: true }
            ]
          }
        }
      };

      // State
      let currentStage = 'secondary';
      let quizAnswers = { q1: null, q2: null, q3: null, q4: null, q5: null };
      let checkedSteps = {};
      let savedItems = [];
      let faqQuery = '';


      // DOM refs
      const stageTabs = document.querySelectorAll('button[data-stage]');
      const sectionJumpBar = document.getElementById('section-jump-bar');
      const compassNeedle = document.getElementById('compass-needle');
      const sec1Eyebrow = document.getElementById('sec1-eyebrow');
      const sec1Heading = document.getElementById('sec1-heading');
      const sec1Subcopy = document.getElementById('sec1-subcopy');
      const sec1PrimaryCta = document.getElementById('sec1-primary-cta');
      const quizQuestionsContainer = document.getElementById('quiz-questions-container');
      const stageGuardrailsBox = document.getElementById('stage-guardrails-box');
      const quizResultPanel = document.getElementById('quiz-result-panel');
      const quizProgressLabel = document.getElementById('quiz-progress-label');
      const quizProgressBar = document.getElementById('quiz-progress-bar');
      const compareEyebrow = document.getElementById('compare-eyebrow');
      const compareHeading = document.getElementById('compare-heading');
      const compareSubcopy = document.getElementById('compare-subcopy');
      const compareGrid = document.getElementById('compare-grid');
      const mythsEyebrow = document.getElementById('myths-eyebrow');
      const mythsHeading = document.getElementById('myths-heading');
      const mythsGrid = document.getElementById('myths-grid');
      const faqEyebrow = document.getElementById('faq-eyebrow');
      const faqHeading = document.getElementById('faq-heading');
      const faqSearch = document.getElementById('faq-search');
      const faqList = document.getElementById('faq-list');
      const faqNextStrip = document.getElementById('faq-next-strip');
      const savedCountBadge = document.getElementById('saved-count-badge');
      const previewDialog = document.getElementById('preview-info');
      const savedDialog = document.getElementById('saved-plan-dialog');
      const savedPlanBody = document.getElementById('saved-plan-body');
      const toastEl = document.getElementById('toast');
      const toastMsg = document.getElementById('toast-msg');
      let toastTimer = null;

      function showToast(message) {
        toastMsg.textContent = message;
        toastEl.classList.remove('translate-y-20', 'opacity-0');
        toastEl.classList.add('translate-y-0', 'opacity-100');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toastEl.classList.add('translate-y-20', 'opacity-0');
          toastEl.classList.remove('translate-y-0', 'opacity-100');
        }, 2500);
      }

      function persistState() {
        savedCountBadge.textContent = String(savedItems.length);
      }

      function addSavedItem(item) {
        if (savedItems.some(x => x.id === item.id)) {
          showToast('Already in My Plan');
          return;
        }
        savedItems.unshift(item);
        persistState();
        showToast('Saved to My Plan');
        renderQuizResult();
        renderCompare();
      }

      function removeSavedItem(id) {
        savedItems = savedItems.filter(x => x.id !== id);
        persistState();
        renderSavedDialog();
        renderQuizResult();
        renderCompare();
      }

      function copyText(text, successMsg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
        } else {
          fallbackCopy(text, successMsg);
        }
      }

      function fallbackCopy(text, successMsg) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          showToast(successMsg);
        } catch (_) {
          showToast('Could not copy automatically');
        }
        document.body.removeChild(ta);
      }

      function renderJumpBar() {
        const labels = STAGE_DATA[currentStage].jumpLabels;
        const targets = ['#decision-helper', '#compare-options', '#clarity', '#faq'];
        sectionJumpBar.innerHTML = labels.map((lbl, i) => `
          <a href="${targets[i]}" class="hover:text-scholyn-royal transition-colors py-1">${lbl}</a>
        `).join('');
      }

      function renderSection1Header() {
        const s = STAGE_DATA[currentStage];
        if (compassNeedle) compassNeedle.style.transform = `rotate(${s.angle}deg)`;
        sec1Eyebrow.textContent = s.sec1Eyebrow;
        sec1Heading.textContent = s.sec1Heading;
        sec1Subcopy.textContent = s.sec1Subcopy;
        sec1PrimaryCta.textContent = s.ctaText;
        sec1PrimaryCta.href = s.ctaUrl;
      }

      function renderQuizQuestions() {
        const f = STAGE_DATA[currentStage].finder;
        quizQuestionsContainer.innerHTML = f.questions.map((q, idx) => `
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="w-6 h-6 rounded-full ${quizAnswers[q.key] ? 'bg-scholyn-royal text-white' : 'bg-scholyn-soft text-scholyn-royal'} text-xs font-bold flex items-center justify-center shrink-0 transition-colors">
                  ${quizAnswers[q.key] ? '✓' : idx + 1}
                </span>
                <h3 class="text-sm sm:text-base font-bold text-scholyn-ink">${q.label}</h3>
              </div>
              <span class="hidden sm:inline-block text-[11px] font-semibold uppercase tracking-wider text-scholyn-muted">${q.tag}</span>
            </div>
            <div class="grid ${q.options.length === 4 ? 'sm:grid-cols-2' : q.options.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2.5">
              ${q.options.map(opt => {
                const pressed = quizAnswers[q.key] === opt.val;
                return `
                  <button type="button" data-q="${q.key}" data-val="${opt.val}" aria-pressed="${pressed}" class="quiz-option text-left p-3.5 rounded-xl border border-scholyn-border bg-white hover:border-blue-300">
                    <div class="text-sm font-semibold text-scholyn-ink">${opt.title}</div>
                    <div class="text-xs text-scholyn-muted mt-0.5 leading-snug">${opt.sub}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `).join('');

        quizQuestionsContainer.querySelectorAll('.quiz-option').forEach(btn => {
          btn.addEventListener('click', () => {
            quizAnswers[btn.dataset.q] = btn.dataset.val;
            renderQuizQuestions();
            renderQuizResult();
          });
        });
      }

      function renderGuardrails() {
        const s = STAGE_DATA[currentStage];
        const doneCount = s.steps.filter(st => checkedSteps[st.id]).length;

        stageGuardrailsBox.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-scholyn-ink">${s.checklistTitle}</h3>
            <span class="text-xs font-bold text-scholyn-royal shrink-0">${doneCount}/${s.steps.length}</span>
          </div>

          <div class="grid sm:grid-cols-3 gap-2.5">
            ${s.steps.map((st, idx) => {
              const checked = Boolean(checkedSteps[st.id]);
              return `
                <button type="button" data-step-id="${st.id}" class="step-check-btn text-left p-3 rounded-xl border transition-all ${checked ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-scholyn-border hover:border-blue-300'}">
                  <div class="flex items-center gap-2 mb-1">
                    <span class="w-5 h-5 rounded-md border flex items-center justify-center text-[11px] font-bold shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-scholyn-bg border-scholyn-border text-scholyn-royal'}">${checked ? '✓' : idx + 1}</span>
                    <span class="text-xs font-bold ${checked ? 'text-emerald-900 line-through' : 'text-scholyn-ink'} leading-tight">${st.title}</span>
                  </div>
                  <p class="text-[11px] text-scholyn-muted leading-relaxed">${st.desc}</p>
                </button>
              `;
            }).join('')}
          </div>

          <div class="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/80 flex items-start gap-2.5">
            <svg class="w-4 h-4 text-amber-700 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <p class="text-xs text-amber-950 leading-relaxed"><strong class="font-bold">Watch out:</strong> ${s.watchOut}</p>
          </div>
        `;

        stageGuardrailsBox.querySelectorAll('.step-check-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.stepId;
            checkedSteps[id] = !checkedSteps[id];
            persistState();
            renderGuardrails();
          });
        });
      }

      function renderQuizResult() {
        const s = STAGE_DATA[currentStage];
        const keys = ['q1', 'q2', 'q3', 'q4', 'q5'];
        const answeredCount = keys.filter(k => Boolean(quizAnswers[k])).length;
        const pct = Math.max(10, Math.round((answeredCount / 5) * 100));
        quizProgressBar.style.width = pct + '%';
        quizProgressLabel.textContent = answeredCount === 5 ? 'Counsellor Report Ready' : `${answeredCount} of 5 answered`;

        if (answeredCount < 5) {
          quizResultPanel.innerHTML = `
            <div class="space-y-5 py-3">
              <div class="text-center space-y-2">
                <div class="w-12 h-12 rounded-2xl bg-scholyn-soft text-scholyn-royal mx-auto flex items-center justify-center">
                  <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                </div>
                <h3 class="text-lg font-bold text-scholyn-ink">Your ${s.shortLabel} Counsellor Brief</h3>
                <p class="text-sm text-scholyn-muted leading-relaxed">
                  Complete all 5 diagnostic factors on the left to unlock your personalized <strong>Plan A</strong>, <strong>Plan B backup</strong>, risk checks, next 30-day action, and parent script.
                </p>
              </div>

              <div class="p-4 rounded-xl bg-white border border-scholyn-border space-y-2.5">
                <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-muted">5 Factors Being Evaluated</div>
                <div class="space-y-1.5">
                  ${s.dimensions.map((dim, i) => {
                    const done = Boolean(quizAnswers[keys[i]]);
                    return `
                      <div class="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${done ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'bg-scholyn-bg text-scholyn-muted'}">
                        <span>${i + 1}. ${dim}</span>
                        <span>${done ? '✓ Captured' : 'Waiting'}</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          `;
          return;
        }

        const rec = s.finder.evaluate(quizAnswers);
        const saveId = `counsellor-${currentStage}-${keys.map(k => quizAnswers[k]).join('-')}`;
        const isSaved = savedItems.some(x => x.id === saveId);

        quizResultPanel.innerHTML = `
          <div class="space-y-4 fade-in">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">${rec.fitTag}</span>
              <div class="flex items-center gap-1.5">
                <button type="button" id="copy-counsellor-btn" class="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white border border-scholyn-border text-scholyn-muted hover:text-scholyn-royal hover:border-scholyn-royal transition-colors">
                  Copy Brief
                </button>
                <button type="button" id="save-finder-btn" class="text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors ${isSaved ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-scholyn-border text-scholyn-ink hover:border-scholyn-royal'}">
                  ${isSaved ? '✓ Saved' : '+ Save'}
                </button>
              </div>
            </div>

            ${rec.alert ? `
              <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                ${rec.alert}
              </div>
            ` : ''}

            <!-- Plan A & Plan B -->
            <div class="p-4 rounded-xl bg-white border border-blue-200/80 space-y-2.5">
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-royal">Plan A · Primary Recommendation</div>
                <h3 class="text-lg font-bold text-scholyn-ink leading-snug mt-0.5">${rec.title}</h3>
              </div>
              <div class="pt-2 border-t border-scholyn-border/70">
                <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-muted">Plan B · Smart Backup</div>
                <p class="text-xs font-semibold text-scholyn-ink mt-0.5">${rec.planB}</p>
              </div>
            </div>

            <!-- Counsellor's Reasoning -->
            <div class="space-y-1">
              <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-muted">Why a Counsellor Recommends This</div>
              <p class="text-xs sm:text-sm text-scholyn-ink leading-relaxed">${rec.reasoning}</p>
            </div>

            <!-- Doors Open & Closed -->
            <div class="grid sm:grid-cols-1 gap-2.5">
              <div class="space-y-1">
                <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Doors That Stay Open</div>
                <ul class="space-y-1 text-xs text-scholyn-ink">
                  ${rec.opens.map(o => `<li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✓</span><span>${o}</span></li>`).join('')}
                </ul>
              </div>
              <div class="space-y-1">
                <div class="text-[11px] font-bold uppercase tracking-wider text-rose-700">Doors Closed / Trade-Off</div>
                <ul class="space-y-1 text-xs text-scholyn-muted">
                  ${rec.closes.map(c => `<li class="flex items-start gap-2"><span class="text-rose-500 font-bold">•</span><span>${c}</span></li>`).join('')}
                </ul>
              </div>
            </div>

            <!-- Next 30-Day Action -->
            <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-xs text-scholyn-ink leading-relaxed">
              <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-royal mb-1">Your Next 30-Day Action</div>
              ${rec.next30}
            </div>

            <!-- Parent Talking Script -->
            <div class="p-3.5 rounded-xl bg-white border border-scholyn-border text-xs text-scholyn-muted leading-relaxed">
              <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-ink mb-1">What to Tell Your Parents</div>
              <span class="italic text-scholyn-ink">${rec.parentScript}</span>
            </div>
          </div>

          <div class="pt-4 mt-4 border-t border-scholyn-border flex flex-wrap gap-2">
            <a href="${rec.url}" class="flex-1 inline-flex justify-center items-center gap-1.5 px-4 py-2.5 rounded-xl bg-scholyn-royal hover:bg-scholyn-royalDark text-white text-xs sm:text-sm font-semibold transition-colors">
              Explore on Scholyn ↗
            </a>
            <button type="button" id="finder-full-assessment-btn" class="px-3.5 py-2.5 rounded-xl bg-white border border-scholyn-border hover:border-scholyn-royal text-xs sm:text-sm font-semibold text-scholyn-ink transition-colors">
              Full Assessment
            </button>
          </div>
        `;

        document.getElementById('save-finder-btn').addEventListener('click', () => {
          addSavedItem({
            id: saveId,
            type: s.shortLabel + ' Counsellor Plan',
            title: rec.title,
            detail: `Plan B: ${rec.planB}`,
            url: rec.url
          });
        });

        document.getElementById('copy-counsellor-btn').addEventListener('click', () => {
          const brief = [
            `Scholyn ${s.shortLabel} Counsellor Brief`,
            `Plan A: ${rec.title}`,
            `Plan B: ${rec.planB}`,
            `Why it fits: ${rec.reasoning}`,
            `Next 30-Day Action: ${rec.next30}`,
            `Parent Note: ${rec.parentScript}`
          ].join('\n');
          copyText(brief, 'Counsellor Brief copied');
        });

        document.getElementById('finder-full-assessment-btn').addEventListener('click', () => {
          previewDialog.showModal();
        });
      }

      function renderCompare() {
        const s = STAGE_DATA[currentStage];
        const c = s.compare;
        compareEyebrow.textContent = c.eyebrow;
        compareHeading.textContent = c.heading;
        compareSubcopy.textContent = c.subcopy;

        compareGrid.innerHTML = c.cards.map(card => {
          const isSaved = savedItems.some(x => x.id === card.id);
          return `
            <article class="bg-scholyn-bg/70 rounded-2xl border border-scholyn-border p-5 flex flex-col justify-between gap-4 fade-in hover:border-blue-300 transition-colors">
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white border border-scholyn-border text-scholyn-royal">${card.tag}</span>
                  <button type="button" data-cmp-id="${card.id}" class="save-cmp-btn text-xs font-semibold px-2.5 py-0.5 rounded-lg border transition-colors ${isSaved ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-scholyn-border text-scholyn-muted hover:text-scholyn-royal hover:border-scholyn-royal'}">
                    ${isSaved ? '✓ Saved' : '+ Save'}
                  </button>
                </div>
                <h3 class="text-base font-bold text-scholyn-ink leading-snug">${card.title}</h3>
                <p class="text-xs text-scholyn-muted leading-relaxed">${card.bestFor}</p>
                <ul class="space-y-1.5 pt-2.5 border-t border-scholyn-border/80 text-xs text-scholyn-ink">
                  ${card.points.map(pt => `<li class="flex items-start gap-1.5"><span class="text-scholyn-royal font-bold">›</span><span>${pt}</span></li>`).join('')}
                </ul>
              </div>
            </article>
          `;
        }).join('');

        compareGrid.querySelectorAll('.save-cmp-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const card = c.cards.find(x => x.id === btn.dataset.cmpId);
            if (!card) return;
            addSavedItem({
              id: card.id,
              type: s.shortLabel + ' Option',
              title: card.title,
              detail: card.bestFor,
              url: s.ctaUrl
            });
          });
        });
      }

      function renderMyths() {
        const m = STAGE_DATA[currentStage].myths;
        mythsEyebrow.textContent = m.eyebrow;
        mythsHeading.textContent = m.heading;

        mythsGrid.innerHTML = m.items.map(item => `
          <article class="bg-scholyn-bg/65 rounded-2xl border border-scholyn-border p-5 flex flex-col justify-between gap-4 fade-in">
            <div class="space-y-2.5">
              <span class="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70">Myth</span>
              <h3 class="text-sm sm:text-base font-bold text-scholyn-ink leading-snug">${item.myth}</h3>
            </div>
            <div class="pt-3 border-t border-scholyn-border/80 space-y-1">
              <span class="inline-block text-[11px] font-bold uppercase tracking-wider text-emerald-700">Reality</span>
              <p class="text-xs sm:text-sm text-scholyn-muted leading-relaxed">${item.fact}</p>
            </div>
          </article>
        `).join('');
      }

      function renderFaqs() {
        const s = STAGE_DATA[currentStage];
        faqEyebrow.textContent = `04 / 04 · ${s.shortLabel.toUpperCase()} Q&A`;
        faqHeading.textContent = `Every question a ${s.shortLabel} student asks a counsellor`;

        const qLower = faqQuery.trim().toLowerCase();
        const filtered = qLower
          ? s.faqs.filter(f => f.q.toLowerCase().includes(qLower) || f.a.toLowerCase().includes(qLower))
          : s.faqs;

        if (filtered.length === 0) {
          faqList.innerHTML = `
            <div class="bg-scholyn-bg rounded-xl border border-scholyn-border p-6 text-center text-sm text-scholyn-muted">
              No matching questions in <strong>${s.shortLabel}</strong>. Try clearing your search.
            </div>
          `;
        } else {
          faqList.innerHTML = filtered.map((item, idx) => `
            <div class="faq-item bg-scholyn-bg/55 rounded-2xl border border-scholyn-border overflow-hidden fade-in" data-open="${idx === 0 ? 'true' : 'false'}">
              <button type="button" class="faq-toggle w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-scholyn-bg transition-colors" aria-expanded="${idx === 0 ? 'true' : 'false'}">
                <span class="text-sm sm:text-base font-semibold text-scholyn-ink">${item.q}</span>
                <svg class="faq-chevron w-5 h-5 text-scholyn-royal shrink-0 transition-transform duration-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div class="faq-content">
                <div class="overflow-hidden">
                  <p class="px-5 pb-4 text-sm text-scholyn-muted leading-relaxed border-t border-scholyn-border/60 pt-3">${item.a}</p>
                </div>
              </div>
            </div>
          `).join('');

          faqList.querySelectorAll('.faq-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
              const item = btn.closest('.faq-item');
              const isOpen = item.getAttribute('data-open') === 'true';
              item.setAttribute('data-open', String(!isOpen));
              btn.setAttribute('aria-expanded', String(!isOpen));
            });
          });
        }

        const ns = s.nextStrip;
        faqNextStrip.innerHTML = `
          <span class="text-scholyn-muted font-medium">${ns.text}</span>
          <div class="flex flex-wrap items-center gap-4 font-semibold text-scholyn-royal">
            ${ns.links.map(l => l.isModal
              ? `<button type="button" class="strip-modal-btn hover:underline">${l.label}</button>`
              : `<a href="${l.url}" class="hover:underline">${l.label}</a>`
            ).join('')}
          </div>
        `;
        faqNextStrip.querySelectorAll('.strip-modal-btn').forEach(btn => {
          btn.addEventListener('click', () => previewDialog.showModal());
        });
      }

      function renderSavedDialog() {
        if (savedItems.length === 0) {
          savedPlanBody.innerHTML = `
            <div class="text-center py-8 px-4 rounded-2xl bg-scholyn-bg border border-scholyn-border">
              <p class="text-sm font-semibold text-scholyn-ink">No saved items yet</p>
              <p class="text-xs text-scholyn-muted mt-1">Click "+ Save" in your Counsellor Brief or on any comparison card to build your Family Brief.</p>
            </div>
          `;
          return;
        }
        savedPlanBody.innerHTML = savedItems.map(item => `
          <div class="p-3.5 rounded-xl bg-scholyn-bg border border-scholyn-border flex items-start justify-between gap-3">
            <div class="space-y-0.5 min-w-0">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-scholyn-royal">${item.type}</span>
              <div class="text-sm font-bold text-scholyn-ink">${item.title}</div>
              <p class="text-xs text-scholyn-muted">${item.detail}</p>
              <a href="${item.url}" class="inline-block pt-1 text-xs font-semibold text-scholyn-royal hover:underline">Open on Scholyn ↗</a>
            </div>
            <button type="button" data-remove-id="${item.id}" class="remove-saved-btn text-xs font-semibold text-scholyn-muted hover:text-red-600 px-2 py-1 rounded-lg">Remove</button>
          </div>
        `).join('');

        savedPlanBody.querySelectorAll('.remove-saved-btn').forEach(btn => {
          btn.addEventListener('click', () => removeSavedItem(btn.dataset.removeId));
        });
      }

      function selectStage(stageId, scrollToTop) {
        if (!STAGE_DATA[stageId]) return;
        currentStage = stageId;
        quizAnswers = { q1: null, q2: null, q3: null, q4: null, q5: null };
        faqQuery = '';
        faqSearch.value = '';

        stageTabs.forEach(btn => {
          btn.setAttribute('aria-pressed', String(btn.dataset.stage === stageId));
        });

        renderJumpBar();
        renderSection1Header();
        renderQuizQuestions();
        renderGuardrails();
        renderQuizResult();
        renderCompare();
        renderMyths();
        renderFaqs();

        if (scrollToTop) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }

      // Wire events
      stageTabs.forEach(btn => {
        btn.addEventListener('click', () => selectStage(btn.dataset.stage, false));
      });

      document.querySelectorAll('.footer-stage-btn').forEach(btn => {
        btn.addEventListener('click', () => selectStage(btn.dataset.footerStage, true));
      });

      document.getElementById('quiz-reset-btn').addEventListener('click', () => {
        quizAnswers = { q1: null, q2: null, q3: null, q4: null, q5: null };
        renderQuizQuestions();
        renderQuizResult();
        showToast('Counsellor session reset');
      });

      faqSearch.addEventListener('input', (e) => {
        faqQuery = e.target.value;
        renderFaqs();
      });

      // Modals
      document.getElementById('footer-assessment-btn').addEventListener('click', () => previewDialog.showModal());
      document.getElementById('close-assessment-x').addEventListener('click', () => previewDialog.close());
      document.getElementById('cancel-assessment-btn').addEventListener('click', () => previewDialog.close());

      document.getElementById('open-saved-btn').addEventListener('click', () => {
        renderSavedDialog();
        savedDialog.showModal();
      });
      document.getElementById('close-saved-x').addEventListener('click', () => savedDialog.close());
      document.getElementById('close-saved-btn').addEventListener('click', () => savedDialog.close());
      document.getElementById('clear-saved-btn').addEventListener('click', () => {
        savedItems = [];
        persistState();
        renderSavedDialog();
        renderQuizResult();
        renderCompare();
        showToast('Saved plan cleared');
      });
      document.getElementById('copy-plan-btn').addEventListener('click', () => {
        if (savedItems.length === 0) {
          showToast('Nothing to copy yet');
          return;
        }
        const summary = 'My Scholyn Family Brief:\n' + savedItems.map((x, i) => `${i + 1}. [${x.type}] ${x.title} — ${x.detail} (${x.url})`).join('\n');
        copyText(summary, 'Family Brief copied');
      });

      // Mobile menu
      const mobileMenuBtn = document.getElementById('mobile-menu-btn');
      const mobileMenu = document.getElementById('mobile-menu');
      mobileMenuBtn.addEventListener('click', () => {
        const hidden = mobileMenu.classList.toggle('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', String(!hidden));
      });
      document.querySelectorAll('.mobile-nav-link').forEach(a => {
        a.addEventListener('click', () => {
          mobileMenu.classList.add('hidden');
          mobileMenuBtn.setAttribute('aria-expanded', 'false');
        });
      });

      // Init
      persistState();
      selectStage('secondary', false);
      }
    })();
  