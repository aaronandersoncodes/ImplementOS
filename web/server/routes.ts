import type { Express } from "express";
import { seed, day, topics, Turn } from "@shared/schema";
import { persist, read } from "./storage";
import { clarify, follow, change, unsure, transcribe } from "./intelligence";
function check(v: any, status = 400) {
  if (!v) throw Object.assign(Error(), { status });
}
const str = (s: any, max = 3800) => typeof s === "string" && s.length <= max;
const num = (i: any, max = 4) => Number.isInteger(i) && i >= 0 && i <= max;
export function registerRoutes(app: Express) {
  app.get("/api/project", (_, res) => {
    res.json(read());
  });
  app.post("/api/voice", async (req, res) => {
    const { audio } = req.body;
    check(str(audio, 1400000));
    const buf = Buffer.from(audio, "base64");
    check(buf.length >= 6400 && buf.length % 2 === 0);
    res.json({
      text: await transcribe(
        Float32Array.from(
          new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2),
          (x) => x / 32768,
        ),
      ),
    });
  });
  app.post("/api/project", async (req, res) => {
    const b = req.body;
    let d = read();
    check(b.version === d.version, 409);
    check(num(b.role));
    const p = d.people[b.role],
      now = Math.floor((Date.now() - d.start) / day);
    switch (b.type) {
      case "turn": {
        const { question, text, image, mode, role } = b;
        check(
          p.topic < 5 && question === (p.next || topics[role][p.topic][1]),
          409,
        );
        check(
          str(text) &&
            ["skip", "ask", "answer"].includes(mode) &&
            (mode === "skip" || text.trim()),
        );
        check(
          str(image, 1500000) &&
            (!image || /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(image)),
        );
        const t: Turn = {
          q: question,
          a: text,
          topic: p.topic,
          date: new Date().toISOString(),
          kind: "answer",
          image,
        };
        const source = "S" + (role + 1) + "-" + (p.turns.length + 1);
        const task = (title: string, detail: string) => {
          d.items.push({
            title,
            detail,
            owner: role,
            due: now + 2,
            done: false,
            source,
          });
        };
        if (
          mode === "ask" ||
          (text.endsWith("?") &&
            /^(what does|can you|what is|how do i|could you|why are)/i.test(
              text,
            ))
        ) {
          t.kind = "ask";
          t.reply = await clarify(text, role, p.topic);
        } else if (mode === "skip" || unsure(text)) {
          t.kind = "skip";
          task("Clarify " + topics[role][p.topic][0].toLowerCase(), question);
          d.items[d.items.length - 1].deferred = true;
          t.reply =
            "I’ve added this to Open items for " +
            p.name +
            ". It stays unresolved until reviewed.";
          p.next = "";
          p.topic++;
        } else {
          if (change(text))
            task(
              "Review change and timeline impact",
              text +
                "\nCheck expected outcome, software versus process, affected milestones and estimated days. No automatic schedule change.",
            );
          if (!p.next)
            p.next = await follow(
              text,
              role,
              p.topic,
              p.turns.map((t) => t.q),
            );
          else {
            const original = p.turns.findLastIndex(
              (x) => x.topic === p.topic && x.kind === "answer",
            );
            const review = d.items.find(
              (x) => x.source === "S" + (role + 1) + "-" + (original + 1),
            );
            if (review) {
              const software = /software|platform|system|bug|technical/i.test(
                text,
              );
              const process = /process|manual|handoff|training/i.test(text);
              review.cause =
                software && process
                  ? "Software and process mentioned"
                  : software
                    ? "Software mentioned"
                    : process
                      ? "Process mentioned"
                      : "Needs investigation";
              const estimate = text.match(
                /\b(\d{1,3})\s+(calendar )?(days?|weeks?)\b/i,
              );
              if (estimate)
                review.shift =
                  Number(estimate[1]) *
                  (estimate[3].toLowerCase().startsWith("week") ? 7 : 1);
              review.detail += "\nFollow-up " + source + ": " + text;
              t.reply =
                "I’ve added the explanation to the change review. " +
                (review.shift !== undefined
                  ? "Possible impact: " +
                    review.shift +
                    " calendar days, subject to confirmation. "
                  : "Timing needs confirmation. ") +
                "The project dates have not changed.";
            }
            p.next = "";
            t.kind = "follow";
          }
          if (!p.next) p.topic++;
        }
        p.turns.push(t);
        break;
      }
      case "toggle":
        check(num(b.i, d.items.length - 1));
        check(!d.items[b.i].deferred || d.items[b.i].response);
        d.items[b.i].done = !d.items[b.i].done;
        break;
      case "schedule":
        check(
          num(b.phase, 5) && num(b.start, 4102444800000) && b.start % day === 0,
        );
        d.start = b.start;
        d.phase = b.phase;
        break;
      case "names":
        check(
          Array.isArray(b.names) &&
            b.names.length === 5 &&
            b.names.every((x: any) => str(x, 42) && x.trim()),
        );
        d.people.forEach((p, i) => (p.name = b.names[i].trim()));
        break;
      case "item": {
        check(
          num(b.owner) &&
            Number.isInteger(b.due) &&
            Math.abs(b.due) < 36500 &&
            str(b.title, 240) &&
            b.title.trim() &&
            str(b.detail, 9600),
        );
        const item = {
          title: b.title,
          owner: b.owner,
          due: b.due,
          detail: b.detail,
        };
        if (b.i === -1) d.items.push({ ...item, done: false });
        else {
          check(num(b.i, d.items.length - 1));
          const prev = d.items[b.i];
          if (
            prev.deferred &&
            b.response?.trim() &&
            prev.response !== b.response
          ) {
            check(str(b.response, 3000));
            const [s, j] = prev.source!.slice(1).split("-").map(Number);
            const orig = d.people[s - 1].turns[j - 1];
            d.people[b.owner].turns.push({
              topic: orig.topic,
              q: orig.q,
              a: b.response,
              kind: "follow",
              date: new Date().toISOString(),
              reply: "Response recorded for " + prev.source + ".",
            });
            prev.response = b.response;
            prev.done = true;
          }
          Object.assign(d.items[b.i], item);
        }
        break;
      }
      case "reset":
        d = { ...seed(), version: d.version };
        if (b.blank) {
          d.people.forEach((p) => {
            p.turns = [];
            p.topic = 0;
          });
          d.items = [];
        }
        break;
      default:
        check(false);
    }
    check(JSON.stringify(d).length < 26000000, 413);
    res.json(persist(d));
  });
}
