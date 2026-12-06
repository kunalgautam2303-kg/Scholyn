/**
 * Individual programme reviews, based on named official public-institution curricula.
 * These are NOT national rules for every qualification sharing the same course title.
 * Unreviewed expansion profiles must retain their visible framework-depth warning.
 */
const REVIEWED_ON = '2026-10-21';
const NIFT_ADMISSIONS = 'https://nift.ac.in/sites/default/files/2026-08/Admission-Prospectus-2026.pdf';

const REVIEWS = {
  'b-des-fashion-design': {
    programmeUrl: 'https://nift.ac.in/index.php/academics/programmes/undergraduate/fashion-design',
    overview: 'B.Des Fashion Design is a studio-led undergraduate route for developing apparel and fashion ranges. As a documented public-institution example, NIFT combines fashion drawing and range development with pattern making, draping, garment construction, textile surface work and projects. Its published curriculum illustrates one programme, not a universal syllabus for every B.Des degree.',
    duration: 'NIFT describes its Fashion Design B.Des as a four-year programme. Confirm the current duration, campus offering and academic regulations at each target university.',
    eligibility: 'For NIFT B.Des, check the current NIFT admissions prospectus for the Class 12 qualifying-examination, age and entrance-test rules. Other public universities may have different requirements; do not infer a nationwide subject rule from NIFT.',
    subjects: [
      'Fashion drawing, manual and digital illustration, design research and apparel range development',
      'Pattern making, draping, grading and garment construction',
      'Textile history, embroidery, dyeing, printing and surface embellishment',
      'Studio projects, portfolio development, sustainability and industry-linked work'
    ],
    fitGuidance: 'Consider Fashion Design if you want to develop clothing through repeated sketching, prototyping, fittings, fabric decisions and critique. Enjoying fashion trends alone is not the same as enjoying the technical and iterative work of designing garments.',
    reconsiderGuidance: 'Compare Textile Design if fibres, print, colour and fabric structures interest you more than garments; compare Fashion Communication if visual campaigns, styling and fashion media are your stronger interests.',
    careerOptions: [
      'Apparel/fashion design assistant or design-development roles, subject to portfolio and employer requirements',
      'Pattern-development, product-development, surface-embellishment and costume-related work after suitable skill-building',
      'Independent fashion practice or entrepreneurship supported by technical, production and business skills'
    ],
    alternatives: ['B.Des Textile Design for woven, printed and surface-led material work', 'B.Des Fashion Communication for image and media-led fashion practice', 'Apparel Production or related fashion-technology programmes for production systems'],
    counselorPrompts: [
      'Do I enjoy making and revising garments, not just researching fashion trends?',
      'Would I prefer draping and sewing prototypes, textile sampling, or fashion communication?',
      'Can I show sketches, prototypes and process experiments in a portfolio?',
      'Which NIFT campus or other public university actually offers my preferred course this year?',
      'What does the current official entrance and eligibility notice require?'
    ],
    faqs: [
      {question:'Is Fashion Design mainly fashion illustration?', answer:'No. The NIFT programme combines illustration with apparel pattern making, draping, construction, textile work and applied design projects.'},
      {question:'Will I need to make garments?',answer:'At NIFT, garment construction and development are part of the published Fashion Design learning areas. Check the exact curriculum at a different institution.'},
      {question:'What is the NIFT admission route?',answer:'Use the current official NIFT prospectus and admission notices, which specify the applicable B.Des entrance stages and eligibility for the admission cycle.'},
      {question:'What if I prefer textile printing to clothing?',answer:'Compare Textile Design, where weaving, surface design, dyeing and print development receive greater emphasis.'}
    ]
  },
  'b-des-textile-design': {
    programmeUrl: 'https://nift.ac.in/new-delhi/academics/programmes/undergraduate/textile-design',
    overview: 'B.Des Textile Design focuses on creating and developing textile structures, surfaces and materials for apparel, interiors and lifestyle applications. NIFT is a documented public-institution example: its Textile Design curriculum covers weaving, print, dyeing, surface embellishment, material studies and both hand and digital methods. Exact modules vary by institution.',
    duration: 'NIFT identifies its Textile Design B.Des as a four-year programme. Confirm the duration and curriculum at the specific public institution and campus.',
    eligibility: 'For a NIFT B.Des place, verify the current NIFT Class 12 qualification, age limits and entrance rules in the official admissions prospectus. Eligibility at other universities must be checked independently.',
    subjects: [
      'Weaving fundamentals, yarn/fabric structure and woven design development',
      'Hand and digital print design, dyeing, colouration and textile surfaces',
      'Fibres, materials, textile processing, testing and quality considerations',
      'Textile heritage, craft research, sustainable materials, CAD and studio projects'
    ],
    fitGuidance: 'Consider Textile Design if you enjoy manipulating yarn, fabric, colour and texture, testing samples and working through repeated material experiments. This route is distinct from focusing primarily on the styling or construction of garments.',
    reconsiderGuidance: 'Compare Fashion Design if the clothing silhouette and fit matter more than the fabric itself. Compare Accessory Design if you prefer three-dimensional products, material prototypes and user-centred objects.',
    careerOptions: [
      'Textile print, weave or surface-design development roles with suitable practical portfolio evidence',
      'Material research, sampling, trend/colour and textile product-development work',
      'Craft-led design practice and textile entrepreneurship, subject to production and commercial skills'
    ],
    alternatives: ['B.Des Fashion Design for clothing and apparel development', 'B.Des Accessory Design for products and materials beyond textiles', 'Textile Engineering/Technology for manufacturing-process and engineering-focused interests'],
    counselorPrompts: [
      'Would I rather design a textile sample or a complete garment?',
      'Am I interested in making woven, printed and dyed material samples?',
      'Can I maintain a swatch and process portfolio with iterations?',
      'Does the public institution teach the textile technology and craft topics I want?',
      'Which current entrance route and eligibility rules apply?'
    ],
    faqs: [
      {question:'Is Textile Design the same as Fashion Design?',answer:'No. NIFT Textile Design emphasises weave, print, colour, textile structures and materials; Fashion Design focuses more directly on apparel concepts and construction.'},
      {question:'Does Textile Design include technology?',answer:'NIFT documents textile processing, digital tools, material innovation and technical textiles alongside studio and craft practice.'},
      {question:'Is the course only for handloom work?',answer:'No. NIFT describes woven, printed, digitally developed and innovative materials used in apparel, interiors and lifestyle products.'},
      {question:'How should I compare institutions?',answer:'Review each public institution’s studio, laboratory, curriculum, materials access and current official admissions notice.'}
    ]
  },
  'b-des-accessory-design': {
    programmeUrl: 'https://www.nift.ac.in/panchkula/academics/programmes/undergraduate/fashion-and-lifestyle-accessory',
    overview: 'B.Des Accessory Design develops design skills for useful and expressive lifestyle products such as personal accessories, jewellery, bags and other user-centred objects. NIFT is a documented public-institution example; its Fashion and Lifestyle Accessory programme combines research, presentation, materials, prototyping and design studios. The product mix and electives differ across campuses.',
    duration: 'NIFT lists its Accessory Design B.Des as a four-year programme. Confirm duration and programme availability from the target campus’s current official information.',
    eligibility: 'For admission to NIFT B.Des, consult the current official prospectus for Class 12 eligibility, age conditions and assessment stages. Do not carry NIFT-specific admissions rules over to unrelated institutions.',
    subjects: [
      'User research, product design thinking and drawing/presentation techniques',
      'Traditional, new-age and sustainable materials, processes and workshop exploration',
      'Three-dimensional prototyping, product ranges and studio-based design projects',
      'Accessories, jewellery and lifestyle-product applications with craft and industry exposure'
    ],
    fitGuidance: 'Consider Accessory Design if you like making physical objects for real users, experimenting with materials, prototypes and how products are used. It is broader than decorative jewellery making alone.',
    reconsiderGuidance: 'Compare Fashion Design if apparel is your main focus; compare Textile Design if fabrics and surfaces are your primary interest; compare general Product Design where an institution offers a broader industrial-product curriculum.',
    careerOptions: [
      'Accessory or lifestyle-product design and product-development work supported by a portfolio',
      'Jewellery, personal accessories, décor, wearable or other product-category design after relevant specialisation',
      'Independent craft/product design and entrepreneurship requiring materials, production and business knowledge'
    ],
    alternatives: ['B.Des Fashion Design for garment-led practice', 'B.Des Textile Design for fabric development', 'Product or Industrial Design programmes for a wider object and user-interaction focus'],
    counselorPrompts: [
      'Do I enjoy sketching, building and testing physical prototypes?',
      'Am I more interested in jewellery/accessories than garment or textile design?',
      'Can I document user research, material trials and product improvements?',
      'What material workshops and elective options does my preferred NIFT campus offer?',
      'What do the current official admissions and programme pages confirm?'
    ],
    faqs: [
      {question:'Is Accessory Design only jewellery?',answer:'No. NIFT’s documented programme also includes lifestyle products, wearables and broader product-use contexts, with electives varying by campus.'},
      {question:'Will I make prototypes?',answer:'NIFT describes material and techniques work, product studios and hands-on exploration as central elements of the programme.'},
      {question:'What portfolio evidence is useful?',answer:'Record the problem, user, sketches, material trials, prototypes and improvements; check the actual institution’s admissions and portfolio requirements.'},
      {question:'Does every campus teach the same electives?',answer:'No. NIFT explicitly notes that accessory-related electives differ across campuses; check the particular campus listing.'}
    ]
  }
};

export const originalProgrammeReviewIds = Object.freeze(Object.keys(REVIEWS).sort());

export function applyReviewedCourseSpecificity(course) {
  const details = REVIEWS[course.id];
  if (!details) return course;
  const { programmeUrl, faqs: detailFaqs, ...fields } = details;
  const sources = [
    {name: 'NIFT — Official programme curriculum', url: programmeUrl, sourceType: 'official-page', claims: ['published subject areas and design practice at NIFT']},
    {name: 'NIFT — Admissions Prospectus 2026', url: NIFT_ADMISSIONS, sourceType: 'official-pdf', claims: ['NIFT B.Des programme, duration and admission guidance']}
  ];
  return {
    ...course,
    ...fields,
    faqs: [...detailFaqs, ...course.faqs.slice(0, course.faqs.length - detailFaqs.length)],
    evidenceScope: 'NIFT public-institution programme example; not universal national eligibility or curriculum',
    courseSpecificity: 'programme-reviewed',
    programmeExampleLabel: 'NIFT programme example',
    sources,
    primarySources: sources.map(source => source.url),
    lastVerifiedAt: REVIEWED_ON,
    nextReviewAt: '2027-01-21'
  };
}
