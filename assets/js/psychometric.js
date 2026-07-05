"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const data = await loadAssessmentData();

  if (document.getElementById("psychometricTest") && window.ScholynPsychometricUI) {
    window.ScholynPsychometricUI.render(data);
  }

  if (document.getElementById("psychometricReport") && window.ScholynPsychometricReport) {
    window.ScholynPsychometricReport.render(data);
  }
});

async function loadAssessmentData() {
  const response = await fetch("../data/psychometric-test.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load psychometric assessment data.");
  const data = await response.json();
  return enrichAssessment(data);
}

function enrichAssessment(data) {
  data.test.version = "3.1";
  data.test.disclaimer = "This is a career guidance and reflection tool, not a clinical diagnosis or a guaranteed prediction. Results should be reviewed with a qualified counselor along with academic records, interviews, parent discussion and eligibility requirements.";
  data.dimensions = data.dimensions || {};
  data.dimensions.interests = data.dimensions.interests || {};
  data.dimensions.personality = data.dimensions.personality || {};
  data.dimensions.aptitude = data.dimensions.aptitude || {};
  data.dimensions.eq = data.dimensions.eq || {};
  data.questions = Array.isArray(data.questions) ? data.questions : [];

  const interests = {
    appliedArts: ["Applied Arts", "Drawing, illustration, craft, visual art and aesthetics.", ["Applied Arts", "Design", "Animation & Graphics"]],
    defenseServices: ["Defense Services", "Discipline, national service, security and leadership.", ["Defense", "Civil Services"]],
    design: ["Design", "Products, spaces, fashion, interiors, UX and visual problem solving.", ["Design", "Architecture", "Applied Arts"]],
    distributionLogistics: ["Distribution & Logistics", "Supply chain, movement, transport, planning and operations.", ["Distribution & Logistics", "Management"]],
    educationTraining: ["Education & Social Services", "Teaching, mentoring, training and social improvement.", ["Education & Training", "Psychology"]],
    entrepreneurship: ["Entrepreneurship", "Building ventures, selling ideas and solving market problems.", ["Entrepreneurship", "Management", "Marketing & Advertising"]],
    financeAccounting: ["Finance & Accounting", "Money, accounts, investments, taxation and financial planning.", ["Finance & Banking", "Commerce & Accounts", "Economics"]],
    governanceAdministration: ["Governance & Administration", "Policy, administration, public systems and governance.", ["Civil Services", "Law", "International Relations"]],
    hospitality: ["Hospitality", "Guest experience, hotel operations, travel, food service and events.", ["Hotel Management", "Cabin Crew", "Aviation", "Culinary Arts"]],
    actuarialSciences: ["Actuarial Sciences", "Mathematics, risk, probability, insurance and financial modelling.", ["Actuarial Sciences", "Maths & Statistics", "Finance & Banking"]],
    legal: ["Legal", "Justice, rights, argument, legal reasoning, policy and courts.", ["Law", "Civil Services"]],
    marketing: ["Marketing", "Branding, advertising, consumer behaviour, campaigns and selling.", ["Marketing & Advertising", "Management"]],
    mediaCommunication: ["Media & Communication", "Writing, journalism, content, public communication and storytelling.", ["Film Making", "Marketing & Advertising", "Language"]],
    performingArts: ["Performing Arts", "Performance, theatre, film, music, dance and creative presentation.", ["Film Making", "Applied Arts"]],
    sales: ["Sales", "Persuasion, targets, negotiation and client interaction.", ["Management", "Marketing & Advertising", "Entrepreneurship"]],
    scienceMaths: ["Science & Maths", "Mathematics, experiments, scientific ideas and problem solving.", ["Engineering", "Maths & Statistics", "Pure Sciences"]],
    socialSciencesHumanities: ["Social Sciences & Humanities", "Society, history, culture, politics, language and human behaviour.", ["International Relations", "Civil Services", "Language"]],
    dataScienceAI: ["Data Science & AI", "Data, AI, automation, analytics, coding and digital systems.", ["Data Science & Artificial Intelligence", "Computer Application & IT"]],
    psychology: ["Psychology", "Behaviour, emotions, counselling, development and mental processes.", ["Psychology", "Education & Training", "Allied Medicine"]]
  };

  Object.entries(interests).forEach(([key, value]) => {
    data.dimensions.interests[key] = { name: value[0], summary: value[1], careers: value[2] };
    addLikert(data, `ix_${key}_1`, "interests", key, `I am interested in ${value[0].toLowerCase()} related activities.`);
    addLikert(data, `ix_${key}_2`, "interests", key, `I would like to explore careers connected with ${value[1].toLowerCase()}`);
  });

  const personality = {
    locusOfControl: ["Locus of Control", "Believes effort, planning and choices can influence outcomes."],
    integrity: ["Integrity", "Shows honesty, reliability and consistency."],
    extraversion: ["Extraversion", "Feels comfortable interacting and presenting."],
    agreeableness: ["Agreeableness", "Shows warmth, patience and cooperation."],
    enthusiasm: ["Enthusiasm", "Brings positive energy and curiosity to tasks."],
    perseverance: ["Perseverance", "Can stay with tasks despite difficulty."],
    perfectionism: ["Perfectionism", "Prefers accuracy and careful finishing."]
  };
  Object.entries(personality).forEach(([key, value]) => data.dimensions.personality[key] = { name: value[0], summary: value[1] });

  addLikert(data, "px_locus_1", "personality", "locusOfControl", "I believe my effort and planning can improve my outcomes.");
  addLikert(data, "px_locus_2", "personality", "locusOfControl", "My results depend only on luck or others, not my actions.", true);
  addLikert(data, "px_integrity_1", "personality", "integrity", "I try to keep commitments and be honest about my work.");
  addLikert(data, "px_integrity_2", "personality", "integrity", "I may hide mistakes if no one will notice.", true);
  addLikert(data, "px_extra_1", "personality", "extraversion", "I am comfortable speaking to new people or presenting ideas.");
  addLikert(data, "px_extra_2", "personality", "extraversion", "I avoid speaking even when I have a useful idea.", true);
  addLikert(data, "px_agree_1", "personality", "agreeableness", "I try to understand others and avoid unnecessary conflict.");
  addLikert(data, "px_agree_2", "personality", "agreeableness", "I find it difficult to consider others' feelings during disagreement.", true);
  addLikert(data, "px_enth_1", "personality", "enthusiasm", "I bring energy and positivity to work I care about.");
  addLikert(data, "px_enth_2", "personality", "enthusiasm", "I rarely feel curious or energetic about new tasks.", true);
  addLikert(data, "px_pers_1", "personality", "perseverance", "I can stay with work even when progress is slow.");
  addLikert(data, "px_pers_2", "personality", "perseverance", "I leave tasks unfinished when they become difficult.", true);
  addLikert(data, "px_perf_1", "personality", "perfectionism", "I check details carefully before final submission.");
  addLikert(data, "px_perf_2", "personality", "perfectionism", "I submit work without checking even when accuracy matters.", true);

  const extraAptitude = [
    ["ax1", "abstract", "A, C, F, J, ?", ["K", "L", "N", "O"], "O"],
    ["ax2", "verbal", "Opposite of 'expand'.", ["Increase", "Extend", "Reduce", "Repeat"], "Reduce"],
    ["ax3", "logicalReasoning", "All squares are rectangles. All rectangles have four sides. Squares:", ["have four sides", "are circles", "have five sides", "cannot be rectangles"], "have four sides"],
    ["ax4", "numerical", "A shirt costs ₹800 after 20% discount. Original price?", ["₹900", "₹960", "₹1000", "₹1200"], "₹1000"],
    ["ax5", "spatial", "A cube has how many faces?", ["4", "6", "8", "12"], "6"],
    ["ax6", "languageUsage", "Choose the correctly punctuated sentence.", ["Its raining today.", "It's raining today.", "Its' raining today.", "It raining's today."], "It's raining today."],
    ["ax7", "infoTech", "Which tool is used to store rows and columns of data?", ["Spreadsheet", "Microphone", "Compass", "Paint brush"], "Spreadsheet"],
    ["ax8", "mechanical", "A larger gear turning a smaller gear usually makes the smaller gear turn:", ["Slower", "Faster", "Not at all", "Only upward"], "Faster"],
    ["ax9", "perceptual", "Which pair is exactly the same?", ["B8D4 / B8D4", "B8D4 / BBD4", "6Q2S / 6O2S", "MN13 / NM13"], "B8D4 / B8D4"],
    ["ax10", "creative", "Which item is most different?", ["Pencil", "Brush", "Camera", "Stone"], "Stone"]
  ];
  const aptitudeNames = { languageUsage: "Language Usage", infoTech: "Info Tech", mechanical: "Mechanical", perceptual: "Perceptual", creative: "Creative" };
  Object.entries(aptitudeNames).forEach(([key, name]) => data.dimensions.aptitude[key] = data.dimensions.aptitude[key] || { name, summary: `${name} aptitude indicator.` });
  extraAptitude.forEach(item => addAbility(data, ...item));

  const eqNames = {
    proSocialBehavior: ["Pro Social Behavior", "Shows helpfulness, cooperation and social responsibility."],
    emotionalSelfEfficacy: ["Emotional Self Efficacy", "Believes one can handle emotional situations effectively."]
  };
  Object.entries(eqNames).forEach(([key, value]) => data.dimensions.eq[key] = data.dimensions.eq[key] || { name: value[0], summary: value[1] });

  const eqPairs = [
    ["proSocialBehavior", "I willingly help others when I see they are struggling.", "I avoid helping others even when it would cost me very little."],
    ["empathy", "I can understand another person's viewpoint even when I disagree.", "I find it difficult to notice when someone is upset."],
    ["conflictManagement", "I can apologise or compromise when it helps solve a problem.", "In conflict, I usually react first and think later."],
    ["motivation", "I can stay focused on long-term goals without frequent reminders.", "I need constant pressure from others to work on my goals."],
    ["emotionalSelfEfficacy", "I can manage nervousness before tests, interviews or presentations.", "I feel helpless whenever emotions become intense."],
    ["emotionalSelfAwareness", "I understand which situations make me stressed or upset.", "I often do not realise what emotion is affecting my behaviour."],
    ["emotionalRegulation", "I can express disagreement without becoming disrespectful.", "When angry, I find it almost impossible to control my response."]
  ];
  eqPairs.forEach((item, index) => {
    addLikert(data, `ex${index}_1`, "eq", item[0], item[1]);
    addLikert(data, `ex${index}_2`, "eq", item[0], item[2], true);
  });

  data.streamRules = getStreamRules();
  return data;
}

function addLikert(data, id, section, key, text, reverse = false) {
  if (data.questions.some(question => question.id === id)) return;
  const question = { id, section, type: "likert", key, text };
  if (reverse) question.reverse = true;
  data.questions.push(question);
}

function addAbility(data, id, key, text, options, answer) {
  if (data.questions.some(question => question.id === id)) return;
  data.questions.push({ id, section: "aptitude", type: "ability", key, text, options, answer });
}

function getStreamRules() {
  return [
    { stream: "Science PCM", keys: ["engineeringTech", "dataScienceAI", "scienceMaths", "abstract", "logicalReasoning", "numerical", "spatial", "infoTech"], description: "Engineering, technology, AI, data, mathematics, architecture and technical problem solving." },
    { stream: "Science PCB", keys: ["healthMedicine", "scienceMaths", "psychology", "empathy", "resilience", "logicalReasoning"], description: "Medicine, allied health, life sciences, psychology, biotechnology, public health and rehabilitation." },
    { stream: "Commerce", keys: ["commerceManagement", "financeAccounting", "actuarialSciences", "administrative", "organizationalSkills", "numerical", "decisionMaking"], description: "Accounts, finance, banking, economics, business, management and entrepreneurship." },
    { stream: "Humanities", keys: ["socialSciencesHumanities", "legal", "governanceAdministration", "educationTraining", "people", "verbal", "languageUsage", "empathy"], description: "Law, civil services, policy, psychology, education, language, social science and communication." },
    { stream: "Design / Creative", keys: ["design", "appliedArts", "mediaCommunication", "performingArts", "creative", "spatial", "marketing"], description: "Design, media, communication, advertising, film, visual arts, UX and creative problem solving." }
  ];
}
