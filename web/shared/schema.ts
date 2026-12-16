import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";
export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey(),
  data: text("data").notNull(),
});
export type Turn = {
  q: string;
  a: string;
  date: string;
  kind: "answer" | "ask" | "skip" | "follow";
  image?: string;
  reply?: string;
  topic: number;
  sample?: boolean;
};
export type Person = {
  name: string;
  role: string;
  topic: number;
  next: string;
  turns: Turn[];
};
export type Item = {
  title: string;
  owner: number;
  due: number;
  done: boolean;
  detail: string;
  source?: string;
  deferred?: boolean;
  shift?: number;
  cause?: string;
  response?: string;
};
export type State = {
  version: number;
  start: number;
  people: Person[];
  items: Item[];
  log: string[];
  phase: number;
};
export const day = 86400000;
export const phases = [
  "Project kickoff",
  "Discovery",
  "Solution design",
  "Configuration",
  "Testing & UAT",
  "Go-live",
];
export const schedule = [
  [0, 5],
  [5, 19],
  [17, 30],
  [27, 43],
  [40, 52],
  [52, 56],
];
export const topics = [
  [
    [
      "Program scope",
      "How many contingent workers are active today, and where are they based?",
      "A rough count by country is enough. Leave out worker names.",
    ],
    [
      "Growth",
      "How many hires do you expect in the next 12 months, and in which teams?",
      "Estimates by quarter are useful, especially around peak seasons.",
    ],
    [
      "Ownership",
      "Who owns this program and which teams will we work with directly?",
      "Include business roles for sign-off and escalation.",
    ],
    [
      "Success",
      "What needs to improve by go-live and 90 days later?",
      "For example, compare current and target days to start.",
    ],
    [
      "Deadlines",
      "Which deadlines cannot move, and what can wait until phase two?",
      "Consider contract renewals, peak hiring and fiscal dates.",
    ],
  ],
  [
    [
      "Last hire",
      "Think about the last contractor you hired. What did you need, where, and how did you start the request?",
      "Walk me through a real example using fictional details. Include the role and location.",
    ],
    [
      "Budget",
      "Which roles will you hire next, and what budget do you have by role and location?",
      "A range is fine. Include currency and whether this is hourly or total.",
    ],
    [
      "Before posting",
      "Who approves a job before you can post it? What changes for an urgent request?",
      "Include requests that happen by email or outside the system.",
    ],
    [
      "Selection",
      "How do you choose a candidate and hand them off for onboarding?",
      "Describe the interview, decision and who takes over.",
    ],
    [
      "First day",
      "What usually holds up a start, and how do you work around it?",
      "Think about equipment, paperwork, access or an absent approver.",
    ],
  ],
  [
    [
      "Engagement types",
      "How many workers use each arrangement: independent contractor, AOR, EOR, staffing agency or SOW?",
      "AOR means agent of record. EOR means employer of record. SOW means statement of work.",
    ],
    [
      "Classification",
      "Who decides classification and where do you record the decision?",
      "Include country exceptions and any classification questionnaire.",
    ],
    [
      "Onboarding",
      "Which steps are required after selection before someone can start?",
      "Include contracts, identity checks, access and equipment.",
    ],
    [
      "Compliance",
      "Which documents and local checks vary by worker type and location?",
      "Name document types, not personal details or files.",
    ],
    [
      "Offboarding",
      "Who handles extensions, end dates and access removal?",
      "Tell me what happens when a contract ends early.",
    ],
  ],
  [
    [
      "Spend",
      "What annual budget covers contingent labor, and how much falls outside the program?",
      "Approximate totals by currency are fine.",
    ],
    [
      "Rate limits",
      "What pay threshold requires Finance approval, and who signs off?",
      "Include currency, rate versus total contract amount and the exact boundary.",
    ],
    [
      "Controls",
      "How do you stop off-contract spend or work above a purchase order limit?",
      "What happens if a manager exceeds the budget?",
    ],
    [
      "Approval path",
      "Who approves hours, rate changes, expenses and late submissions?",
      "Mention delegates when approvers are unavailable.",
    ],
    [
      "Billing",
      "How should invoices be grouped, matched and paid?",
      "Include cost centers, currencies, payment terms and disputes.",
    ],
  ],
  [
    [
      "Systems",
      "Which systems handle recruiting, onboarding, payroll and finance today?",
      "Include the system of record for workers, suppliers, rates and spend.",
    ],
    [
      "Connections",
      "Once a candidate is selected, which third-party systems need data?",
      "Consider background checks, identity, e-signatures and provisioning.",
    ],
    [
      "Data flow",
      "Which IDs connect the systems, and what moves in real time versus nightly?",
      "Describe direction, fields and transfer method. Never provide credentials.",
    ],
    [
      "Migration",
      "Which records must move, and how will you verify the migration?",
      "Include historical scope, duplicates and reconciliation.",
    ],
    [
      "Readiness",
      "Who owns sandbox testing, and what must pass before go-live?",
      "Include access requirements, failure scenarios and sign-off.",
    ],
  ],
];
export function seed(): State {
  const start =
    (Math.floor(Date.now() / day) - 7 - ((new Date().getUTCDay() + 6) % 7)) *
    day;
  const people = [
    ["Maya Chen", "Program owner"],
    ["Daniel Brooks", "Hiring manager"],
    ["Amara Davis", "HR & compliance"],
    ["Ravi Patel", "Finance lead"],
    ["Sophie Martin", "IT & integrations"],
  ].map(([name, role], i) => {
    let samples = [
      [
        "About 240 workers in the US, UK and Canada.",
        "We expect 80 hires across Engineering and Marketing next year.",
        "Program Operations owns the rollout with HR, Finance and IT.",
      ],
      [],
      [
        "We have 140 independent contractors, 60 EOR and 40 agency workers.",
        "HR reviews classification in our HR system.",
      ],
      ["About USD 6 million annually. Off-program spend is still unknown."],
      [
        "Our ATS handles recruiting. HR owns the worker record and the ERP tracks spend.",
        "Identity and background screening need a trigger after selection.",
      ],
    ][i];
    return {
      name,
      role,
      next: "",
      topic: samples.length,
      turns: samples.map((a, j) => ({
        a,
        q: topics[i][j][1],
        kind: "answer" as const,
        date: new Date(start + day * 7).toISOString(),
        sample: true,
        topic: j,
      })),
    };
  });
  return {
    start,
    people,
    phase: 1,
    version: 0,
    log: [],
    items: [
      {
        title: "Confirm finance approval thresholds",
        detail: "Document currency, limit, equality rule and backup approver.",
        owner: 3,
        due: 10,
        done: false,
      },
      {
        title: "Map the hiring request process",
        detail: "Capture the last request from job posting to selection.",
        owner: 1,
        due: 11,
        done: false,
      },
      {
        title: "Share the onboarding checklist",
        detail:
          "Describe steps by worker category. Do not upload personal records.",
        owner: 2,
        due: 12,
        done: false,
      },
      {
        title: "Confirm integration owners",
        detail: "Identify an owner for each interface and a test contact.",
        owner: 4,
        due: 14,
        done: false,
      },
    ],
  };
}
