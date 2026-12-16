import { env, pipeline } from "@huggingface/transformers";
import { topics } from "@shared/schema";
env.allowRemoteModels = false;
env.localModelPath = process.cwd() + "/models/";
const embed: any = pipeline("feature-extraction", "all-MiniLM-L6-v2", {
  dtype: "q8",
});
let speech: any;
export async function transcribe(samples: Float32Array) {
  if (!samples.some((v) => Math.abs(v) > 0.018)) return "";
  speech ??= pipeline("automatic-speech-recognition", "whisper-tiny.en", {
    dtype: "q8",
  });
  const result = await (await speech)(samples, { max_new_tokens: 130 });
  return result.text.trim();
}
const faq = [
  [
    "EOR employer of record meaning",
    "An employer of record employs a worker for a client. Describe who signs the employment agreement and handles payroll in your process.",
  ],
  [
    "AOR agent of record meaning",
    "An agent of record typically helps administer independent contractor engagements. Describe who handles classification, contracts and payment.",
  ],
  [
    "SOW statement of work services",
    "SOW means statement of work. Describe the deliverable, milestone and acceptance process rather than individual hours.",
  ],
  [
    "VMS vendor management system meaning",
    "VMS means vendor management system. Include where you manage requests, suppliers, workers and invoices.",
  ],
  [
    "What is a hiring rate card?",
    "A rate card lists agreed prices by role, location or supplier. A fictional range with currency and unit is enough here.",
  ],
  [
    "What is an API or integration?",
    "An integration passes data between systems. What starts the transfer, which records move and which system receives them?",
  ],
  [
    "What if I do not know the answer?",
    "Choose Follow up later to create an open item. You can assign it to the right owner in Open items.",
  ],
  [
    "Who can see my information? privacy confidential training",
    "All workspace users can review saved entries in this demo. We use inputs for workflow discovery, not model training. Use fictional data only.",
  ],
  [
    "What is a contractor or contingent worker?",
    "Include temporary staff, independent contractors and other external workers. Explain how your organization counts them.",
  ],
  [
    "How do I send a screenshot?",
    "Attach or paste a fictional screenshot and describe what it shows. The image is for human review, not automatic interpretation.",
  ],
  [
    "What is a purchase order PO?",
    "A purchase order records approved spend. Describe who issues it, its limit and what happens if a bill exceeds that limit.",
  ],
];
const branches = [
  [
    "We need to change the process or replace software. The current tool is broken.",
    "What problem would that solve? Is the cause a software limitation, a process gap, or both? Which milestone could slip and by how many days?",
  ],
  [
    "Urgent exceptions skipped approval bypass email spreadsheet manual workarounds",
    "Walk me through the last exception. Who allowed it and where should that decision be recorded?",
  ],
  [
    "An approval is blocked when a manager is unavailable or on leave",
    "Who can act as a backup, and how long should the request wait before escalation?",
  ],
  [
    "A late start or onboarding delay causes missed deadlines",
    "What caused the delay last time, and how many days did it add?",
  ],
  [
    "A threshold, hourly rate or budget needs finance approval",
    "Does the limit apply at the exact amount or only above it? Which currency, unit and approver should we record?",
  ],
  [
    "We hire international contractors in multiple countries",
    "Which worker type or country needs a different process, and who checks that exception?",
  ],
  [
    "Our integration syncs records between multiple systems",
    "What event starts the transfer, and who responds if it fails?",
  ],
  [
    "Compliance documentation and background screening checks",
    "Which missing documents prevent a start, and who can verify completion?",
  ],
  [
    "Demand for future hiring and growth by department",
    "How is the forecast split by role and location, and when do you expect the busiest quarter?",
  ],
];
async function rank(text: string, rows: string[][]) {
  const model = await embed;
  const vectors = (
    await model([text.slice(0, 650), ...rows.map((r) => r[0])], {
      pooling: "mean",
      normalize: true,
    })
  ).tolist();
  return rows
    .map((row, i) => ({
      reply: row[1],
      score: vectors[0].reduce(
        (s: number, v: number, k: number) => s + v * vectors[i + 1][k],
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score)[0];
}
export const change = (s: string) =>
  /\b(instead|change (?:our|the|this|from|to)|replace|increase (?:the|our)|raise (?:the|our)|reduce the|new requirement|switch to|remove (?:the|our))\b/i.test(
    s,
  );
export const unsure = (s: string) =>
  /^(not sure|i (?:do not|don't|don’t) know|no idea|unsure|unknown|tbd|to be confirmed|not known)\b/i.test(
    s.trim(),
  );
export async function clarify(s: string, role: number, i: number) {
  const help = topics[role][i][2];
  const direct = faq.find(
    (r, k) =>
      k < 4 && new RegExp("\\b" + r[0].split(" ")[0] + "\\b", "i").test(s),
  );
  if (direct) return direct[1];
  const best = await rank(s, faq);
  return best.score > 0.49
    ? best.reply
    : "For this question: " +
        help +
        " If that does not resolve it, choose Follow up later for a human review.";
}
export async function follow(
  s: string,
  role: number,
  i: number,
  used: string[],
) {
  let best = await rank(s, branches);
  if (change(s)) return branches[0][1];
  if (role === 0 && i === 0 && !/\d/.test(s))
    return "About how many active workers should we plan for? An estimate or range is enough.";
  if (role === 0 && i === 0 && s.split(/\s+/).length < 5)
    return "Where are these workers located? Please break the count down by country if possible.";
  if (role === 1 && i === 0 && s.split(/\s+/).length < 8)
    return "Which team and location was that for, and what did you do first to open the role?";
  if (role === 3 && i === 1 && !/no (limit|threshold)|not applicable/i.test(s))
    return branches[4][1];
  if (/\b(urgent|bypass|workaround|skipped|rogue)\b/i.test(s))
    return branches[1][1];
  if (s.split(/\s+/).length < 3 && !/^(none|n\/a|not applicable)$/i.test(s))
    return topics[role][i][2] + " What should we record?";
  if (best.score > 0.43 && !used.includes(best.reply)) return best.reply;
  return "";
}
