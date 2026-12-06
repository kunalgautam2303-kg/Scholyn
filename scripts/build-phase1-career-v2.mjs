import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from './write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const REVIEWED = new Set(['design', 'engineering', 'media', 'medicine', 'performing-arts', 'psychology', 'pure-sciences-research', 'sports', 'vocational-skills']);
const VERIFIED_AT = '2026-08-23';
const NEXT_REVIEW = '2027-02-23';
const STATUS = 'official-source-enriched';

const SOURCE_PACKS = {
  'actuarial-sciences': [['iai-exams','Institute of Actuaries of India — Actuarial Exams','https://actuariesindia.org/actuarial-exams','professional-body','Professional actuarial examination and qualification pathway in India.']],
  'allied-medicine': [['ncahp-act','National Commission for Allied and Healthcare Professions Act, 2021','https://www.indiacode.nic.in/handle/123456789/16824','government','Statutory allied and healthcare professions framework in India.'],['rci-categories','Rehabilitation Council of India — Categories U/S 19','https://rehabcouncil.nic.in/categories-u-s-19/','regulator','Registration framework for rehabilitation professions covered by RCI.']],
  'animation-graphics': [['nid-programmes','National Institute of Design — Programmes','https://www.nid.edu/academics/programmes','official-institute','Design, animation and visual communication education routes.']],
  'applied-arts': [['nid-programmes','National Institute of Design — Programmes','https://www.nid.edu/academics/programmes','official-institute','Visual communication and creative design education routes.']],
  architecture: [['coa','Council of Architecture','https://coa.gov.in/','regulator','Architecture education standards and professional registration in India.']],
  aviation: [['dgca','Directorate General of Civil Aviation','https://www.dgca.gov.in/digigov-portal/','regulator','Civil aviation licensing and safety framework.'],['aai','Airports Authority of India','https://www.aai.aero/','government','Airport and air-navigation services and recruitment context.']],
  'cabin-crew': [['dgca','Directorate General of Civil Aviation','https://www.dgca.gov.in/digigov-portal/','regulator','Civil aviation safety and operator requirements relevant to cabin operations.']],
  'civil-services': [['upsc-cse','Union Public Service Commission — Civil Services Examination','https://upsc.gov.in/examinations/active-exams','government','Official recruitment framework for all-India and central civil services.']],
  'commerce-accounts': [['icai','Institute of Chartered Accountants of India','https://www.icai.org/','professional-body','Chartered Accountancy professional pathway.'],['icmai','Institute of Cost Accountants of India','https://icmai.in/','professional-body','Cost and Management Accountancy professional pathway.'],['icsi','Institute of Company Secretaries of India','https://www.icsi.edu/','professional-body','Company Secretary professional pathway.']],
  'computer-application-it': [['aicte','AICTE','https://www.aicte-india.org/','regulator','Technical education framework in India.'],['nielit','NIELIT','https://www.nielit.gov.in/','government','Government-backed computing and electronics education/skills context.']],
  'culinary-arts': [['nchmct','National Council for Hotel Management and Catering Technology','https://nchm.gov.in/','government','Hospitality and culinary education pathways in India.']],
  'data-science-artificial-intelligence': [['aicte','AICTE','https://www.aicte-india.org/','regulator','Technical education framework for AI/data programmes.'],['indiaai','IndiaAI','https://indiaai.gov.in/','government','Government of India AI ecosystem and skills context.']],
  defense: [['upsc-defence','UPSC — NDA/CDS active examinations','https://upsc.gov.in/examinations/active-exams','government','Official defence officer-entry examinations and current notifications.']],
  design: [['nid-programmes','National Institute of Design — Programmes','https://www.nid.edu/academics/programmes','official-institute','Official design education and specialisation context.'],['uceed','UCEED — IIT Bombay','https://www.uceed.iitb.ac.in/','official-institute','Official undergraduate design entrance context for participating institutes.']],
  engineering: [['aicte','AICTE','https://www.aicte-india.org/','regulator','Technical education framework relevant to engineering programmes in India.']],
  'distribution-logistics': [['lsc','Logistics Sector Skill Council','https://lsc-india.com/','professional-body','Logistics sector skill and occupational framework.']],
  economics: [['ugc','University Grants Commission','https://www.ugc.gov.in/','regulator','Higher-education framework in India.'],['rbi','Reserve Bank of India','https://www.rbi.org.in/','government','Economic, banking and policy research context.']],
  'education-training': [['ncte','National Council for Teacher Education','https://ncte.gov.in/Website/index.aspx','regulator','Teacher-education standards and recognised programmes.'],['ncert','NCERT','https://ncert.nic.in/','government','School education and curriculum context.']],
  entrepreneurship: [['startup-india','Startup India','https://www.startupindia.gov.in/','government','Government of India startup and entrepreneurship ecosystem.']],
  'ethical-hacking': [['cert-in','CERT-In','https://www.cert-in.org.in/','government','National cybersecurity incident-response and vulnerability-management context.']],
  'film-making': [['ftii','Film and Television Institute of India','https://ftii.ac.in/citizen-charter','official-institute','Official film/television specialisations and education context.']],
  'finance-banking': [['rbi','Reserve Bank of India','https://www.rbi.org.in/','government','Banking and financial-system context.'],['sebi','Securities and Exchange Board of India','https://www.sebi.gov.in/','regulator','Securities-market regulatory context.'],['nism','NISM','https://www.nism.ac.in/','official-institute','Securities-market education and certification context.']],
  'food-agriculture': [['icar','Indian Council of Agricultural Research — Agricultural Education','https://icar.gov.in/en/agricultural-education-division','government','Agricultural education and research framework.'],['fssai','FSSAI','https://www.fssai.gov.in/','regulator','Food safety and standards context.']],
  geography: [['survey-india','Survey of India','https://surveyofindia.gov.in/','government','National mapping and surveying authority.'],['iirs','Indian Institute of Remote Sensing, ISRO','https://www.iirs.gov.in/','official-institute','Geospatial, remote-sensing and GIS education/research context.']],
  'hotel-management': [['nchmct','National Council for Hotel Management and Catering Technology','https://nchm.gov.in/','government','Hospitality education and training pathways.']],
  'international-relations': [['mea','Ministry of External Affairs','https://www.mea.gov.in/','government','Foreign policy, diplomacy and international-affairs context.'],['upsc','UPSC','https://upsc.gov.in/','government','Indian Foreign Service recruitment route through CSE.']],
  language: [['ciil','Central Institute of Indian Languages','https://ciil.org/','government','Language research, teaching and linguistic-development context.']],
  law: [['bci','Bar Council of India','https://www.barcouncilofindia.org/','regulator','Legal education and advocate regulation in India.']],
  'life-science-environment': [['csir','CSIR','https://www.csir.res.in/','government','Scientific research ecosystem.'],['moefcc','Ministry of Environment, Forest and Climate Change','https://moef.gov.in/','government','Environment, conservation and policy context.']],
  management: [['aicte','AICTE','https://www.aicte-india.org/','regulator','Management and technical-education framework.']],
  'marketing-advertising': [['aicte','AICTE','https://www.aicte-india.org/','regulator','Management education context relevant to marketing programmes.']],
  'maths-statistics': [['isi','Indian Statistical Institute','https://www.isical.ac.in/','official-institute','Statistics, mathematics and quantitative education/research context.'],['ugc','University Grants Commission','https://www.ugc.gov.in/','regulator','Higher-education framework in India.']],
  'media': [['iimc-overview','Indian Institute of Mass Communication — Overview','https://iimc.gov.in/overview','official-institute','Official media, journalism and communication education context in India.']],
  'medicine': [
    ['nmc-rules','National Medical Commission — Rules & Regulations','https://nmc.org.in/page/rules-regulations-rules-regulations-nmc','regulator','Medical education and recognised qualification framework where NMC governs the profession.'],
    ['ncahp-act-medicine','National Commission for Allied and Healthcare Professions Act, 2021','https://www.indiacode.nic.in/handle/123456789/16824','government','Statutory allied and healthcare professions framework where applicable.'],
    ['inc','Indian Nursing Council','https://www.indiannursingcouncil.org/','regulator','Official nursing education and training standards context.'],
    ['vci','Veterinary Council of India','https://vci.dahd.gov.in/','regulator','Veterinary education, recognition and registration context.'],
    ['ndc','National Dental Commission','https://dciindia.gov.in/GazetteList.aspx','regulator','Current dental education, qualification and registration framework under the National Dental Commission.'],
    ['pci','Pharmacy Council of India','https://www.pci.gov.in/en/','regulator','Pharmacy education, pharmacist training and professional standards context.']
  ],
  'performing-arts': [['sna','Sangeet Natak Akademi','https://www.sangeetnatak.gov.in/','government','Government-supported national performing-arts ecosystem covering music, dance and drama.']],
  'psychology': [
    ['rci-psych-categories','Rehabilitation Council of India — Categories U/S 19','https://rehabcouncil.nic.in/categories-u-s-19/','regulator','Clinical and rehabilitation psychology regulation context where RCI registration applies.'],
    ['rci-psych-programmes','Rehabilitation Council of India — Regular Mode Programmes','https://rehabcouncil.nic.in/regular-mode/','regulator','Current RCI-recognised clinical and rehabilitation psychology programme context.']
  ],
  'pure-sciences-research': [['iiser-admissions','IISER Admissions','https://iiseradmission.in/','official-institute','Official science education and research-oriented undergraduate admission context.']],
  'sports': [
    ['sai-courses','Sports Authority of India — Courses','https://sportsauthorityofindia.nic.in/sai_new/courses','government','Official sports education, coaching and sports-science training context.'],
    ['sai-coach-education','Sports Authority of India — Coach Education Programme','https://sportsauthorityofindia.nic.in/sai_new/coach-education-programme','government','Official coach-education context.']
  ],
  'vocational-skills': [['dgt-cts','Directorate General of Training — Craftsmen Training Scheme','https://dgt.gov.in/en/CTS','government','Government vocational training framework and NSQF-aligned trade context.']]

};

function key(domainId, careerId){return `${domainId}/${careerId}`;}
function clean(v){return String(v??'').replace(/\s+/g,' ').trim();}
function unique(values){return [...new Set((values||[]).flat().map(v=>typeof v==='string'?clean(v):v).filter(Boolean))];}
function title(v){return clean(v).replace(/\b\w/g,c=>c.toUpperCase());}
function focusFromOverview(v){const first=clean(v).split(/[.!?]/)[0];return first.replace(/^.*?\b(?:focus(?:es|ed)? on|centred on|centered on|speciali[sz](?:es|ed)? in|work(?:s)? on|handle(?:s)?|manage(?:s)?|create(?:s)?|design(?:s)?|analyse(?:s)?|analyze(?:s)?|support(?:s)?|provide(?:s)?)\b/i,'').replace(/^\s*(?:the|a|an)\s+/i,'').trim();}

const FOCUS = {
  'actuarial-sciences/actuary':'quantifying financial uncertainty using probability, statistics and actuarial models for insurance, pensions and long-term risk decisions',
  'actuarial-sciences/risk-analyst':'identifying, measuring and reporting market, credit, operational or enterprise risk exposures for organisational decisions',
  'actuarial-sciences/insurance-underwriter':'evaluating insurance applications, exposure, coverage terms and pricing decisions before a policy is accepted',
  'allied-medicine/physiotherapist':'movement, pain, physical function and exercise-based rehabilitation',
  'allied-medicine/medical-laboratory-technologist':'laboratory testing of blood, tissue and other specimens for clinical diagnosis',
  'allied-medicine/radiographer':'diagnostic radiographic imaging, patient positioning and radiation-safe image acquisition',
  'allied-medicine/occupational-therapist':'independence in daily activities through therapeutic activity, adaptation and assistive strategies',
  'allied-medicine/audiologist':'hearing assessment, auditory rehabilitation and hearing-device services',
  'allied-medicine/speech-therapist':'assessment and therapy for speech, language, communication and swallowing disorders',
  'allied-medicine/optometrist':'vision assessment, refractive correction and primary eye-care support',
  'allied-medicine/biomedical-scientist':'laboratory investigation of disease mechanisms, biomarkers and biological samples',
  'allied-medicine/genetic-counselor':'genetic risk assessment, family-history interpretation and counselling around inherited conditions and testing',
  'allied-medicine/healthcare-administrator':'hospital or healthcare-service operations, quality, patient flow, staffing and resource management',
  'allied-medicine/medical-coder':'translation of clinical documentation into standard diagnostic and procedure codes for health information and reimbursement workflows',
  'allied-medicine/sonographer':'diagnostic ultrasound image acquisition using acoustic imaging, real-time scanning and Doppler techniques',
  'allied-medicine/operation-theatre-technologist':'sterile operating-theatre preparation, surgical equipment and intraoperative support',
  'allied-medicine/dialysis-technologist':'haemodialysis equipment, patient monitoring and renal-replacement treatment support',
  'allied-medicine/physician-assistant':'delegated clinical assessment, documentation, care coordination and follow-up under physician supervision',
  'allied-medicine/paramedic':'advanced pre-hospital emergency care and time-critical patient stabilisation',
  'animation-graphics/animator':'frame-by-frame or rig-based movement, timing and performance for animated screen content',
  'animation-graphics/vfx-artist':'digital visual-effects integration, compositing and synthetic imagery for live-action or screen production',
  'animation-graphics/graphic-designer':'visual communication through typography, layout, image and graphic systems for brands, information and media',
  'applied-arts/illustrator':'original drawn or digitally rendered imagery used to explain, narrate or communicate ideas',
  'applied-arts/fine-artist':'independent artistic practice producing original work for cultural, gallery, commission or exhibition contexts',
  'applied-arts/art-director':'visual direction and creative leadership that keeps campaign, publication or production assets coherent to a concept',
  'architecture/architect':'building design, spatial planning, technical coordination and statutory documentation for habitable structures',
  'architecture/interior-architect':'interior spatial architecture, material systems, circulation and technical transformation of existing or new building interiors',
  'architecture/urban-planner':'land-use planning, development control, infrastructure coordination and policy for cities and settlements',
  'architecture/landscape-architect':'planning and design of outdoor spaces, landscape systems, planting, terrain and public realm',
  'architecture/sustainable-design-consultant':'environmental performance, resource efficiency and sustainability strategies for buildings and development projects',
  'architecture/conservation-architect':'documentation, conservation and adaptive reuse of heritage buildings and historically significant built fabric',
  'architecture/urban-designer':'three-dimensional form, public realm, street networks and spatial quality at neighbourhood or city scale',
  'architecture/regional-planner':'spatial development, settlement systems and infrastructure planning across districts or multi-city regions',
  'architecture/transportation-planner':'mobility demand, transport networks, accessibility and movement planning for people and goods',
  'architecture/housing-planner':'housing supply, settlement planning, affordability, standards and residential development policy',
  'architecture/industrial-planner':'industrial land use, production-area layout, infrastructure and location planning for industrial development',
  'architecture/architectural-technologist':'technical building design, construction detailing, specifications and digital production information',
  'architecture/building-information-modeling-specialist':'BIM models, coordinated building information, clash resolution and digital construction data workflows',
  'architecture/construction-planner':'construction sequencing, schedules, resources and delivery planning for building projects',
  'architecture/smart-city-planner':'urban systems, digital infrastructure, data-enabled services and integrated smart-city development planning',
  'aviation/commercial-pilot':'safe aircraft operation, flight planning, cockpit decision-making and licensed commercial flying',
  'aviation/air-traffic-controller':'separation, sequencing and safe movement of aircraft through controlled airspace and airport traffic',
  'aviation/aviation-manager':'airport or airline operations, service delivery, compliance, resources and commercial coordination',
  'cabin-crew/cabin-crew-member':'passenger safety, emergency procedures, onboard service and cabin operations during flights',
  'cabin-crew/flight-purser':'senior cabin leadership, crew coordination, safety oversight and service delivery on a flight',
  'cabin-crew/airline-ground-staff':'check-in, boarding, baggage, passenger assistance and airport ground-service workflows',
  'civil-services/ias-officer':'public administration, policy implementation, district/state governance and executive decision-making',
  'civil-services/ips-officer':'policing leadership, law and order, investigation, public safety and security administration',
  'civil-services/ifs-officer':'diplomacy, foreign policy, consular work and representation of India abroad',
  'commerce-accounts/chartered-accountant':'audit, financial reporting, taxation, assurance and regulated Chartered Accountancy practice',
  'commerce-accounts/cost-accountant':'cost measurement, management accounting, budgeting and profitability analysis',
  'commerce-accounts/tax-consultant':'tax compliance, filing, interpretation and advisory for individuals or organisations',
  'computer-application-it/software-developer':'designing, coding, testing and maintaining software applications and services',
  'computer-application-it/cloud-engineer':'cloud infrastructure, compute, storage, networking, deployment and platform automation',
  'computer-application-it/it-support-specialist':'user-facing diagnosis and resolution of computer, software, device and network support issues',
  'culinary-arts/chef':'menu execution, food preparation, kitchen coordination and culinary production',
  'culinary-arts/pastry-chef':'baking, pastry, desserts, breads, chocolate and confectionery production',
  'culinary-arts/food-entrepreneur':'building and operating a food product, restaurant, delivery, catering or culinary business',
  'data-science-artificial-intelligence/data-scientist':'statistical analysis, experimentation and predictive modelling used to derive decisions from data',
  'data-science-artificial-intelligence/artificial-intelligence-engineer':'engineering AI-enabled systems, model integration and intelligent application capabilities',
  'data-science-artificial-intelligence/machine-learning-engineer':'training, deploying, monitoring and scaling machine-learning models in production systems',
  'data-science-artificial-intelligence/data-analyst':'cleaning, querying, summarising and visualising data to answer defined operational or business questions',
  'data-science-artificial-intelligence/business-analyst':'translating business needs into requirements, process analysis and evidence-backed recommendations',
  'defense/army-officer':'leadership of land-force personnel, military operations, training and Army unit responsibilities',
  'defense/naval-officer':'maritime defence leadership across ships, submarines, naval aviation, engineering or logistics branches',
  'defense/air-force-officer':'air-power leadership across flying, technical and ground-duty Air Force branches',
  'distribution-logistics/supply-chain-manager':'end-to-end sourcing, inventory, production flow, supplier coordination and distribution planning',
  'distribution-logistics/logistics-coordinator':'transport, dispatch, shipment documentation and delivery-schedule coordination',
  'distribution-logistics/warehouse-manager':'storage operations, inventory accuracy, warehouse safety, picking, packing and dispatch teams',
  'economics/economist':'economic modelling, market or policy analysis and interpretation of economic evidence',
  'economics/policy-analyst':'evaluation of public problems, programmes and policy options using research and evidence',
  'economics/development-economist':'economic analysis of poverty, health, education, labour and inclusive development outcomes',
  'education-training/school-teacher':'classroom teaching, lesson planning, subject instruction, assessment and student learning support',
  'education-training/career-counselor':'career decision support through student interviews, career research, assessments and education-pathway guidance',
  'education-training/instructional-designer':'design of learning objectives, course structure, instructional content, activities and assessment experiences',
  'entrepreneurship/startup-founder':'creating and scaling a new venture through problem selection, product, customers, finance and team building',
  'entrepreneurship/social-entrepreneur':'building a financially sustainable venture around a defined social or environmental outcome',
  'entrepreneurship/family-business-manager':'professionalising, operating and growing an existing family-owned enterprise across generations',
  'ethical-hacking/ethical-hacker':'authorised security testing to identify and demonstrate weaknesses before malicious attackers exploit them',
  'ethical-hacking/penetration-tester':'scoped exploitation and reporting of vulnerabilities in networks, applications or systems',
  'ethical-hacking/security-analyst':'monitoring, investigating and reducing security risks across an organisation',
  'ethical-hacking/security-engineer':'engineering security controls, infrastructure and technical safeguards into systems',
  'ethical-hacking/soc-analyst':'security-operations-centre monitoring, alert triage and incident escalation',
  'ethical-hacking/incident-responder':'containment, investigation, eradication and recovery during cybersecurity incidents',
  'ethical-hacking/digital-forensics-analyst':'preservation, examination and interpretation of digital evidence after incidents or investigations',
  'ethical-hacking/security-architect':'security architecture, control design and risk-informed technical patterns across enterprise systems',
  'ethical-hacking/application-security-engineer':'secure software development, code/application testing and remediation of application vulnerabilities',
  'ethical-hacking/cloud-security-engineer':'security configuration, identity, monitoring and controls across cloud platforms and workloads',
  'ethical-hacking/malware-analyst':'reverse engineering and behavioural analysis of malicious software',
  'ethical-hacking/cybersecurity-consultant':'security assessment, risk advice and improvement programmes for client organisations',
  'film-making/film-director':'creative interpretation and direction of performance, staging and storytelling across a film production',
  'film-making/screenwriter':'screen story structure, scenes, dialogue and screenplay development',
  'film-making/cinematographer':'camera, lens, lighting, exposure and visual-image decisions for screen storytelling',
  'film-making/video-editor':'selection and arrangement of video, sound and timing into coherent edited content',
  'film-making/sound-engineer':'recording, editing, mixing and technical management of sound for screen or media production',
  'film-making/documentary-filmmaker':'research-driven nonfiction storytelling, field production and documentary editorial decisions',
  'film-making/film-producer':'financing, budgeting, scheduling, rights, staffing and delivery of a film production',
  'film-making/production-designer':'visual world, sets, locations, props and production-design language for screen stories',
  'film-making/film-editor':'narrative assembly, shot selection, pacing and continuity for film storytelling',
  'film-making/assistant-director':'set operations, shooting schedules, call sheets and coordination of production departments',
  'finance-banking/financial-analyst':'financial statements, forecasts, valuation inputs and performance analysis for business or investment decisions',
  'finance-banking/investment-banker':'capital raising, mergers and acquisitions, transaction execution and corporate finance advisory',
  'finance-banking/equity-research-analyst':'company and sector research, financial models, valuation and investment views on listed equities',
  'finance-banking/asset-manager':'investment strategy and oversight of pooled or institutional assets against defined mandates',
  'finance-banking/portfolio-manager':'security selection, portfolio construction, allocation and risk management for client or fund portfolios',
  'finance-banking/wealth-manager':'holistic financial and investment advice for affluent individual or family clients',
  'finance-banking/financial-planner':'goal-based personal financial planning across cash flow, protection, investment, retirement and tax considerations',
  'finance-banking/credit-analyst':'assessment of borrower repayment capacity, credit risk, financial health and lending exposure',
  'finance-banking/risk-analyst':'measurement and monitoring of financial, market, credit or operational risk exposures',
  'finance-banking/treasury-analyst':'cash, liquidity, funding, foreign-exchange and short-term financial risk management',
  'finance-banking/fintech-analyst':'analysis of digital financial products, payments, lending, platforms and technology-enabled financial services',
  'finance-banking/banking-officer':'branch, customer, credit, operations or service responsibilities within a regulated banking institution',
  'food-agriculture/agricultural-scientist':'research on crops, farming systems, productivity, resilience and agricultural technologies',
  'food-agriculture/agronomist':'crop production, soil-crop management and field practices used to improve agricultural yield and sustainability',
  'food-agriculture/agricultural-engineer':'engineering of farm machinery, irrigation, structures, post-harvest systems and agricultural technology',
  'food-agriculture/horticulturist':'cultivation, production and management of fruits, vegetables, flowers and ornamental crops',
  'food-agriculture/food-technologist':'food processing, formulation, preservation, quality and manufacturing technology',
  'food-agriculture/dairy-technologist':'milk processing, dairy-product manufacturing, quality and cold-chain operations',
  'food-agriculture/fisheries-scientist':'aquatic-resource science, fish production, aquaculture and fisheries management',
  'food-agriculture/forestry-professional':'forest management, silviculture, conservation, timber resources and ecosystem stewardship',
  'food-agriculture/soil-scientist':'soil properties, fertility, classification, nutrient management and land productivity',
  'food-agriculture/agricultural-economist':'farm economics, agricultural markets, policy, prices and resource-allocation analysis',
  'food-agriculture/environmental-scientist':'measurement and analysis of environmental quality, pollution, ecosystems and regulatory impacts',
  'food-agriculture/sustainability-consultant':'organisational sustainability strategy, environmental performance and resource-impact improvement',
  'geography/geographer':'spatial patterns, places, human-environment relationships and geographic research',
  'geography/gis-analyst':'GIS-based spatial analysis, layer management, geoprocessing and map outputs for defined geographic questions',
  'geography/cartographer':'map design, cartographic generalisation, visual hierarchy and communication of spatial information',
  'geography/remote-sensing-analyst':'satellite or airborne imagery processing, spectral interpretation and earth-observation analysis',
  'geography/urban-geographer':'spatial research on cities, neighbourhoods, population, land use and urban change',
  'geography/environmental-geographer':'spatial analysis of ecosystems, hazards, resources and human-environment interactions',
  'geography/geospatial-data-analyst':'cleaning, integrating, querying and modelling location datasets for spatial decision support',
  'geography/surveying-specialist':'measurement of land, boundaries, coordinates, elevation and site geometry using surveying methods',
  'geography/mapping-technician':'production, updating and quality control of map datasets and cartographic outputs',
  'geography/location-intelligence-analyst':'commercial or operational decisions using customer, site, mobility and market-location data',
  'hotel-management/hotel-manager':'overall hotel operations, commercial performance, service standards and department coordination',
  'hotel-management/front-office-manager':'reception, reservations, check-in/out, room inventory and front-desk guest operations',
  'hotel-management/food-beverage-manager':'restaurant, bar, banquet and food-service operations, cost control and service quality',
  'hotel-management/housekeeping-manager':'room readiness, cleanliness standards, linen, housekeeping staffing and inspection',
  'hotel-management/revenue-manager':'hotel pricing, demand forecasting, channel inventory and revenue optimisation',
  'hotel-management/event-manager':'planning and delivery of events through vendors, venues, schedules, budgets and guest/client requirements',
  'hotel-management/travel-consultant':'trip planning, itineraries, travel products, reservations and traveller advice',
  'hotel-management/tour-manager':'on-ground coordination of group tours, itineraries, suppliers and traveller experience',
  'hotel-management/tourism-officer':'destination development, tourism programmes, promotion and public tourism administration',
  'hotel-management/resort-manager':'integrated resort operations across accommodation, recreation, food service and guest experience',
  'hotel-management/guest-relations-manager':'personalised guest communication, issue resolution, loyalty and experience management',
  'hotel-management/hospitality-entrepreneur':'creating and operating an independent hospitality, accommodation, food-service or experience business',
  'international-relations/diplomat':'official representation, negotiation, reporting and consular or foreign-policy work between states',
  'international-relations/international-relations-specialist':'analysis and coordination of cross-border political, institutional and international-affairs issues',
  'international-relations/foreign-policy-analyst':'research and analysis of foreign-policy choices, international events and strategic implications',
  'international-relations/geopolitical-analyst':'country, conflict, power, security and geopolitical risk analysis',
  'international-relations/international-development-professional':'development programmes, aid, capacity building and international social/economic outcomes',
  'international-relations/international-trade-specialist':'trade policy, market access, cross-border commerce and international trade rules',
  'international-relations/international-organisation-officer':'programme, policy or administrative work inside multilateral or international institutions',
  'international-relations/political-risk-analyst':'assessment of political, regulatory, security and country risks affecting organisations or investments',
  'international-relations/global-affairs-researcher':'research on transnational political, economic, security or institutional issues',
  'international-relations/humanitarian-programme-officer':'humanitarian programme planning, coordination, protection and emergency-response delivery',
  'language/translator':'written transfer of meaning between languages while preserving accuracy, purpose and register',
  'language/interpreter':'real-time or consecutive spoken/signed transfer of meaning between languages',
  'language/linguist':'scientific analysis of language structure, use, variation and change',
  'language/foreign-language-teacher':'instruction, practice and assessment that develops learners’ proficiency in another language',
  'language/localization-specialist':'adaptation of software, products and content for language, culture and local-market requirements',
  'language/language-content-writer':'creation and editing of audience-specific written content in a target language',
  'language/lexicographer':'research, definition and organisation of words, meanings and usage for dictionaries or lexical resources',
  'language/language-researcher':'systematic research into language data, use, acquisition, variation or linguistic phenomena',
  'language/subtitling-specialist':'timed translation or transcription of audiovisual dialogue into readable on-screen subtitles',
  'language/language-trainer':'practical language instruction for professional, conversational or workplace communication goals',
  'law/lawyer':'legal advice, representation, drafting and dispute or transaction work across a chosen area of law',
  'law/corporate-lawyer':'corporate transactions, governance, contracts, restructuring and company legal risk',
  'law/criminal-lawyer':'criminal cases, bail, evidence, trial procedure and defence or prosecution advocacy',
  'law/civil-lawyer':'civil disputes, property, contracts, torts and remedies between private parties',
  'law/constitutional-lawyer':'constitutional rights, government powers, judicial review and public-law litigation',
  'law/cyber-lawyer':'technology, data, online conduct, cybercrime and digital-platform legal issues',
  'law/intellectual-property-lawyer':'trademarks, copyright, patents, designs and protection/licensing of intellectual assets',
  'law/tax-lawyer':'tax law, assessments, disputes, structuring and tax-related legal advice',
  'law/environmental-lawyer':'environmental regulation, clearances, pollution, conservation and environmental disputes',
  'law/labour-lawyer':'employment, industrial relations, workplace rights and labour-law disputes',
  'law/judge':'judicial hearing, interpretation of law, evaluation of evidence and reasoned adjudication',
  'law/legal-advisor':'ongoing legal advice, risk review and decision support for an organisation or client',
  'law/legal-consultant':'specialist project-based legal analysis, advisory and compliance support',
  'law/public-prosecutor':'state prosecution of criminal cases, evidence presentation and public-interest criminal advocacy',
  'law/legal-journalist':'reporting and explanation of courts, legislation, legal institutions and legal developments',
  'law/human-rights-lawyer':'rights-based advocacy, litigation and legal work involving civil, political or social rights',
  'law/international-lawyer':'cross-border public or private legal matters involving treaties, jurisdictions or international transactions',
  'law/arbitrator':'neutral adjudication of private disputes through arbitration proceedings and awards',
  'law/company-law-specialist':'company law, statutory corporate compliance, governance and Companies Act matters',
  'law/litigation-specialist':'court strategy, pleadings, evidence and management of contested legal proceedings',
  'life-science-environment/biologist':'scientific study of living organisms, biological processes and experimental evidence',
  'life-science-environment/ecologist':'relationships among organisms, populations, communities and ecosystems',
  'life-science-environment/environmental-scientist':'environmental measurement, pollution analysis, impact assessment and environmental quality',
  'life-science-environment/wildlife-biologist':'biology, populations, habitat and conservation of wild animal species',
  'life-science-environment/microbiologist':'microorganisms, microbial processes, laboratory culture and microbiological analysis',
  'life-science-environment/biotechnologist':'use of biological systems, cells or molecules to develop processes and products',
  'life-science-environment/biochemist':'chemical processes, molecules and reactions within living systems',
  'life-science-environment/geneticist':'genes, inheritance, genetic variation and molecular or population genetics',
  'life-science-environment/conservation-scientist':'science-based protection, restoration and management of habitats, species and natural resources',
  'life-science-environment/marine-biologist':'biology and ecology of marine organisms and ocean ecosystems',
  'life-science-environment/environmental-consultant':'client-facing assessment and advice on environmental compliance, impact and improvement',
  'life-science-environment/sustainability-analyst':'measurement and analysis of organisational sustainability, emissions, resources and ESG-related performance',
  'management/business-manager':'overall business performance, resource allocation, teams and cross-functional operating decisions',
  'management/marketing-manager':'marketing strategy, customer demand, campaigns, budgets and channel performance',
  'management/human-resource-manager':'workforce planning, hiring, employee relations, performance and people policy',
  'management/financial-manager':'financial planning, reporting, controls, budgets and capital or cash decisions inside an organisation',
  'management/operations-manager':'process, capacity, service delivery, productivity and day-to-day operational performance',
  'management/business-analyst':'business requirements, process analysis and evidence-backed recommendations for change',
  'management/management-consultant':'structured diagnosis and advisory projects that improve strategy, organisation or operations for clients',
  'management/investment-banker':'capital raising, transactions, valuation and M&A advisory within investment banking',
  'management/entrepreneur':'creating, financing, operating and growing an independent venture under uncertainty',
  'management/product-manager':'product strategy, customer problems, roadmap priorities and cross-functional product decisions',
  'management/project-manager':'scope, schedule, budget, risks, dependencies and stakeholder coordination for time-bounded projects',
  'management/retail-manager':'store or retail-channel operations, sales, staffing, inventory and customer experience',
  'management/supply-chain-manager':'sourcing, planning, inventory, supplier and distribution decisions across a supply chain',
  'management/digital-marketing-manager':'digital acquisition, content, paid media, funnels and online campaign performance',
  'management/international-business-manager':'cross-border markets, trade, partnerships and international business operations',
  'management/sales-manager':'sales targets, pipeline, territory, team coaching and customer acquisition performance',
  'management/brand-manager':'brand positioning, portfolio decisions, consumer perception and integrated brand activity',
  'management/strategy-manager':'corporate strategy, strategic priorities, market choices and long-term business planning',
  'management/healthcare-manager':'healthcare-service operations, quality, staffing, resources and patient-service performance',
  'management/event-manager':'commercial event planning, venues, vendors, budgets and operational delivery',
  'marketing-advertising/marketing-manager':'marketing strategy, customer demand, campaigns, budgets and channel performance',
  'marketing-advertising/advertising-executive':'campaign coordination, client briefs, creative/media delivery and advertising account execution',
  'marketing-advertising/brand-manager':'brand positioning, identity, portfolio activity and consumer perception',
  'marketing-advertising/digital-marketing-manager':'online acquisition, content, paid media, funnels and digital campaign performance',
  'marketing-advertising/media-planner':'audience, channel, reach, frequency and media-budget planning across advertising platforms',
  'marketing-advertising/copywriter':'persuasive written concepts, headlines, scripts and campaign copy for defined audiences',
  'marketing-advertising/market-research-analyst':'consumer and market research, survey/data analysis and insight generation for marketing decisions',
  'marketing-advertising/social-media-manager':'platform content, community, publishing calendar and social-channel performance',
  'marketing-advertising/performance-marketing-specialist':'measurable paid acquisition, conversion optimisation, attribution and campaign return',
  'marketing-advertising/creative-strategist':'creative insight, audience framing and concept strategy that connects briefs with campaign ideas',
  'maths-statistics/mathematician':'mathematical structures, proofs, abstract or applied models and formal quantitative reasoning',
  'maths-statistics/statistician':'statistical study design, inference, estimation and interpretation of data under uncertainty',
  'maths-statistics/data-analyst':'data cleaning, querying, summarisation and visualisation for defined questions',
  'maths-statistics/operations-research-analyst':'optimisation, simulation and quantitative decision models for complex operational systems',
  'maths-statistics/biostatistician':'statistical design and analysis of biomedical, clinical and public-health data',
  'maths-statistics/quantitative-analyst':'mathematical and statistical models for financial pricing, trading, risk or investment decisions',
  'maths-statistics/actuarial-analyst':'actuarial calculations, assumptions and risk analysis supporting insurance or pension work',
  'maths-statistics/mathematical-modeller':'translation of real systems into mathematical representations for explanation, simulation or prediction',
  'maths-statistics/statistical-programmer':'programming, data pipelines and validated statistical outputs for research or regulated analysis',
  'maths-statistics/research-statistician':'advanced statistical methodology, study design and research-focused quantitative analysis',
  'engineering/computer-science-engineer':"computing systems, algorithms, software architecture and the engineering of reliable digital products",
  'engineering/information-technology-engineer':"enterprise IT infrastructure, applications, systems integration, service reliability and technology operations",
  'engineering/artificial-intelligence-engineer':"designing and integrating AI models, intelligent services and production AI capabilities into usable systems",
  'engineering/data-science-engineer':"engineering reliable data pipelines, feature systems, model-ready datasets, analytical services and production data platforms",
  'engineering/machine-learning-engineer':"training, deploying, monitoring and scaling machine-learning models and their production inference systems",
  'engineering/software-engineer':"designing, building, testing and maintaining software systems, applications and services across their lifecycle",
  'engineering/mechanical-engineer':"mechanical systems, machines, thermal processes, materials, manufacturing and physical product engineering",
  'engineering/civil-engineer':"planning, design, construction and maintenance of infrastructure such as buildings, roads, water systems and public works",
  'engineering/electrical-engineer':"electrical power systems, machines, circuits, controls, generation, transmission and electrical infrastructure",
  'engineering/electronics-engineer':"electronic circuits, embedded hardware, sensors, control devices and electronic product/system development",
  'engineering/electronics-communication-engineer':"electronic systems, communication networks, signal processing, embedded devices and telecommunications hardware",
  'engineering/robotics-engineer':"robot mechanisms, sensing, control, autonomy, embedded systems and integration of hardware with intelligent software",
  'engineering/mechatronics-engineer':"integrated mechanical, electronic, control and software systems for automated machines and intelligent products",
  'engineering/automobile-engineer':"vehicle systems, powertrains, chassis, safety, testing, manufacturing and automotive product development",
  'engineering/aerospace-engineer':"aircraft and spacecraft structures, propulsion, aerodynamics, systems integration, testing and aerospace design",
  'engineering/aeronautical-engineer':"aircraft aerodynamics, structures, propulsion, flight systems, testing and airworthiness-focused engineering",
  'engineering/chemical-engineer':"industrial processes that transform materials using chemistry, thermodynamics, transport phenomena and process design",
  'engineering/biotechnology-engineer':"engineering biological systems, bioprocesses, biomaterials and scalable biotechnology production methods",
  'engineering/environmental-engineer':"engineering systems for water, waste, pollution control, environmental protection and sustainable infrastructure",
  'engineering/industrial-engineer':"optimising production, operations, quality, ergonomics, logistics and resource use across complex organisations",
  'engineering/marine-engineer':"ship propulsion, onboard mechanical/electrical systems, machinery operation, maintenance and marine technical safety",
  'engineering/petroleum-engineer':"oil and gas reservoir evaluation, drilling, production systems and hydrocarbon extraction engineering",
  'engineering/mining-engineer':"mine planning, excavation, mineral extraction, geotechnical safety, ventilation and mining operations engineering",
  'engineering/metallurgical-engineer':"metals extraction, alloy development, heat treatment, materials characterisation and metallurgical process engineering",
  'engineering/production-engineer':"manufacturing systems, process planning, tooling, productivity, quality and production-flow improvement",
  'engineering/agricultural-engineer':"engineering for farm machinery, irrigation, soil-water systems, post-harvest technology and agricultural infrastructure",
  'engineering/biomedical-engineer':"engineering medical devices, instrumentation, biomechanics, rehabilitation technology and healthcare systems",
  'engineering/telecommunication-engineer':"communication networks, RF/wireless systems, transmission, switching, network performance and telecom infrastructure",
  'engineering/structural-engineer':"analysis and design of load-bearing structures for safety, stability, durability and code compliance",
  'engineering/geotechnical-engineer':"soil and rock behaviour, foundations, slopes, retaining systems and ground-related infrastructure risks",
  'engineering/energy-engineer':"energy systems, efficiency, renewable integration, generation technologies and sustainable energy performance",
  'engineering/nuclear-engineer':"nuclear systems, reactor engineering, radiation, fuel cycles, safety and nuclear-technology applications",
  'engineering/textile-engineer':"fibres, yarns, fabrics, textile chemistry, manufacturing processes, testing and textile product engineering",
  'engineering/food-technology-engineer':"food processing, preservation, production systems, quality, packaging and engineering of safe food manufacturing",
  'engineering/ceramic-engineer':"ceramic materials, glass, refractories, processing, firing, testing and advanced inorganic material applications",
  'engineering/instrumentation-engineer':"measurement systems, sensors, industrial instrumentation, control loops, calibration and process automation"
};

const DOMAIN = {
  'actuarial-sciences':{study:'Class 12 with strong Mathematics followed by actuarial, mathematics, statistics, economics, commerce or a related quantitative route; the IAI professional pathway applies when qualifying as an actuary in India.',settings:'insurance companies, actuarial consultancies, pensions, finance and risk teams',knowledge:['Probability and statistics','Financial mathematics','Risk modelling']},
  'allied-medicine':{study:'Class 12 Science followed by the recognised allied-health or rehabilitation qualification required for the specific role; regulated titles must follow the current statutory or professional framework.',settings:'hospitals, clinics, diagnostic laboratories, rehabilitation centres and community health services',knowledge:['Human biology and health science','Clinical/professional ethics','Evidence-based practice']},
  'animation-graphics':{study:'Class 12 followed by animation, visual communication, applied arts, design or another portfolio-led creative programme relevant to the role.',settings:'animation studios, VFX/production houses, game teams, agencies and digital-media companies',knowledge:['Visual storytelling','Composition and timing','Digital production']},
  'applied-arts':{study:'Class 12 followed by fine arts, applied arts, visual communication or design training, supported by a portfolio where institutions or employers require one.',settings:'creative studios, agencies, publishing, galleries, production teams and independent practice',knowledge:['Drawing/composition','Concept development','Visual communication']},
  architecture:{study:'Class 12 and the current recognised architecture/planning route required by the chosen programme or profession; regulated architectural practice must follow Council of Architecture requirements.',settings:'architecture/planning studios, built-environment consultancies, construction teams and public agencies',knowledge:['Spatial thinking','Technical drawing/digital modelling','Built-environment standards']},
  aviation:{study:'The academic and licensing route depends on the occupation: regulated flight/technical roles follow the current DGCA or recruiting-authority rules, while airport/management roles use relevant academic or operational routes.',settings:'airlines, airports, air-navigation services and aviation operations',knowledge:['Safety and regulation','Aviation operations','Situational judgement']},
  'cabin-crew':{study:'Class 12 is commonly accepted for airline entry, followed by airline selection and required safety/service training; candidates must meet the airline’s current medical and recruitment standards.',settings:'aircraft cabins, airports, airline training centres and passenger-service operations',knowledge:['Cabin safety','Passenger service','Emergency procedures']},
  'civil-services':{study:'A recognised bachelor’s degree followed by the current UPSC Civil Services Examination or other service-specific route; applicants must follow the current notification.',settings:'district/state administration, ministries, police/security organisations and diplomatic missions',knowledge:['Governance and public policy','Law/administration','Decision making']},
  'commerce-accounts':{study:'Class 12 followed by commerce/accounting study or the relevant statutory professional pathway such as CA, CMA or CS where the title requires it.',settings:'accounting/audit firms, corporate finance, tax teams and professional practice',knowledge:['Accounting and reporting','Tax/compliance','Financial controls']},
  'computer-application-it':{study:'Class 12 followed by BCA, BSc, BTech/BE or another relevant computing route; projects, problem solving and demonstrated technical capability matter strongly.',settings:'software/product companies, IT services, enterprise technology, cloud operations and consulting',knowledge:['Programming/systems','Networks/data','Software engineering']},
  'culinary-arts':{study:'Class 12 followed by culinary arts, hotel management, bakery/confectionery or role-relevant practical chef/food-business training.',settings:'hotel and restaurant kitchens, bakeries, catering units, food ventures and institutional food operations',knowledge:['Food production','Food safety','Kitchen operations']},
  'data-science-artificial-intelligence':{study:'Class 12 followed by computing, engineering, mathematics, statistics, data science or a related quantitative route, strengthened by role-specific projects.',settings:'technology companies, analytics teams, research labs, consulting and data-intensive organisations',knowledge:['Statistics','Programming','Data/model evaluation']},
  defense:{study:'Officer entry varies by service and branch; NDA/NA, CDS, AFCAT and technical/service-specific entries have separate current academic, age and medical standards.',settings:'military units, ships, air bases, training establishments and defence headquarters',knowledge:['Military leadership','Operational planning','Physical/safety readiness']},
  'distribution-logistics':{study:'A degree or diploma in logistics, supply chain, operations, commerce, engineering or management is useful; practical ERP, warehouse and transport exposure strengthen entry.',settings:'warehouses, distribution centres, transport operations, ecommerce, manufacturing and supply-chain control teams',knowledge:['Inventory/flow','Transport/distribution','Operations data']},
  economics:{study:'Class 12 followed by economics; mathematics/statistics is especially valuable for analytical economics, research and postgraduate routes.',settings:'government, research, consulting, finance, think tanks and development organisations',knowledge:['Economic theory','Statistics/econometrics','Policy research']},
  'education-training':{study:'The qualification depends on level and role; regulated school-teaching routes must meet current NCTE/institution requirements, while learning-design/counselling roles use relevant education, psychology or domain qualifications.',settings:'schools, colleges, training teams, edtech companies, curriculum organisations and counselling settings',knowledge:['Learning and assessment','Communication','Learner development']},
  design:{study:'Class 12 from a recognised board followed by a B.Des, BFA, visual/applied arts, architecture-adjacent or other role-relevant design route as applicable; individual institutes may use design aptitude tests, portfolios, interviews or their own admission requirements.',settings:'design studios, product and technology teams, agencies, media, manufacturing, built-environment firms and independent creative practice',knowledge:['Design research and problem framing','Visual/spatial/material communication','Prototyping, critique and iteration']},
  engineering:{study:'Class 12 with Mathematics and Physics or the subject combination required by the target programme, followed by a recognised BE/BTech or other role-relevant engineering/computing route; verify current programme eligibility and entrance requirements with the institution and applicable technical-education authority.',settings:'engineering firms, technology companies, manufacturing, infrastructure, research and development teams, consulting and public-sector technical organisations',knowledge:['Mathematics and engineering science','Technical problem solving and design','Testing, systems and quality']},
  entrepreneurship:{study:'No single degree is compulsory; domain expertise plus customer discovery, finance, sales, operations and venture-building experience matter more than one fixed academic route.',settings:'startups, small businesses, incubators, family enterprises and social ventures',knowledge:['Customer discovery','Business finance','Venture operations']},
  'ethical-hacking':{study:'Computing, IT, electronics or cybersecurity education plus hands-on labs, networking, operating systems and security practice is a strong route; certifications can support but not replace practical skill.',settings:'security operations centres, technology companies, security consultancies, cloud teams and regulated enterprises',knowledge:['Networks/operating systems','Security testing','Incident/vulnerability analysis']},
  'film-making':{study:'Class 12 followed by film, television, media, design or role-specific practical training; specialist postgraduate programmes have their own eligibility.',settings:'film sets, studios, post-production, television/OTT teams and independent productions',knowledge:['Screen storytelling','Production workflow','Visual/audio language']},
  'finance-banking':{study:'Commerce, finance, economics, mathematics, statistics or management degrees are common; regulated securities activities may require relevant NISM/SEBI-linked certification or employer requirements.',settings:'banks, NBFCs, investment firms, asset/wealth managers, fintech and corporate finance teams',knowledge:['Financial analysis','Markets/credit','Risk and regulation']},
  'food-agriculture':{study:'Science/agriculture routes commonly lead to Agriculture, Food Technology, Horticulture, Fisheries, Forestry or related degrees; exact Class 12 subject requirements vary by programme.',settings:'farms, laboratories, food plants, agri-tech, research institutes and government/development programmes',knowledge:['Agricultural/food science','Field/lab methods','Sustainability']},
  geography:{study:'Geography, geoinformatics, surveying, planning, environmental science or engineering can lead into geospatial roles; technical positions benefit from GIS, remote-sensing, spatial-analysis or survey training.',settings:'GIS/mapping organisations, planning teams, survey fieldwork, environmental consultancies and location-intelligence teams',knowledge:['Spatial analysis','GIS/cartography','Earth observation/field data']},
  'hotel-management':{study:'Class 12 followed by hotel management, hospitality, tourism or a role-relevant operational programme; management roles also develop through industry experience.',settings:'hotels, resorts, restaurants, travel businesses, events and tourism organisations',knowledge:['Guest/service operations','Hospitality commercial skills','Team coordination']},
  'international-relations':{study:'A bachelor’s degree in international relations, political science, economics, history, law, area studies or another relevant field is common; Indian Foreign Service entry is through the UPSC Civil Services route.',settings:'government, diplomatic missions, think tanks, international organisations and development/global-risk teams',knowledge:['International politics','Policy research','Cross-cultural communication']},
  language:{study:'Strong command of the working language plus a degree in languages, linguistics, literature, translation or the target professional domain is useful; interpreting/localisation require specialised practice.',settings:'language institutes, education, publishing, media, localisation companies, international organisations and freelance practice',knowledge:['Language proficiency','Linguistics/usage','Cultural context']},
  law:{study:'For legal practice in India, follow a recognised five-year integrated law degree after Class 12 or a three-year LLB after graduation, then the current Bar Council/enrolment requirements; non-practice legal roles vary.',settings:'law firms, courts, corporate legal teams, government, regulators, policy organisations and chambers',knowledge:['Legal research','Law/procedure','Drafting/argument']},
  'life-science-environment':{study:'Class 12 Science followed by biology, biotechnology, microbiology, biochemistry, environmental science or a related degree; research careers commonly require postgraduate training.',settings:'research laboratories, universities, biotech, conservation organisations and environmental consultancies',knowledge:['Biological science','Lab/field methods','Research/data interpretation']},
  management:{study:'A bachelor’s degree in management, commerce, economics, engineering or another relevant domain is common; MBA/PGDM can accelerate selected tracks but does not replace experience.',settings:'companies, consulting firms, startups, manufacturing/service organisations and cross-functional corporate teams',knowledge:['Business analysis','Operations/strategy','Stakeholder management']},
  'marketing-advertising':{study:'Marketing, management, communication, design, economics or media education can lead into the field; campaign projects, consumer insight and analytics capability matter strongly.',settings:'brands, agencies, ecommerce companies, media organisations, startups and in-house marketing teams',knowledge:['Consumer insight','Campaign/brand communication','Marketing analytics']},
  'maths-statistics':{study:'Class 12 Mathematics followed by mathematics, statistics, data science, economics or another quantitative degree; research and specialist roles may require postgraduate study.',settings:'research institutes, analytics, finance, healthcare research, government statistics and technology companies',knowledge:['Mathematics','Statistical inference','Programming/quantitative modelling']},
  'media':{study:'Class 12 followed by journalism, mass communication, media, broadcasting, public relations or another role-relevant communication route; portfolio and practical newsroom/production experience matter for many roles.',settings:'newsrooms, broadcasters, digital-media platforms, communication teams, studios and public-relations organisations',knowledge:['Reporting and media ethics','Audience communication','Digital production and verification']},
  'medicine':{study:'Class 12 Science and the recognised qualification required for the exact healthcare profession; regulated medical, nursing, pharmacy, veterinary and allied roles must follow the current competent-authority education and registration rules.',settings:'hospitals, clinics, pharmacies, laboratories, public-health organisations, research centres and veterinary services',knowledge:['Health and life sciences','Clinical/professional ethics','Evidence-based care and safety']},
  'performing-arts':{study:'Class 12 followed by conservatory, university, academy, guru-led or other serious role-relevant training in theatre, dance, music or performance; auditions, repertoire and demonstrated practice are central for many roles.',settings:'theatres, music and dance companies, studios, cultural institutions, festivals, schools and independent productions',knowledge:['Performance craft','Rehearsal and interpretation','Stage and production practice']},
  'psychology':{study:'Class 12 followed by psychology or a closely related behavioural-science route; regulated clinical or rehabilitation psychology titles must follow current RCI-recognised qualification and registration requirements, while other psychology roles have different academic routes.',settings:'mental-health services, schools, universities, research teams, organisations, rehabilitation settings and consulting',knowledge:['Human behaviour and cognition','Research and assessment','Ethics and evidence-based practice']},
  'pure-sciences-research':{study:'Class 12 Science followed by a relevant BSc/BS/BS-MS or other recognised science route; research careers commonly require postgraduate study, laboratory or field training, and progressively independent research experience.',settings:'universities, research institutes, laboratories, observatories, field programmes, science organisations and R&D teams',knowledge:['Scientific method','Quantitative and experimental reasoning','Research communication']},
  'sports':{study:'The route depends on the role: athletes progress through structured training and competition, while coaching, physical education, sports science, management and support roles use role-relevant degrees, diplomas, certifications or official training pathways.',settings:'sports academies, teams, schools, fitness centres, federations, performance institutes, events and sports organisations',knowledge:['Training and performance','Safety and athlete welfare','Sport-specific analysis and coaching']},
  'vocational-skills':{study:'Class 10 or 12 followed by a recognised ITI, CTS, diploma, apprenticeship or other role-relevant vocational pathway where applicable; competence must be demonstrated through practical training and trade-specific safety standards.',settings:'workshops, factories, construction, utilities, service businesses, logistics, retail, healthcare support and technical field operations',knowledge:['Trade-specific practical skill','Safety and quality','Tools, maintenance and workplace procedure']}

};

const EDUCATION_OVERRIDE = {
  'architecture/architect':'Class 12 with the current subjects/marks required for recognised B.Arch admission → qualify through the current recognised architecture admission route → complete a Council of Architecture-recognised B.Arch programme → meet current registration requirements before using the regulated title/practising as an architect.',
  'aviation/commercial-pilot':'Meet current DGCA academic and medical eligibility → complete approved flight training and required examinations/flight experience → obtain the applicable Commercial Pilot Licence/rating → maintain medical, recency and operator requirements.',
  'civil-services/ias-officer':'Complete a recognised bachelor’s degree → apply under the current UPSC Civil Services Examination notification → Preliminary Examination → Main Examination → Personality Test → service allocation subject to rank, preferences, vacancies and rules.',
  'civil-services/ips-officer':'Complete a recognised bachelor’s degree → UPSC Civil Services Examination under current rules → meet current IPS medical/physical standards → service allocation and training.',
  'civil-services/ifs-officer':'Complete a recognised bachelor’s degree → UPSC Civil Services Examination under current rules → rank/service allocation to Indian Foreign Service → diplomatic training and postings.',
  'commerce-accounts/chartered-accountant':'Follow the current ICAI education and training scheme → progress through the applicable CA examination levels, practical training and other prescribed requirements → qualify for ICAI membership/practice subject to current rules.',
  'commerce-accounts/cost-accountant':'Follow the current ICMAI admission, examination, training and membership requirements for the CMA qualification.',
  'defense/army-officer':'Choose an eligible Army officer-entry route such as NDA after Class 12 or CDS/technical/service entries after the required qualification → meet current UPSC/service academic, age and medical standards → clear selection including SSB/medical requirements where applicable → complete pre-commission training.',
  'defense/naval-officer':'Choose an eligible Indian Navy officer-entry route under current service/UPSC rules → meet branch-specific academic and medical standards → clear selection/SSB/medical requirements → complete naval pre-commission training.',
  'defense/air-force-officer':'Choose an eligible Air Force officer-entry route such as NDA, CDS, AFCAT or branch-specific technical entry → satisfy current academic/age/medical rules → clear selection/AFSB/medical requirements → complete Air Force training.',
  'international-relations/diplomat':'Complete a recognised bachelor’s degree → sit the UPSC Civil Services Examination under the current notification → obtain rank/service allocation to the Indian Foreign Service → complete diplomatic training before overseas/MEA postings.',
  'law/lawyer':'After Class 12, complete a recognised five-year integrated law degree, or after graduation complete a recognised three-year LLB → enrol with the relevant State Bar Council and meet the current Bar Council/AIBE requirements before practising as an advocate.',
  'law/judge':'Complete the law qualification required by the relevant judicial-service route → meet the current state/high-court eligibility including any practice requirement where applicable → qualify through the applicable judicial-service selection process → complete appointment/training requirements.',
  'psychology/clinical-psychologist':'Complete a current Rehabilitation Council of India-recognised Clinical Psychology qualification route applicable to the intended level of practice → complete required supervised training → obtain Central Rehabilitation Register registration where the regulated clinical-psychologist title/practice requires it → maintain current professional requirements.',
  'medicine/doctor':'Class 12 with the subjects required by the current medical-admission rules → qualify through the current official entrance/admission route → complete an NMC-recognised MBBS programme and compulsory internship → obtain the registration required for medical practice → pursue recognised postgraduate specialisation if desired.',
  'medicine/dentist':'Class 12 with the subjects required by the current dental-admission rules → qualify through the current official entrance/admission route → complete a recognised BDS programme and required internship/practical training → obtain registration under the current National Dental Commission/State Dental Council framework before regulated dental practice.',
  'medicine/pharmacist':'Complete a Pharmacy Council of India-recognised pharmacy qualification applicable to the intended route → meet the current State Pharmacy Council registration requirements for pharmacist practice → build role-specific experience in community, hospital, industry, regulatory or research settings.',
  'medicine/nurse':'Complete a recognised nursing programme meeting current nursing education standards → obtain the registration required by the applicable nursing council/authority → enter supervised clinical practice and pursue specialty or postgraduate education as appropriate.',
  'medicine/pharmacist':'Complete a recognised pharmacy qualification under the current pharmacy education framework → obtain the registration required to practise as a pharmacist → build role-specific experience in community, hospital, industry, regulatory or research settings.',
  'medicine/veterinarian':'Complete a recognised veterinary qualification under the current Veterinary Council framework → complete prescribed practical/internship requirements → obtain applicable veterinary registration before regulated professional practice.'
};

const REGULATORS = {
  'architecture/architect':['Council of Architecture','https://coa.gov.in/'],
  'aviation/commercial-pilot':['Directorate General of Civil Aviation','https://www.dgca.gov.in/digigov-portal/'],
  'commerce-accounts/chartered-accountant':['Institute of Chartered Accountants of India','https://www.icai.org/'],
  'commerce-accounts/cost-accountant':['Institute of Cost Accountants of India','https://icmai.in/'],
  'law/lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/corporate-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/criminal-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/civil-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/constitutional-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/cyber-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/intellectual-property-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/tax-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/environmental-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/labour-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/human-rights-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'law/international-lawyer':['Bar Council of India','https://www.barcouncilofindia.org/'],
  'psychology/clinical-psychologist':['Rehabilitation Council of India','https://rehabcouncil.nic.in/'],
  'psychology/rehabilitation-psychologist':['Rehabilitation Council of India','https://rehabcouncil.nic.in/'],
  'medicine/doctor':['National Medical Commission','https://nmc.org.in/'],
  'medicine/dentist':['National Dental Commission','https://dciindia.gov.in/GazetteList.aspx'],
  'medicine/pharmacist':['Pharmacy Council of India','https://www.pci.gov.in/en/'],
  'medicine/nurse':['Indian Nursing Council','https://www.indiannursingcouncil.org/'],
  'medicine/veterinarian':['Veterinary Council of India','https://vci.dahd.gov.in/']
};

function roleType(id,name){const v=`${id} ${name}`.toLowerCase();if(/lawyer|legal|judge|prosecutor|arbitrator/.test(v))return'legal';if(/manager|officer|founder|entrepreneur|director|producer|administrator|purser/.test(v))return'manager';if(/analyst|scientist|economist|research|statistician|mathematician|geographer|linguist|biologist|ecologist|geneticist|biochemist|microbiologist|agronomist/.test(v))return'analyst';if(/engineer|developer|architect|designer|technologist|technician|programmer|animator|artist|editor|writer|cartographer|illustrator|filmmaker|cinematographer|hacker|tester|specialist/.test(v))return'builder';if(/counselor|consultant|planner|teacher|trainer|advisor|interpreter|translator/.test(v))return'advisor';return'practitioner';}
function domainRequirements(domainId,id){
  const out={
    mathematics:'',
    biology:'',
    coding:'',
    drawingOrPortfolio:'',
    communication:'Important for professional documentation, teamwork and stakeholder interaction.',
    physicalFitness:''
  };
  if(['computer-application-it','data-science-artificial-intelligence','engineering','maths-statistics','actuarial-sciences'].includes(domainId)) out.mathematics='Mathematics is a core preparation area for the direct quantitative and technical education routes used in this career family.';
  if(['allied-medicine','life-science-environment'].includes(domainId)) out.biology='Biology is a core preparation area for the direct health and life-science education routes used in this career family.';
  if(domainId==='food-agriculture') out.biology='Biology is useful for many agriculture, food and life-science routes, while some engineering and technology routes use a different Class 12 subject combination.';
  if(['computer-application-it','data-science-artificial-intelligence','ethical-hacking'].includes(domainId)) out.coding='Programming or scripting is a core practical capability for this occupation.';
  if(['animation-graphics','applied-arts','film-making','design'].includes(domainId)) out.drawingOrPortfolio='A portfolio, showreel or other evidence of creative work is an important part of preparation and hiring for many routes in this field.';
  if(domainId==='architecture') out.drawingOrPortfolio='Spatial, drawing and design-development work is valuable preparation for architecture and built-environment study and practice.';
  if(domainId==='defense') out.physicalFitness='Military officer-entry routes include service-specific medical and physical standards.';
  if(id==='commercial-pilot'){
    out.mathematics='Physics and Mathematics form part of the academic preparation used for the commercial-pilot licensing route in India.';
    out.physicalFitness='DGCA medical fitness is part of the commercial-pilot licensing pathway.';
  }
  return out;
}
function streamEligibility(domainId){
  if(['engineering'].includes(domainId)) return {sciencePCM:'Direct BE/BTech engineering routes are primarily built around Physics and Mathematics at Class 11–12 level.',sciencePCB:'Not the standard direct route for most core BE/BTech programmes unless the programme explicitly provides another eligible subject combination.',commerce:'Not the standard direct route for core BE/BTech engineering admission.',humanities:'Not the standard direct route for core BE/BTech engineering admission.'};
  if(['computer-application-it','data-science-artificial-intelligence','maths-statistics','actuarial-sciences'].includes(domainId)) return {sciencePCM:'Strong direct preparation for quantitative and computing routes.',sciencePCB:'Can support selected routes when their Mathematics requirement is satisfied.',commerce:'Can support selected quantitative, actuarial or computing routes when Mathematics and programme eligibility are satisfied.',humanities:''};
  if(['allied-medicine','life-science-environment'].includes(domainId)) return {sciencePCM:'Supports selected non-clinical, quantitative or technical routes in the field.',sciencePCB:'The principal direct preparation route for many health and life-science programmes.',commerce:'',humanities:''};
  if(domainId==='defense') return {sciencePCM:'Required or preferred for several technical and service-specific officer entries; non-technical entries may use other streams.',sciencePCB:'Can lead to selected non-technical entries and health-related routes subject to the relevant service entry.',commerce:'Can lead to selected non-technical officer entries.',humanities:'Can lead to selected non-technical officer entries.'};
  return {};
}
function roleActions(name,focus,type){
  const base={analyst:[`Frame a clear question or decision around ${focus}.`,`Collect, clean or verify evidence relevant to ${focus}.`,`Analyse patterns, uncertainty and trade-offs before drawing conclusions.`,`Prepare role-specific findings, models or recommendations for ${name} decisions.`,`Explain assumptions, limitations and implications to the people using the analysis.`],builder:[`Translate a brief, requirement or problem into specifications for ${focus}.`,`Create, configure or develop the role-specific solution using appropriate tools and standards.`,`Test quality, performance, safety or usability against the intended requirement.`,`Resolve defects, constraints and integration issues discovered during implementation.`,`Document decisions and coordinate hand-off or deployment with relevant collaborators.`],manager:[`Set priorities and measurable outcomes for work involving ${focus}.`,`Coordinate people, budgets, schedules or suppliers needed to deliver the work.`,`Monitor service, operational or commercial performance and address exceptions.`,`Make decisions when priorities, constraints or stakeholder needs conflict.`,`Review results and improve processes, standards or team capability over time.`],legal:[`Research the legal rules, facts and authorities relevant to ${focus}.`,`Identify legal issues, risks, remedies or procedural choices in the matter.`,`Draft or review documents, submissions, opinions or agreements required for the work.`,`Advise or represent stakeholders while maintaining professional duties and confidentiality.`,`Track procedural deadlines, evidence and changes in law that affect the case or advice.`],advisor:[`Understand the client, learner, community or system need connected with ${focus}.`,`Gather evidence through discussion, records, observation or structured assessment.`,`Develop a practical plan or recommendation tailored to the specific need.`,`Communicate the recommendation clearly and coordinate implementation with stakeholders.`,`Review outcomes and adjust the approach when evidence or circumstances change.`],practitioner:[`Prepare the people, materials, equipment or information required for ${focus}.`,`Carry out the role-specific procedure or service using applicable standards.`,`Observe quality, safety and exceptions while the work is performed.`,`Record results accurately and communicate concerns to the appropriate professional or team.`,`Improve technique and judgement through supervised practice, feedback and continuing learning.`]};
  return base[type];
}
function roleProjects(name,focus,type){if(type==='analyst')return[`Evidence-based analysis of ${focus}`,`${name} decision-support study or research project`];if(type==='builder')return[`Design or implementation project centred on ${focus}`,`${name} testing, improvement or delivery project`];if(type==='manager')return[`Operational or strategic plan for ${focus}`,`${name} performance-improvement initiative`];if(type==='legal')return[`Matter, case or transaction involving ${focus}`,`${name} research, drafting or dispute-resolution assignment`];if(type==='advisor')return[`Assessment and recommendation assignment involving ${focus}`,`${name} guidance, planning or implementation engagement`];return[`Practical service or procedure involving ${focus}`,`${name} quality, safety or service-improvement assignment`];}
function roleDeliverables(name,focus,type){if(type==='analyst')return[`Validated analysis or model for ${focus}`,`${name} report, visualisation or recommendation`];if(type==='builder')return[`Working design, configuration, artefact or implementation for ${focus}`,`Test results and technical documentation`];if(type==='manager')return[`Plan, schedule or operating decision for ${focus}`,`Performance review and corrective-action record`];if(type==='legal')return[`Legal research, advice or drafted document on ${focus}`,`Case/transaction record and next-step recommendation`];if(type==='advisor')return[`Assessment or guidance plan relating to ${focus}`,`Follow-up record and stakeholder recommendation`];return[`Completed role-specific service or procedure for ${focus}`,`Accurate record, quality check or handover note`];}
function collaborators(type,domainName){if(type==='analyst')return['Domain specialists and data/research colleagues','Decision-makers, clients or policy/business stakeholders'];if(type==='builder')return['Technical/design peers and quality specialists','Users, clients, operations or implementation teams'];if(type==='manager')return['Functional team members and cross-functional managers','Clients, vendors, partners or senior leadership'];if(type==='legal')return['Clients, advocates/counsel and legal colleagues','Courts, regulators, counterparties or subject-matter experts'];if(type==='advisor')return['Clients/learners and their relevant stakeholders',`${domainName} specialists and implementation partners`];return[`${domainName} professionals and supervisors`,'Clients, patients, users or operations colleagues'];}
function digitalTools(domainId,name){if(['computer-application-it','data-science-artificial-intelligence','ethical-hacking'].includes(domainId))return['Programming/scripting environment','Version control and technical collaboration tools','Role-specific cloud, security or data platforms'];if(['geography','architecture'].includes(domainId))return['GIS/CAD/BIM or other role-specific spatial tools','Digital documentation and collaboration tools'];if(['finance-banking','commerce-accounts','management','marketing-advertising','maths-statistics','actuarial-sciences','economics'].includes(domainId))return['Spreadsheet/data-analysis tools','Reporting, research or workflow platforms'];if(['design','animation-graphics','applied-arts','film-making'].includes(domainId))return['Role-specific creative production software','Digital asset, editing or prototyping tools'];return[`Digital documentation tools used in ${name} work`,'Role-specific information, scheduling or analysis systems'];}
function roleProgression(name,type){if(type==='manager')return{entry:[`Coordinator/Executive supporting ${name} work`],mid:[name],senior:[`Senior ${name}`,`Functional/Business Head`],specialist:['Operations/strategy specialist track']};if(type==='analyst')return{entry:[`Junior/Associate ${name}`],mid:[name],senior:[`Senior ${name}`,`Lead/Manager`],specialist:['Research, modelling or domain-specialist track']};if(type==='builder')return{entry:[`Junior/Graduate ${name}`],mid:[name],senior:[`Senior ${name}`,`Technical/Design Lead`],specialist:['Architecture, quality or specialist technical track']};if(type==='legal')return{entry:['Legal intern/Junior professional'],mid:[name],senior:[`Senior ${name}`,'Counsel/Partner/Specialist'],specialist:['Specialist advisory, litigation or policy track']};if(type==='advisor')return{entry:[`Assistant/Associate supporting ${name}`],mid:[name],senior:[`Senior ${name}`,'Practice/Programme Lead'],specialist:['Specialist advisory or training track']};return{entry:[`Trainee/Junior ${name}`],mid:[name],senior:[`Senior ${name}`,'Specialist/Team Lead'],specialist:['Advanced practice or specialist-service track']};}
function careerOpportunityPaths(name,focus,type){
  const labels=focus.split(/,| and | through | using /i).map(clean).filter(Boolean).slice(0,4).map(title);
  const leadership=type==='manager'?'Programme/Operations Leadership':type==='analyst'?'Research and Analysis Leadership':type==='builder'?'Technical Design and Systems Leadership':type==='legal'?'Specialist Practice and Advisory':type==='advisor'?'Specialist Advisory and Programme Leadership':'Specialist Practice Leadership';
  return unique([
    labels[0]?`${labels[0]} Specialist`:`Entry ${name}`,
    labels[1]?`${labels[1]} Practitioner`:`${name} Practitioner`,
    labels[2]?`${labels[2]} Lead`:`Senior ${name}`,
    labels[3]?`${labels[3]} Specialist`:`${name} Specialist`,
    `${name} — ${leadership}`
  ]).slice(0,6);
}
function employers(name,domainName,focus){return[`${domainName} organisations that employ ${name} expertise`,`Consulting, service, research or operating teams working directly on ${focus}`,`Public, private or specialist institutions where ${name} responsibilities are required`];}
function sourceObjects(domain,career){const domainSources=(SOURCE_PACKS[domain.id]||[]).map(([id,label,url,sourceType,claim])=>({id:`${id}-${career.id}`,label,name:label,url,sourceType,claimsSupported:[`${claim} Applied to ${career.name} only where this authority governs the stated education, regulation or sector context.`],scope:claim,lastVerifiedAt:VERIFIED_AT}));const occupational={id:`onet-${career.id}`,label:`O*NET occupational search — ${career.name}`,name:`O*NET occupational search — ${career.name}`,url:`https://www.onetonline.org/find/quick?s=${encodeURIComponent(career.name)}`,sourceType:'occupational-authority',claimsSupported:[`Occupational terminology and work-activity cross-check for ${career.name}; this US occupational reference is not used to establish Indian eligibility or licensing.`],scope:'Occupational terminology/work-activity cross-check; Indian eligibility uses the Indian sources listed separately.',lastVerifiedAt:VERIFIED_AT};return[...domainSources,occupational];}
function normalizeManualSources(career){return uniqueSourceObjects((career.sources||[]).map((source,index)=>({id:source.id||`source-${career.id}-${index+1}`,label:source.label||source.name||source.url,name:source.name||source.label||source.url,url:source.url,sourceType:source.sourceType||'official',claimsSupported:Array.isArray(source.claimsSupported)?source.claimsSupported:[source.claimsSupported||source.scope||`Career-specific source used to verify ${career.name} education, work or professional context.`],scope:source.scope||source.claimsSupported||'',lastVerifiedAt:career.lastVerifiedAt||VERIFIED_AT})));}
function uniqueSourceObjects(sources){const seen=new Set();return sources.filter(s=>{if(!s.url||seen.has(s.url))return false;seen.add(s.url);return true;});}
function faqId(id,suffix){return`${id}-${suffix}`;}
function makeFaqs(p){
  const sourceRefs=p.sources.slice(0,2).map(s=>s.id);
  const route=p.educationPath;
  const skills=p.skills.slice(0,5).join(', ');
  const academic=(p.fit?.academicStrengths||[]).slice(0,4).join(', ');
  const evidence=p.reality?.portfolioImportance||p.fit?.requirements?.drawingOrPortfolio||'Role-specific projects, practice, internship or supervised work strengthen applications.';
  const work=p.work?.responsibilities?.slice(0,3).join(' ')||p.dailyWork.slice(0,3).join(' ');
  const employersText=(p.employment?.employerTypes||p.employerTypes||[]).slice(0,4).join(', ');
  const progression=[...p.progression.entryRoles,...p.progression.midCareerRoles,...p.progression.seniorRoles].join(' → ');
  const entranceAnswer=p.entranceExams.length
    ? `The recorded entrance or selection routes for ${p.name} are ${p.entranceExams.join(', ')}.`
    : `${p.name} does not have one common entrance examination recorded across all routes; entry follows the education or professional pathway described above.`;
  const rows=[
    ['what-does',`What does a ${p.name} do?`,`${p.name} work centres on ${p.focus}. Typical responsibilities include ${work}`,sourceRefs],
    ['who-suits',`Is ${p.name} a good career fit for me?`,`This career may suit students who are genuinely interested in ${p.focus}. Strong fit signals include ${p.fit.suitedFor.slice(0,3).join(' ')}`,sourceRefs],
    ['after-10',`What should I focus on after Class 10 for ${p.name}?`,`The education route currently recorded for ${p.name} starts with: ${p.education.minimumQualification} Early preparation can include projects, reading, practical exposure, competitions or supervised observation connected with ${p.focus}.`,sourceRefs],
    ['academic-strengths',`Which academic strengths help for ${p.name}?`,`Useful academic strengths include ${academic}. They support the knowledge and judgement needed for ${p.focus}.`,sourceRefs],
    ['evidence',`Do I need projects, a portfolio or practical experience for ${p.name}?`,`${evidence} The strongest evidence is work that demonstrates skills directly connected with ${p.focus}.`,sourceRefs],
    ['study',`What should I study after Class 12 for ${p.name}?`,route,sourceRefs],
    ['entrance',`Which entrance exams or selection routes are relevant for ${p.name}?`,entranceAnswer,sourceRefs],
    ['skills',`Which skills matter most for ${p.name}?`,`Important skills include ${skills}. These skills matter because the work directly involves ${p.focus}.`,sourceRefs],
    ['daily-work',`What is the day-to-day work of ${p.name} like?`,`${work} The mix changes with specialisation and seniority, but these responsibilities reflect the core work of the role.`,sourceRefs],
    ['where-work',`Where can a ${p.name} work?`,`${p.name} roles can appear in ${employersText}. These settings employ capability connected with ${p.focus}.`,sourceRefs],
    ['progression',`How can a ${p.name} career progress?`,`A typical progression is ${progression}. Specialist progression follows deeper capability and responsibility in ${p.focus}.`,sourceRefs],
    ['ai',`How is AI changing the ${p.name} career?`,`${p.future?.aiImpact||p.aiImpact} Skills to strengthen include ${p.future.skillsToBuildForAI.join(', ')}.`,sourceRefs],
    ['alternatives',`What related careers can I compare with ${p.name}?`,`Compare ${p.name} with ${(p.comparisons?.similarCareers||p.relatedCareers||[]).slice(0,4).join(', ')||'adjacent roles in the same career family'}. Focus on differences in responsibilities, education route, work setting and the type of evidence each role expects.`,sourceRefs]
  ];
  return rows.map(([suffix,question,answer,refs])=>({id:faqId(p.id,suffix),question,answer,sourceRefs:refs}));
}
function relatedWithin(item,all){const tokens=new Set(item.id.split('-'));return all.filter(x=>x.id!==item.id).map(x=>({x,score:x.id.split('-').filter(t=>tokens.has(t)).length})).sort((a,b)=>b.score-a.score||a.x.name.localeCompare(b.x.name)).slice(0,4).map(v=>v.x);}
function focusFor(domain,item,manual){const explicit=FOCUS[key(domain.id,item.id)];if(explicit)return explicit;const reviewedFocus=clean(manual?.focus||item.focus);if(reviewedFocus.length>=12)return reviewedFocus;const sourceOverview=clean(manual?.overview||item.overview);if(sourceOverview.length>=70)return focusFromOverview(sourceOverview);return null;}
function comparisonFocus(domain,other){return FOCUS[key(domain.id,other.id)]||focusFromOverview(other.overview||'')||`the responsibilities explicitly defined for ${other.name}`;}
function legacyEducation(domain,item,manual,focus){const override=EDUCATION_OVERRIDE[key(domain.id,item.id)];if(override)return override;const existing=clean(manual?.educationPath||item.educationPath);if(existing.length>=30)return existing;return `${minimumQualification(domain,item,manual)} → projects, internships, supervised practice or entry experience specifically involving ${focus} → entry-level ${item.name} work → deeper specialisation, certification or postgraduate study where the occupation requires it.`;}
function minimumQualification(domain,item,manual){const existing=clean(manual?.eligibility||item.eligibility);return existing.length>=20?existing:clean(DOMAIN[domain.id]?.study);}
function flatSkills(domain,item,manual,focus,type){const raw=Array.isArray(manual?.skills)?manual.skills:(Array.isArray(item.skills)?item.skills:[]);const focusTerms=focus.split(/,| and | through | using /i).map(clean).filter(Boolean).slice(0,3).map(title);const role=type==='analyst'?['Analytical reasoning','Evidence interpretation']:type==='builder'?['Technical problem solving','Quality/testing judgement']:type==='manager'?['Planning and prioritisation','Stakeholder coordination']:type==='legal'?['Research and argument','Professional judgement']:type==='advisor'?['Diagnostic questioning','Recommendation communication']:['Professional judgement','Role-specific procedure'];return unique([...raw,...focusTerms,...role,...(DOMAIN[domain.id]?.knowledge||[])]).slice(0,9);}
function buildProfile(domain,item,manual,allItems){
  const focus=focusFor(domain,item,manual);if(!focus)throw new Error(`Missing explicit career focus: ${domain.id}/${item.id}`);
  const type=roleType(item.id,item.name);
  const reviewedSources=manual?.sources?.length?normalizeManualSources(manual):[];const sources=reviewedSources.length?reviewedSources:sourceObjects(domain,item);if(!sources.length)throw new Error(`Missing sources: ${domain.id}/${item.id}`);
  const overview=clean(manual?.overview).length>=160?clean(manual.overview):`${item.name} is a distinct professional role centred on ${focus}. The occupation applies domain knowledge, evidence and role-specific tools to produce decisions, services or outputs that can be checked for quality and accountability. It should not be treated as interchangeable with other careers in ${domain.name}, because its responsibilities and route depend on this exact focus.`;
  const whyChoose=clean(manual?.whyChoose).length>=55?clean(manual.whyChoose):`${item.name} suits students who want sustained responsibility for ${focus} and who prefer to build demonstrable competence through subject knowledge, projects, supervised practice or measurable work rather than relying only on a degree title.`;
  const eligibility=minimumQualification(domain,item,manual);const educationPath=legacyEducation(domain,item,manual,focus);
  const dailyWork=Array.isArray(manual?.dailyWork)&&manual.dailyWork.length>=3?manual.dailyWork:roleActions(item.name,focus,type);const skills=flatSkills(domain,item,manual,focus,type);
  const employerTypes=Array.isArray(manual?.employerTypes)&&manual.employerTypes.length>=2?manual.employerTypes:employers(item.name,domain.name,focus);const careerOpportunities=Array.isArray(manual?.careerOpportunities)&&manual.careerOpportunities.length>=2?manual.careerOpportunities:careerOpportunityPaths(item.name,focus,type);
  const workEnvironment=clean(manual?.workEnvironment).length>=80?clean(manual.workEnvironment):`${item.name} work is usually found in ${DOMAIN[domain.id]?.settings}, but the actual day is shaped by ${focus}. The role combines independent judgement with documented hand-offs or collaboration, and the balance between desk work, field activity, client contact or operational pressure depends on the employer.`;
  const futureScope=clean(manual?.futureScope).length>=80?clean(manual.futureScope):`Future demand for ${item.name} depends on organisations continuing to need reliable capability in ${focus}. Routine administration may become more automated, while evidence quality, regulatory awareness, specialist judgement and the ability to explain consequential decisions become more valuable as tools and sector requirements change.`;
  const aiImpact=clean(manual?.aiImpact).length>=80?clean(manual.aiImpact):type==='analyst'?`AI can accelerate data preparation, pattern discovery and first-pass reporting around ${focus}; a ${item.name} still has to frame the question, verify evidence, detect misleading outputs and explain decisions.`:type==='builder'?`AI-assisted tools can accelerate drafting, coding, design, simulation or testing around ${focus}; a ${item.name} remains responsible for requirements, quality, safety, integration and validation.`:type==='manager'?`AI can summarise information and support forecasting around ${focus}, while a ${item.name} remains accountable for priorities, negotiation, context, people decisions and operational outcomes.`:type==='legal'?`AI can accelerate search, summarisation and drafting around ${focus}, but a ${item.name} must verify authorities, protect confidentiality, apply professional judgement and remain accountable for legal advice or decisions.`:`AI can automate documentation, scheduling and routine analysis around ${focus}; a ${item.name} still needs role-specific judgement, communication, safety awareness and accountability.`;
  const related=relatedWithin(item,allItems);const prog=roleProgression(item.name,type);const regulator=REGULATORS[key(domain.id,item.id)];const requirements=domainRequirements(domain.id,item.id);const entranceExams=unique(manual?.entranceExams||item.entranceExams||[]);const studyRoutes=Array.isArray(manual?.studyRoutes)&&manual.studyRoutes.length?manual.studyRoutes:[{name:`Education route for ${item.name}`,note:educationPath}];
  const manualPros=Array.isArray(manual?.pros)&&manual.pros.length>=2?manual.pros:null;const pros=unique(manualPros||[`Builds specialist capability directly in ${focus}.`,`Progression can follow deeper expertise, larger responsibility or specialist practice within ${item.name} work.`,`Work produces observable decisions, services or outputs rather than a purely generic business credential.`]);
  const manualChallenges=Array.isArray(manual?.challenges)&&manual.challenges.length>=2?manual.challenges:(Array.isArray(manual?.cons)&&manual.cons.length>=2?manual.cons:null);const challenges=unique(manualChallenges||[`Entry expectations for ${item.name} vary by employer and may require supervised experience, role-specific tools or credentials connected with ${focus}.`,`Keeping current with standards, technology and domain knowledge is part of competent ${item.name} practice.`,`Quality or ethical errors can matter because ${focus} affects real people, organisations, systems or public outcomes.`]);
  const focusCompare=related.map(other=>{const otherFocus=comparisonFocus(domain,other);return`${item.name} focuses on ${focus}; ${other.name} focuses on ${otherFocus}. Compare the two using those different responsibilities, education routes, tools and work settings rather than treating the titles as interchangeable.`;});
  const fit={suitedFor:[`Students genuinely interested in ${focus}.`,type==='analyst'?'People who enjoy evidence, precision and explaining uncertainty.':type==='builder'?'People who enjoy building, testing and improving tangible or digital systems.':type==='manager'?'People comfortable coordinating priorities, stakeholders and accountable decisions.':type==='legal'?'People who enjoy close reading, argument, research and responsibility for legal consequences.':'People who prefer role-specific practical work and feedback.','Learners willing to build evidence through projects, practice, internship or supervised work.'],mayNotSuitIf:[`You are not interested in the day-to-day reality of ${focus} and are choosing only because the title sounds attractive.`,`You prefer to avoid the precision, feedback, continuing learning or accountability expected in ${item.name} work.`],interestThemes:[focus,domain.name],academicStrengths:unique([...(DOMAIN[domain.id]?.knowledge||[]).slice(0,2),type==='analyst'?'Quantitative or evidence-based reasoning':'Clear written/oral communication']).slice(0,4),workStyle:[type==='manager'?'Coordination and decision ownership':'Independent analysis/practice plus collaboration',type==='builder'?'Iterative build-test-improve work':'Documented, accountable professional work'],requirements};
  const schoolPathway={afterClass10:[`Use the Class 11–12 subject route stated for ${item.name}: ${eligibility}`,`Build early exposure to ${focus} through projects, reading, practical work, competitions, volunteering or observation where appropriate.`],class11And12Subjects:[eligibility],streamEligibility:streamEligibility(domain.id),afterClass12Routes:[educationPath]};
  const sourceRef=sources[0]?.id;const recommendedRoutes=[{level:'Undergraduate / professional route',qualification:eligibility,discipline:domain.name,mandatory:Boolean(regulator),notes:`This route is mapped to the core ${item.name} responsibility: ${focus}.`,sourceRefs:sourceRef?[sourceRef]:[]}];
  const work={responsibilities:dailyWork.length>=5?dailyWork:unique([...dailyWork,...roleActions(item.name,focus,type)]).slice(0,5),typicalDay:[`Review priorities, cases, briefs or evidence connected with ${focus}.`,`Complete the core ${item.name} analysis, service, design, management or professional work for the day.`,`Document outcomes, coordinate follow-up and prepare the next action with collaborators.`],commonProjects:roleProjects(item.name,focus,type),deliverables:roleDeliverables(item.name,focus,type),collaborators:collaborators(type,domain.name),reportsTo:type==='manager'?['Senior leadership, business head or owner']:['Senior specialist, manager, client or accountable professional depending on setting'],workEnvironment,fieldwork:`Fieldwork varies by employer; ${item.name} assignments involving ${focus} may require site, client, patient, court, lab, production or operational presence where relevant.`,travel:`Travel is role- and employer-dependent; it is more likely when ${focus} requires field, site, client, production or multi-location work.`,shiftWork:`Shift or irregular work depends on the operating environment for ${item.name}; healthcare, aviation, hospitality, defence, production and live operations may require non-standard hours.`,remoteWork:`Remote work is possible only for portions of ${item.name} work that can be completed securely without physical, clinical, site, production or face-to-face requirements.`};
  const skillProfile={technical:skills.slice(0,Math.max(3,Math.min(5,skills.length))),coreKnowledge:unique([focus,...(DOMAIN[domain.id]?.knowledge||[])]).slice(0,5),softSkills:unique(['Clear professional communication',type==='manager'?'Leadership and stakeholder management':'Collaboration and feedback','Ethical judgement']).slice(0,4),digitalTools:digitalTools(domain.id,item.name),emergingSkills:[`Responsible use of AI-assisted tools in ${focus}`,`Data/evidence literacy appropriate to ${item.name}`]};
  const progression={entryRoles:prog.entry,midCareerRoles:prog.mid,seniorRoles:prog.senior,specialistTracks:prog.specialist,managementTrack:type==='manager'?prog.senior:[`Team, project or practice leadership after strong ${item.name} experience`],researchOrAcademicTrack:type==='analyst'?['Research, advanced study or teaching where qualifications permit']:[],entrepreneurshipRoute:`Independent practice or entrepreneurship is possible only where the ${item.name} service can legally and commercially be offered and the practitioner has the required competence.`,freelanceRoute:`Freelance/contract work depends on whether ${focus} can be delivered independently and whether regulation, confidentiality, insurance or employer rules permit it.`};
  const employment={industries:[domain.name,`${title(focus.split(',')[0])} related services/operations`],employerTypes,exampleEmployers:[],governmentScope:`Government opportunities for ${item.name} depend on current recruitment rules and whether public agencies employ capability in ${focus}.`,privateScope:`Private-sector demand exists where organisations need accountable ${item.name} capability in ${focus}; job titles and seniority vary by employer.`,internationalScope:`International work is possible where qualifications, language, immigration and any local licensing/registration rules for ${item.name} are satisfied.`};
  const future={demand:futureScope,growingSpecialisations:[`Advanced/specialist practice in ${focus}`,`Data, digital or technology-enabled methods used responsibly within ${item.name}`],decliningOrAutomatingTasks:[`Routine documentation, first-pass search or repetitive processing connected with ${focus} where reliable automation is available`],aiImpact,skillsToBuildForAI:[`Verification and critical judgement for AI output used in ${item.name}`,`Domain expertise in ${focus}`,`Data/privacy/ethics awareness appropriate to the role`]};
  const reality={advantages:pros.slice(0,4),challenges:challenges.slice(0,4),entryBarriers:[regulator?`Professional entry for ${item.name} is constrained by recognised education, examination, registration or licensing requirements.`:`Employers expect evidence that the candidate can actually perform ${item.name} work involving ${focus}, not only hold a related degree.`],stressAndHours:`Pressure varies by employer and deadline. ${item.name} work becomes more demanding when decisions around ${focus} are time-critical, safety-sensitive, client-facing or operational.`,portfolioImportance:['design','animation-graphics','applied-arts','film-making','computer-application-it','data-science-artificial-intelligence','ethical-hacking'].includes(domain.id)?`Projects, portfolio, labs or demonstrable work are important evidence for ${item.name}.`:`A formal creative portfolio is not universally required, but evidence of relevant ${item.name} work strengthens applications.`,networkingImportance:`Professional relationships can help students understand real ${item.name} work and find supervised exposure, but networking does not replace eligibility or competence.`,continuingEducation:`Continuing learning is necessary because tools, regulations, methods and expectations around ${focus} change over time.`,commonMisconceptions:[`${item.name} is not simply a generic ${domain.name} career; its defining responsibility is ${focus}.`,`A related degree alone does not guarantee readiness for ${item.name}; employers and regulators assess role-specific competence.`]};
  const profile={schemaVersion:2,id:item.id,name:item.name,domain:{id:domain.id,name:domain.name},profileComplete:true,reviewStatus:STATUS,lastVerifiedAt:VERIFIED_AT,nextReviewAt:NEXT_REVIEW,focus,overview,whyChoose,eligibility,educationPath,dailyWork,skills,workEnvironment,entranceExams,studyRoutes,employerTypes,careerOpportunities,futureScope,aiImpact,pros,challenges,relatedCareers:related.map(x=>x.name),identity:{alternativeTitles:[],careerFamily:domain.name,sectors:employment.industries,careerType:[type],regulatedProfession:Boolean(regulator),regulator:regulator?{name:regulator[0],url:regulator[1],registrationRequired:true}:null},summary:{oneLine:`${item.name} focuses on ${focus}.`,overview,distinctFromSimilarCareers:focusCompare.length?focusCompare:[`${item.name} is defined by ${focus}; neighbouring careers must be compared by their actual responsibilities and qualification rules.`]},fit,schoolPathway,education:{minimumQualification:eligibility,recommendedRoutes,entranceRoutes:entranceExams.map(exam=>({name:exam,note:`Recorded entrance or selection route connected with ${item.name}.`,sourceRefs:sourceRef?[sourceRef]:[]})),portfolioOrAudition:requirements.drawingOrPortfolio,trainingAndLicensing:regulator?`${item.name} has a regulated entry or practice context under ${regulator[0]}. The recognised education, examination and registration requirements attached to that regulator form part of the professional pathway.`:`No statutory professional licence is mapped to this Scholyn profile. Entry is based on the stated education route plus employer assessment of competence in ${focus}; sector-specific certifications are listed only when supported by the profile sources.`,typicalEducationDuration:'Varies by the selected recognised academic/professional route.'},work,skillProfile,progression,employment,future,reality,comparisons:{similarCareers:related.map(x=>x.name),comparisonNotes:focusCompare.length?focusCompare:[`${item.name} should be distinguished from adjacent roles by its focus on ${focus}.`]},sources};profile.faqs=makeFaqs(profile);return profile;
}

async function readJson(file){return JSON.parse(await fs.readFile(file,'utf8'));}
async function readOptional(file){try{return await readJson(file);}catch(e){if(e?.code==='ENOENT')return{};throw e;}}
async function loadCurationBatches(){
  const dir=path.join(root,'content','careers','curation-batches');
  const map=new Map();
  let files=[];
  try{files=(await fs.readdir(dir)).filter(name=>name.endsWith('.json')).sort();}catch(e){if(e?.code==='ENOENT')return map;throw e;}
  for(const file of files){
    const doc=await readJson(path.join(dir,file));
    for(const [careerKey,profile] of Object.entries(doc.careers||{})){
      if(map.has(careerKey))throw new Error(`Duplicate career curation entry: ${careerKey}`);
      map.set(careerKey,profile);
    }
  }
  return map;
}
async function main(){const index=await readJson(path.join(dataDir,'careers.json'));const activeDomains=index.domains||[];const curatedByKey=await loadCurationBatches();const missingDomainConfig=activeDomains.filter(domain=>!DOMAIN[domain.id]).map(domain=>domain.id);const missingSourcePacks=activeDomains.filter(domain=>!SOURCE_PACKS[domain.id]?.length).map(domain=>domain.id);if(missingDomainConfig.length||missingSourcePacks.length)throw new Error(`Career V2 generator configuration incomplete. Missing DOMAIN config: ${missingDomainConfig.join(', ')||'none'}. Missing SOURCE_PACKS: ${missingSourcePacks.join(', ')||'none'}.`);let total=0;const missing=[];let curatedCount=0;for(const domain of activeDomains){const list=await readJson(path.join(dataDir,domain.file));const detailsPath=path.join(dataDir,domain.file.replace(/\.json$/i,'-details.json'));const existingDoc=await readOptional(detailsPath);const existingById=new Map((existingDoc.careers||[]).map(c=>[c.id,c]));const manualFor=(item)=>curatedByKey.get(key(domain.id,item.id))||(REVIEWED.has(domain.id)?existingById.get(item.id):null);for(const item of list.careers||[]){if(!focusFor(domain,item,manualFor(item)))missing.push(`${domain.id}/${item.id}`);}if(missing.length)continue;const careers=(list.careers||[]).map(item=>{const manual=manualFor(item);if(curatedByKey.has(key(domain.id,item.id)))curatedCount++;return buildProfile(domain,item,manual,list.careers||[]);});const doc={domain:domain.name,description:domain.description||list.description||existingDoc.description||'',schemaVersion:2,reviewStatus:STATUS,lastVerifiedAt:VERIFIED_AT,nextReviewAt:NEXT_REVIEW,sources:SOURCE_PACKS[domain.id]||existingDoc.sources||[],careers};await writeJsonWithRetry(detailsPath,doc);total+=careers.length;}if(missing.length)throw new Error(`Phase 1 Career V2 cannot use title/domain fallback. Missing explicit role focus for ${missing.length} career(s): ${missing.join(', ')}`);console.log(`Phase 1 Career V2 build complete: ${total} indexed career placements across ${(index.domains||[]).length} domains; ${curatedCount} profile(s) used batch-curated overrides.`);}
await main();
