import nityaPhoto from "@/assets/nitya-portrait.webp";
import narenPhoto from "@/assets/naren-student.webp";
import srideviPhoto from "@/assets/sridevi-student.webp";
import sureshPhoto from "@/assets/suresh-babu-portrait.webp";
import karthikPhoto from "@/assets/karthik-avatar.webp";
// Editable course content. Replace placeholders with the verified Craft to Career data.
export const mentors = [
  {
    name: "Suresh Babu",
    role: "Senior UI/UX & Product Designer • 6+ Years Industry Experience",
    focus: "UI Design + UX Design + Practical Design Thinking",
    expertise: ["UI Design", "UX Design", "Design Systems", "Practical workflows"],
    intro: "Guides learners from visual UI execution to end-to-end UX problem solving, design systems, and practical AI-assisted workflows used in real product teams.",
    photo: sureshPhoto,
    initials: "SB",
  },
  {
    name: "Nitya",
    role: "UX / Product Designer",
    focus: "UX Strategy + Product Thinking + User-Centred Design",
    expertise: ["UX Strategy", "Product Thinking", "User-Centred Design"],
    intro: "Helps learners connect user needs with product decisions and clear UX strategy.",
    photo: nityaPhoto,
    initials: "N",
  },
];

// Students featured in the home page hero.
export const students = [
  { name: "Naren", role: "UI/UX Design Intern", company: "LB Elite Travels", photo: narenPhoto, initials: "N" },
  { name: "Sridevi", role: "Independent UX Designer", company: "Freelancer", photo: srideviPhoto, initials: "S" },
];

export type Module = { title: string; description: string; lessons: string[]; milestone?: string; duration?: string };

// Eight weekly modules, taken from the Craft to Career UX/UI Curriculum PDF.
export const modules: Module[] = [
  { duration: "Week 1", title: "UX/UI Foundations", description: "Build foundational design thinking, explore UX vs UI vs Product roles and get hands-on with Figma and AI-augmented design.", lessons: ["Design Basics & Roles", "HCD/UCD & Figma Fundamentals", "AI-augmented problem framing"], milestone: "Problem Brief" },
  { duration: "Week 2", title: "UX Research & Problem Discovery", description: "Plan and conduct user interviews, surveys and competitor analysis using qualitative and quantitative research methods.", lessons: ["Research planning & interview guides", "Interviews, surveys & competitor scan", "Synthesis & problem preparation"], milestone: "UX Research Repository + Research Summary" },
  { duration: "Week 3", title: "Research Synthesis & Problem Definition", description: "Turn research data into evidence-backed insights and frame a clear design challenge.", lessons: ["Affinity mapping & insight statements", "Personas, Empathy Maps & Journey Mapping", "Problem Statements & HMW Questions"], milestone: "UX Strategy + Problem Definition Document" },
  { duration: "Week 4", title: "Ideation, Product Thinking & Experience Architecture", description: "Generate and select solution ideas, scope the MVP and map the end-to-end experience.", lessons: ["Ideation & Solution Selection", "MVP Scoping & Feature Prioritization", "Information Architecture & User Flows"], milestone: "Solution Strategy + MVP + IA + User Flow" },
  { duration: "Week 5", title: "UX Design, Wireframing & Interaction Design", description: "Progress from low-fidelity sketches to an approved mid-fidelity prototype across core user flows.", lessons: ["Layout exercises & low-fi wireframes", "Interaction Patterns & Edge States", "Prototype linking in Figma"], milestone: "Low/Mid-Fidelity UX Prototype" },
  { duration: "Week 6", title: "UI Design, Design Systems & AI-Assisted Visual Exploration", description: "Build a complete high-fidelity UI with visual hierarchy, grids and a basic UI system, using AI moodboards for visual direction.", lessons: ["Typography, grids & colour", "Accessibility & Components", "Design system & AI visual direction"], milestone: "High-Fidelity UI + Basic UI System" },
  { duration: "Week 7", title: "Prototyping, Usability Testing & Iteration", description: "Create fully linked prototypes, run structured usability tests and iterate on the findings.", lessons: ["Build Interactive Prototypes", "Plan & Conduct Usability Tests", "Analyze Feedback & Iterate"], milestone: "Tested & Iterated Prototype" },
  { duration: "Week 8", title: "Project Completion, Portfolio & Career Preparation", description: "Polish your final project, publish your case study and portfolio, and prepare for interviews.", lessons: ["Final prototype polish", "Case Study, Portfolio & Resume", "Interview Prep & Career Readiness"], milestone: "Complete Project + Case Study + Career Foundation" },
];

// Eight weekly modules, taken from the Craft to Career Career Communication Curriculum PDF.
export const commModules: Module[] = [
  { duration: "Week 1", title: "Portfolio Audit & Positioning", description: "Audit your case studies, Figma files, LinkedIn and resume to find what blocks recruiter callbacks, then reframe your work around product decisions.", lessons: ["1:1 baseline & gap diagnosis", "Recruiter & career positioning", "Decision-led case study outline"], milestone: "Audited Portfolio & Case Study Outline" },
  { duration: "Week 2", title: "ATS Resume & 7-Day Web Sprint", description: "Rewrite your resume with product-team vocabulary and run a rapid 7-day responsive Web/SaaS case study with practical AI integration.", lessons: ["Industry terms & ATS resume overhaul", "AI-assisted job targeting workflow", "7-day niche website case study"], milestone: "ATS Resume + 2nd Web/SaaS Case Study" },
  { duration: "Week 3", title: "Storytelling & Product Metrics", description: "Build persuasive spoken narratives around business metrics, user trade-offs and AI decisions.", lessons: ["The 60-second intro pitch", "STAR framework & North Star KPIs", "10-minute case study pitch deck"], milestone: "10-Min Pitch Deck & Metric Narrative" },
  { duration: "Week 4", title: "Whiteboard Challenges", description: "Build calm, structured problem-solving habits for live design exercises, thinking out loud in clear English.", lessons: ["30-minute whiteboard blueprint", "Thinking out loud in English", "2 timed whiteboard walkthroughs"], milestone: "2 Timed Whiteboard Walkthroughs" },
  { duration: "Week 5", title: "Critique Defense & Mock Round 1", description: "Remove hesitation and pressure-test your portfolio defense in a realistic 1:1 mock interview.", lessons: ["High-signal UX English & keywords", "Defending design critiques & tough Q&A", "Recorded mock interview (Round 1)"], milestone: "Recorded Mock & Fix Scorecard" },
  { duration: "Week 6", title: "Full-Loop Mock Calibration", description: "Polish pacing, executive presence and company-specific positioning for final interview readiness.", lessons: ["End-to-end interview loop simulation", "Pacing & executive presence", "Company-specific pitch calibration"], milestone: "Interview-Ready Final Sign-Off" },
  { duration: "Week 7", title: "Job Blitz & Live Call Coaching", description: "Turn interview readiness into recruiter calls and design rounds through structured outreach.", lessons: ["Multi-portal application sprint", "Direct recruiter & design lead outreach", "Live call & assignment debriefs"], milestone: "Active Interview Pipeline" },
  { duration: "Week 8", title: "HR Negotiation & Offer Closing", description: "Master final HR discussions, salary negotiation and a smooth start in your design role.", lessons: ["2026 market salary benchmarks", "HR round & gap framing mastery", "Offer evaluation & negotiation playbook"], milestone: "Offer Evaluation & Closing Playbook" },
];

export type MentorshipStep = { title: string; subtitle: string; points: readonly string[] };

// Six adaptive steps for the private 1:1 Mentorship 8-week (48-day) track.
export const mentorshipSteps: readonly MentorshipStep[] = [
  {
    title: "Step 1: Goal & Skill Baseline Call",
    subtitle: "Week 1 · 1:1 Call",
    points: [
      "Assess current UI/UX foundation, tool comfort, and real skill gaps",
      "Clarify target role, timeline, and learning priorities on a private call",
    ],
  },
  {
    title: "Step 2: Custom 48-Day Roadmap",
    subtitle: "Week 1 · Blueprint",
    points: [
      "Build a personalized curriculum specifically tailored to your goals",
      "Combine UI/UX fundamentals, AI workflows, Design Systems, or Career Communication as needed",
    ],
  },
  {
    title: "Step 3: Private 1:1 Live Sessions",
    subtitle: "Weeks 1 to 8 · Private Room",
    points: [
      "Dedicated live room with only you and your mentor",
      "Move at a focused pace with zero batch crowd or distractions",
    ],
  },
  {
    title: "Step 4: Adaptive Weekly Updates",
    subtitle: "Ongoing · Flexible Plan",
    points: [
      "Curriculum updates dynamically based on your weekly progress",
      "Direct support for real blockers, Figma files, and practical assignments",
    ],
  },
  {
    title: "Step 5: Portfolio, Case Study & AI Polish",
    subtitle: "Weeks 5 to 7 · Hands-On",
    points: [
      "Direct critique on your projects and decision-led case study structure",
      "Practical AI workflow guidance and ATS resume refinement on your work",
    ],
  },
  {
    title: "Step 6: Interview Defense & Final Sign-Off",
    subtitle: "Week 8 · Career Ready",
    points: [
      "Focused mock interviews, critique defense, and tough Q&A practice",
      "Clear post-program action plan to apply and interview with confidence",
    ],
  },
];

export const mentorshipIncluded: readonly string[] = [
  "Custom curriculum built after a 1:1 call",
  "Private room with only you and your mentor",
  "8 weeks across 48 guided learning days",
  "Roadmap updated dynamically as you progress",
  "Direct Figma, portfolio & AI workflow reviews",
  "Tailored interview prep & live feedback",
  "Zero batch crowd, full mentor focus",
];

export const mentorshipPlanCard = {
  heading: "How Your 1:1 Plan Works",
  description: "Built for 1 learner at a time across 48 guided days (8 weeks). Topics adapt after your initial call.",
  steps: ["01 Goal Call", "02 Custom 48-Day Roadmap", "03 Confirm & Start 1:1"],
} as const;

export const mentorshipPricing = {
  fee: 23999,
  eyebrow: "Private 1:1 mentorship · 8 Weeks",
  smallLabel: "Fixed 1:1 fee",
  subLabel: "48 guided days · 1 learner only",
  infoNote: "Starts with a goal mapping call to design your custom roadmap.",
  trackTitle: "1:1 Personalized Mentorship",
  ctaLabel: "Book 1:1 Plan Call",
  primaryHelper: "Start with a 15-min goal call. Custom roadmap sent before kickoff.",
  secondaryCtaLabel: "Enroll in 1:1 Plan",
  microcopy: "Fixed ₹23,999 fee · Private payment link sent after fit call.",
} as const;

export const courseVideoUrl = ""; // set the course introduction video URL (mp4)
export const enrollUrl = "#enroll";
export type CourseKey = "uiux" | "comm";
export const courseTitles: Record<CourseKey, string> = { uiux: "UI/UX + AI Design", comm: "Career Communication" };
// Checkout amounts: pay the reservation today, balance within the due window.
// `discount` comes from a webinar code validated by the server (codes are managed on /admin).
export type PriceTerms = { value: number; fee: number; reservation: number; balanceDueDays: number; acceptsCoupons: boolean };
// Pass the published terms (see termsFor in src/lib/site.ts); the server uses the course_pricing table.
export type PaymentOption = "reservation" | "full";
export function checkoutSummary(t: PriceTerms, discount = 0, option: PaymentOption = "reservation") {
  const couponApplied = t.acceptsCoupons && discount > 0;
  const total = couponApplied ? Math.max(t.fee - discount, t.reservation) : t.fee;
  const payToday = option === "full" ? total : t.reservation;
  return { couponApplied, total, payToday, balance: total - payToday, dueDays: t.balanceDueDays };
}

// Display content per course. Live prices come from the admin-managed course_pricing table; these numbers are only the fallback.
// UI/UX: everyone pays `fee`; webinar attendees use a coupon worth `couponDiscount`.
export const courseInvestments = {
  uiux: { value: 14999, fee: 8999, couponDiscount: 1000, acceptsCoupons: true, reservation: 1500, balanceDueDays: 7, note: "Get the special discount while you are attending the webinar.", curriculumPdf: "/downloads/craft-to-career-curriculum.pdf" },
  comm: { value: 17999, fee: 9999, couponDiscount: 0, acceptsCoupons: true, reservation: 2500, balanceDueDays: 7, note: undefined, curriculumPdf: "/downloads/career-communication-curriculum.pdf" },
} as const;

export const feeAfterCoupon = (course: keyof typeof courseInvestments) => courseInvestments[course].fee - courseInvestments[course].couponDiscount;
export const balanceAfterReservation = (course: keyof typeof courseInvestments, withCoupon = false) =>
  (withCoupon ? feeAfterCoupon(course) : courseInvestments[course].fee) - courseInvestments[course].reservation;

export type Testimonial = {
  id: string;
  name: string;
  role: string;
  program: string;
  photo: string;
  quote: string;
  hasVideo: boolean;
  videoUrl: string;
};

// Cohort student stories shown in the unified split testimonial showcase on the home page.
// Naren and Sridevi include video testimonials; Karthik shows his studio portrait and written story.
export const testimonials: readonly Testimonial[] = [
  {
    id: "naren",
    name: "Naren",
    role: "UI/UX Design Intern, LB Elite Travels",
    program: "UI/UX + AI Design",
    photo: narenPhoto,
    quote: "I had already completed a full UI/UX course elsewhere, yet I still lacked clarity. Joining Craft to Career after their webinar changed everything. They taught real-time UX problem solving and how to reverse-engineer products so I can adapt to any future tool beyond AI. Now I have complete confidence to crack interviews.",
    hasVideo: true,
    videoUrl: "/videos/naren-feedback.mp4",
  },
  {
    id: "sridevi",
    name: "Sridevi",
    role: "Independent UX Designer, Freelancer",
    program: "UI/UX + AI Design",
    photo: srideviPhoto,
    quote: "Coming back after a career gap, I had lost my confidence as a UI designer. Craft to Career helped me truly understand why UX thinking and design systems matter, not just screens. Today, I feel confident articulating my design decisions and cracking product design interviews.",
    hasVideo: true,
    videoUrl: "/videos/sridevi-feedback.mp4",
  },
  {
    id: "karthik",
    name: "Karthik",
    role: "Career Switcher (Ex-Animator to UI/UX Designer)",
    program: "Career Communication",
    photo: karthikPhoto,
    quote: "Joining the Craft to Career Communication Program gave me total clarity on how to present myself. Instead of generic templates, I learned how to structure my case studies through proper storytelling and refine my resume so I can confidently explain my design decisions in interviews.",
    hasVideo: false,
    videoUrl: "",
  },
];
