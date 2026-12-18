/**
 * All portfolio content lives here (taken from both CV versions + the KIZUNA 2026 hackathon).
 * Edit this file to update the site; components only render it.
 */

export const PROFILE = {
  name: 'Anas TOUIL',
  first: 'Anas',
  last: 'TOUIL',
  role: 'Data Science & AI',
  tagline: 'Founding Engineer · Computer Engineering Student · Data Science & AI',
  location: 'Tunisia',
  email: 'touilanas00@gmail.com',
  linkedin: 'https://www.linkedin.com/in/anas-touil-a5a50a255/',
  linkedinLabel: 'linkedin.com/in/anas-touil',
  github: 'https://github.com/AnasTouill',
  githubLabel: 'github.com/AnasTouill',
  cv: 'Anas_Touil_CV.pdf',
  photo: 'img/portrait.webp',
  intro:
    'Computer engineering student at ESPRIT, focused on data science and AI, and founding engineer at AboveAndBeyondAI.',
  builds: ['AI products', 'ML models', 'data pipelines', 'BI dashboards', 'full-stack platforms'],
  bio: [
    'I enjoy taking products from an empty repository to something people actually use: full-stack development, AI integration and clean architecture.',
    'At ESPRIT I focus on data science and artificial intelligence: machine learning, data analysis and visualization, statistics and probability, and Python for data, built on foundations in algorithms, databases and software engineering.',
    'Fast learner, and happiest building in a team.',
  ],
};

export const STATS = [
  { value: 1, suffix: ' year', label: 'of experience as a founding engineer at AboveAndBeyondAI' },
  { value: 3, suffix: 'rd', label: 'year AI engineering student at ESPRIT' },
];

export const LANGUAGES = [
  { name: 'Arabic', level: 'Native', pct: 100 },
  { name: 'English', level: 'Advanced', pct: 85 },
  { name: 'French', level: 'Intermediate', pct: 60 },
  { name: 'German', level: 'Beginner', pct: 20 },
];

export const AIN_MIZU = {
  name: 'Ain-Mizu',
  subtitle: 'Smart irrigation, inspired by a slime mold',
  event: 'KIZUNA 2026 · Tunisia × Japan hackathon',
  badge: 'Finalist · top 10 of 115 teams',
  meta: 'Team OneMore · Nov 21–22, 2026 · ESPRIT',
  slogan: 'Connecting ideas. Building resilience.',
  cover: 'img/ain-mizu-cover.webp',
  meaning: [
    { word: 'Ain', script: 'عين', note: 'spring, in Arabic' },
    { word: 'Mizu', script: '水', note: 'water, in Japanese' },
  ],
  pitch:
    'A platform that helps farmers in Kairouan, Sidi Bouzid and Kebili use less water and less energy. It reads satellite images, forecasts crop water stress, routes water with an optimizer inspired by Physarum polycephalum and schedules pumping around the sun. Farmers draw their land on a map, see their own plan and open or close valves, in Arabic, French or English.',
  steps: [
    { key: 'see', title: 'See', text: "Sentinel-2 imagery tracks each field's moisture (NDMI) over time." },
    { key: 'predict', title: 'Predict', text: "A LightGBM model forecasts next week's water stress, field by field." },
    { key: 'classify', title: 'Classify', text: 'k-means thresholds sort fields into green, yellow, orange and red.' },
    { key: 'route', title: 'Route', text: 'A Physarum-inspired solver grows the canal network toward the fields that need water.' },
    { key: 'power', title: 'Power', text: 'A linear program schedules pumping around solar production and the tank.' },
    { key: 'act', title: 'Act', text: 'Pump and valves are driven from the web app, tested on an ESP32 board in Wokwi.' },
  ],
  metrics: [
    { value: '~38%', label: 'less water than an equal split per hectare', note: 'simulated' },
    { value: '0.1–0.2 s', label: 'to reroute when a canal is blocked' },
    { value: '~80%', label: 'of pumping energy from solar', note: 'simulated' },
    { value: '3', label: 'regions: Kairouan, Sidi Bouzid, Kebili' },
  ],
  stack: ['Python', 'FastAPI', 'LightGBM', 'k-means', 'pandas', 'SciPy · LP', 'NetworkX', 'React', 'TypeScript', 'Three.js', 'Leaflet', 'ESP32 · Wokwi'],
};

export interface ProjectMedia {
  src: string;
  caption: string;
  /** 'contain' for screenshots / charts that must not be cropped */
  fit?: 'cover' | 'contain';
  /** charts with white backgrounds */
  /** 'white' for transparent charts, or a letterbox colour for contained screenshots */
  bg?: 'white' | (string & {});
  /** Ken Burns zoom origin, e.g. '30% 40%' */
  focus?: string;
}

export interface Project {
  id: string;
  title: string;
  kicker: string;
  period: string;
  context: string;
  /** one-line pitch shown next to the visuals */
  summary: string;
  /** three short highlights instead of long paragraphs */
  highlights: string[];
  accent: string;
  /** real screenshots / charts, shown first in the gallery */
  media: ProjectMedia[];
  /** add the interactive demo as a gallery slide */
  interactive?: { label: string; caption: string };
  /** short badge on the gallery */
  badge?: string;
  award?: string;
  journey?: { title: string; steps: { date: string; title: string; text: string; current?: boolean }[] };
  certificate?: { image: string; kicker: string; title: string; text: string };
  groups?: { label: string; bullets: string[] }[];
  bullets?: string[];
  tags: string[];
}

export const PROJECTS: Project[] = [
  {
    id: 'olist',
    summary: 'End-to-end BI and machine learning on ~100k real Brazilian e-commerce orders.',
    highlights: ['Star-schema warehouse feeding Power BI', '5 ML models, from regression to anomaly detection', 'Leakage-safe features, PCA and clustering'],
    accent: '#7aa2ff',
    media: [
      { src: 'img/projects/olist-map.webp', caption: 'Real seller-to-customer deliveries lighting up Brazil', focus: '62% 50%' },
      { src: 'img/projects/olist-warehouse.webp', caption: 'Star-schema warehouse feeding the Power BI dashboard', focus: '50% 50%' },
      { src: 'img/projects/olist-ml.webp', caption: 'K-Means segments and flagged anomalies on 7,000 real orders', focus: '50% 55%' },
    ],
    interactive: { label: 'Interactive', caption: 'Explore the star schema and the 5 ML models' },
    title: 'Olist E-Commerce Platform',
    kicker: 'BI & Machine Learning',
    period: 'Oct – Dec 2026',
    context: 'Team project · ESPRIT · Brazilian e-commerce data (~100k orders)',
    groups: [
      {
        label: 'BI side',
        bullets: [
          'Built a SQL Server data warehouse (star schema, 3 fact and 6 dimension tables) feeding a multi-page Power BI dashboard.',
          'Designed DAX KPIs with targets for SMART goals: forecast accuracy, slow-moving stock and customer retention (repeat rate from 3% to 5%).',
        ],
      },
      {
        label: 'ML side',
        bullets: [
          'Prepared 9 raw tables (~100k orders) for 5 models: delivery-time regression, late-delivery classification, K-Means segments, weekly forecasting and Isolation Forest.',
          'Engineered leakage-safe features (haversine distance, past-only seller history, price z-scores) and cut redundancy with correlation checks and PCA.',
        ],
      },
    ],
    tags: ['SQL Server', 'Power BI', 'DAX', 'Python', 'pandas', 'scikit-learn', 'PCA', 'Isolation Forest'],
  },
  {
    id: 'barchathon',
    summary: 'A sports-tech platform for Tunisia’s running scene: web app for organisers and runners, plus a mobile app.',
    highlights: ['3 AI assistants (Groq LLaMA 3.3 + Claude)', 'Live GPS race maps, Face ID and voice navigation', 'Stripe payments, QR bibs and live analytics'],
    accent: '#5fe3c0',
    badge: "START'APII · incubation",
    media: [
      { src: 'img/projects/barcha-cover.webp', caption: 'Welcome to BarchaThon: our launch video', focus: '45% 45%' },
      { src: 'img/projects/barcha-map.webp', caption: 'Live GPS navigation between race stands', fit: 'contain', bg: '#05080f' },
      { src: 'img/projects/barcha-dashboard.webp', caption: 'Admin dashboard: users, roles and profile completion', fit: 'contain', bg: '#05080f' },
      { src: 'img/projects/barcha-ai.webp', caption: '“Agent IA Healthy”: AI assistant and race-day shop', fit: 'contain', bg: '#05080f' },
      { src: 'img/projects/barcha-payment.webp', caption: 'Secure checkout with card and wallet payments', fit: 'contain', bg: '#05080f' },
      { src: 'img/projects/barcha-bibs.webp', caption: 'Race bibs generated for each registration', fit: 'contain', bg: '#05080f' },
      { src: 'img/projects/barcha-mobile.webp', caption: 'Mobile app: runner space, admin orders and the stands shop', fit: 'contain', bg: '#05080f' },
    ],
    interactive: { label: 'Interactive', caption: 'Race route and AI assistants, animated' },
    title: 'BarchaThon',
    kicker: 'AI-powered marathon platform',
    period: 'Mar – May 2026',
    context: 'Integrated project · ESPRIT School of Engineering · sports tech for the Tunisian running scene',
    award: "Selected by APII for START'APII, its incubation program toward the Startup Act prelabel",
    journey: {
      title: 'Incubation journey',
      steps: [
        {
          date: 'Jun 2026',
          title: 'Incubator competition · Bal des Projets 2026',
          text: 'Pitched BarchaThon to the jury at the 13th Bal des Projets, defending it with a business model canvas and a 5-year financial forecast built for the Tunisian market.',
        },
        {
          date: '2026',
          title: "Retained for START'APII",
          text: "APII (Agence de Promotion de l'Industrie et de l'Innovation) retained the project for START'APII, a structured support program toward the Startup Act prelabel.",
        },
        {
          date: 'Oct 21 – Dec 9, 2026',
          title: "START'APII program at ESPRIT",
          text: 'Took part in the program run by APII with ESPRIT, starting with design thinking and ideation, and received its certificate of participation.',
        },
        {
          date: 'Now',
          title: 'On the road to the Startup Act prelabel',
          text: 'Consolidating the project and refining the business model.',
          current: true,
        },
      ],
    },
    bullets: [
      'Full-stack marathon platform on a clean PHP/MySQL MVC architecture with admin, organiser and participant roles.',
      'Developed 3 AI assistants with Groq LLaMA 3.3 and Anthropic Claude for registration support, sponsor handling and dynamic poster generation.',
      'Face ID login with 128-dimension biometric descriptors, plus hands-free voice navigation with 50+ French commands and spoken feedback.',
      'Stripe payments, Google OAuth, Leaflet maps with Haversine routing and weather-based race-date recommendations (Open-Meteo).',
      'QR race bibs, PDF/Excel/CSV exports and a live analytics dashboard. Aligned with UN SDG 3 and SDG 17.',
    ],
    tags: ['PHP', 'MySQL', 'JavaScript', 'Claude API', 'Groq LLaMA 3.3', 'Stripe', 'OAuth', 'Leaflet.js'],
  },
  {
    id: 'urbantech',
    summary: 'Smart-city management in Qt/C++ connected to Arduino hardware.',
    highlights: ['5 city modules with full CRUD and exports', 'RFID access control and fire alerts', 'Face login and a live zone-monitoring map'],
    accent: '#86efd3',
    media: [
      { src: 'img/projects/urbantech-ui-login.webp', caption: 'Secure login: classic sign-in or face recognition', fit: 'contain', bg: '#0b1420' },
      { src: 'img/projects/urbantech-ui-citizens.webp', caption: 'Citizens module: records, search, sort and PDF export', fit: 'contain', bg: '#0b1420' },
      { src: 'img/projects/urbantech-ui-statistics.webp', caption: 'Demographic statistics dashboard', fit: 'contain', bg: '#0b1420' },
      { src: 'img/projects/urbantech-ui-security.webp', caption: 'Smart security: Arduino incidents and risk prediction', fit: 'contain', bg: '#0b1420' },
      { src: 'img/projects/urbantech-ui-trips.webp', caption: 'Transport module: trip planning on the city map', fit: 'contain', bg: '#0b1420' },
    ],
    interactive: { label: '3D city', caption: 'Live 3D city: monitored zones, traffic and a fire alert' },
    title: 'UrbanTech',
    kicker: 'Smart urban management platform',
    period: 'Sep – Dec 2025',
    context: 'Team project · Qt C++ & Arduino',
    bullets: [
      'Smart-city management platform in Qt/C++ with modules for citizens, transport, buildings, green spaces and employees: full CRUD, search, sorting and record export.',
      'Embedded features on Arduino: RFID access control, LCD employee interaction and fire-alert detection.',
      'Secure facial-recognition login and an interactive urban map for real-time zone monitoring.',
    ],
    tags: ['Qt', 'C++', 'Arduino', 'RFID', 'Facial recognition', 'Embedded systems'],
  },
  {
    id: 'finalwish',
    summary: 'A story-driven 2D platformer written from scratch in C with SDL.',
    highlights: ['Built from scratch by team MEGAEXI', '4 hand-crafted worlds: lake, village, lava, ice', 'Lightweight engine, Linux-first'],
    accent: '#ffc37a',
    badge: '1st place · Best Video Game',
    media: [
      { src: 'img/projects/finalwish-lake.webp', caption: 'Willow Lake: floating islands over a mirror lake', focus: '45% 40%' },
      { src: 'img/projects/finalwish-night.webp', caption: 'Night Village: silhouettes under a starry sky', focus: '55% 65%' },
      { src: 'img/projects/finalwish-lava.webp', caption: 'Lava Caves: “Beware, lava kills”', focus: '50% 75%' },
      { src: 'img/projects/finalwish-ice.webp', caption: 'Ice Tower: a frozen climb to the top', focus: '40% 60%' },
    ],
    title: 'The Final Wish',
    kicker: '2D platformer game',
    period: 'Jan – May 2025',
    context: 'Academic team project · team MEGAEXI · C & SDL',
    award: '1st place · Best Video Game · ESPRIT Game Design & Development Day (GD³)',
    certificate: {
      image: 'img/cert-gameday.jpg',
      kicker: 'GD³ · Game Day · ESPRIT',
      title: 'First Place, Best Video Game',
      text: 'Awarded to Touil Anas with team MEGAEXI for The Final Wish.',
    },
    bullets: [
      'Story-driven 2D platformer built from scratch in C with SDL, targeting Linux with a focus on lightweight performance.',
      'Contributed to level design and the surreal fantasy art direction: night landscapes, dark city zones, lava and ice stages, inspired by Hollow Knight and Neva.',
    ],
    tags: ['C', 'SDL', 'Linux', 'Level design', 'Art direction'],
  },
];

export const EXPERIENCE = [
  {
    kind: 'work' as const,
    role: 'Founding Engineer',
    org: 'AboveAndBeyondAI',
    period: '1 year',
    bullets: [
      'Founding engineer on an AI product, contributing across the stack from initial architecture to shipped features.',
      'Built and integrated LLM-powered features, working directly with model APIs and prompt design.',
      'Worked in a small, fast-moving team, owning features end to end: from spec to deployment and iteration on user feedback.',
    ],
  },
  {
    kind: 'work' as const,
    role: 'Social and Humanitarian Intern',
    org: 'La Poste Tunisienne',
    period: 'Jul 2025 · 1 month',
    place: 'Kairouan, Tunisia (on-site)',
    bullets: [
      'One-month internship with hands-on experience in customer service, financial operations and the UNIPOST platform.',
    ],
  },
  {
    kind: 'edu' as const,
    role: 'Computer Engineering · Data Science & AI',
    org: "ESPRIT · École Supérieure Privée d'Ingénierie et de Technologies",
    period: 'In progress',
    place: 'Tunisia',
    bullets: [
      'Machine learning, data analysis and visualization, statistics and probability, and Python for data, built on foundations in algorithms, databases and software engineering.',
    ],
  },
];

export const SKILL_GROUPS = [
  {
    label: 'Data & AI',
    color: '#5fe3c0',
    items: ['Machine Learning', 'Data Analysis', 'Data Visualization', 'Prompt Engineering', 'LLM APIs (Claude, Groq/LLaMA)', 'scikit-learn', 'pandas', 'PCA', 'Power BI', 'DAX'],
  },
  { label: 'Languages', color: '#7aa2ff', items: ['Python', 'SQL', 'C/C++', 'JavaScript', 'PHP'] },
  { label: 'Data & web', color: '#b18cff', items: ['MySQL', 'SQL Server', 'Django', 'REST APIs', 'MVC', 'HTML', 'CSS'] },
  { label: 'Tools & hardware', color: '#ffc37a', items: ['Git', 'Qt', 'SDL', 'Arduino', 'Stripe', 'OAuth', 'Leaflet.js'] },
];

export const SOFT_SKILLS = ['Teamwork & communication', 'Eager to learn new technologies', 'Problem-solving & debugging'];

export const AWARDS = [
  {
    title: 'KIZUNA 2026 Hackathon · Finalist',
    year: '2026',
    org: 'Tunisia × Japan · hosted at ESPRIT',
    detail: 'Top 10 of 115 teams with Ain-Mizu, as a member of team OneMore (Nov 21–22, 2026).',
    image: 'img/cert-kizuna.jpg',
    featured: true,
  },
  {
    title: 'Game Day · 1st Place, Best Video Game',
    year: '2025',
    org: 'Game Design & Development Day (GD³) · ESPRIT',
    detail: 'Won with The Final Wish, a 2D platformer in C & SDL, as a member of team MEGAEXI.',
    image: 'img/cert-gameday.jpg',
    featured: true,
  },
  {
    title: "START'APII Program · Tunis",
    year: '2026',
    org: 'Certificate of participation · APII & ESPRIT',
    detail: "Oct 21 – Dec 9, 2026: APII's support program toward the Startup Act prelabel, followed with BarchaThon.",
    image: 'img/cert-startapii.jpg',
  },
  {
    title: 'Bal des Projets · 13th edition',
    year: '2026',
    org: 'Incubator competition · ESPRIT',
    detail: "Pitched BarchaThon in the Incubator competition; the project was then retained by APII for START'APII, a support program toward the Startup Act prelabel.",
    image: 'img/cert-bal-2026.jpg',
  },
  {
    title: 'Bal des Projets · 12th edition',
    year: '2025',
    org: 'Certificate of participation · ESPRIT',
    image: 'img/cert-bal-2025.jpg',
  },
  {
    title: 'C & C++: At the Heart of Industry',
    year: '',
    org: 'ESPRIT · with STMicroelectronics, ACTIA & Maker Skills',
    image: 'img/cert-cpp.jpg',
  },
] as { title: string; year: string; org: string; detail?: string; image: string; featured?: boolean }[];

export const NAV = [
  { id: 'about', label: 'About' },
  { id: 'ain-mizu', label: 'Ain-Mizu' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills' },
  { id: 'contact', label: 'Contact' },
];

export const MARQUEE = [
  'Machine Learning',
  'LightGBM',
  'k-means',
  'Isolation Forest',
  'Sentinel-2',
  'Power BI',
  'SQL Server',
  'pandas',
  'scikit-learn',
  'LLM APIs',
  'Claude',
  'Groq LLaMA 3.3',
  'Python',
  'Data Visualization',
  'Three.js',
  'ESP32',
];
