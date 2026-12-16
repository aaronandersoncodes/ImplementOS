import { useEffect, useState, useRef } from "react";
import {
  Layers,
  LayoutDashboard,
  MessagesSquare,
  ListChecks,
  NotebookText,
  HelpCircle,
  CalendarDays,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  Check,
  CheckCircle2,
  Circle,
  Plus,
  Mic,
  Square,
  Paperclip,
  MonitorUp,
  SendHorizontal,
  X,
  LockKeyhole,
  Download,
  Sparkles,
  Building2,
  Milestone,
  Flag,
  Clock3,
  Expand,
  SlidersHorizontal,
  Users,
  ClipboardList,
  BookOpen,
  Settings2,
  FlaskConical,
  Rocket,
  MessageCircleQuestion,
  TriangleAlert,
  Trash2,
  ChartNoAxesGantt,
  Presentation,
  Undo2,
} from "lucide-react";
import {
  State,
  Person,
  Turn,
  topics,
  day,
  phases,
  schedule,
} from "@shared/schema";
import { apiRequest } from "./lib/queryClient";

const pages = ["Overview", "Discovery", "Open items", "Meeting notes"];
const icons = [LayoutDashboard, MessagesSquare, ListChecks, NotebookText];
const pic = (i: number) => (
  <img className="avatar" alt="" src={"./p" + i + ".jpg"} />
);
const date = (t: number) =>
  new Date(t).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const fmt = (d: string) =>
  new Date(d).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const logo = (
  <svg viewBox="0 0 32 32" width="31" height="31" fill="currentColor">
    <path d="M2 9 16 2l14 7-14 7zM2 16l5-2.5 9 4.5 9-4.5 5 2.5-14 7zM2 23l5-2.5 9 4.5 9-4.5 5 2.5-14 7z" />
  </svg>
);
const notice =
  "Treat responses as confidential to your organization. ImplementOS uses entries only for workflow discovery and design, never to train AI models.";
const desc =
  "Shared demo: anyone with workspace access can view all roles and saved answers. Use fictional data only.";
export default function App() {
  const [d, set] = useState<State>(),
    [page, P] = useState(0),
    [role, R] = useState(1),
    [modal, M] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [showDone, D] = useState(false),
    [zoom, Z] = useState(false),
    [idx, I] = useState(0),
    [filter, F] = useState(-1);
  const [draft, A] = useState(""),
    [img, G] = useState(""),
    [ask, K] = useState(false),
    [rec, V] = useState(false),
    [process, W] = useState(""),
    [view, U] = useState(""),
    [detail, L] = useState(-1);
  const bottom = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    recorder = useRef<MediaRecorder | null>(null),
    entry = useRef<HTMLTextAreaElement>(null);
  async function refresh() {
    try {
      let x = await (await apiRequest("GET", "/api/project")).json();
      set((old) => (!old || old.version < x.version ? x : old));
    } catch {
      E("Could not refresh the project. Check your connection and retry.");
    }
  }
  useEffect(() => {
    refresh();
    let timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (page === 1) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [page, role, d?.people[role].turns.length]);
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") {
        M("");
        U("");
      }
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  if (!d)
    return (
      <div className="loading">
        {error || "Opening ImplementOS…"}
        {error && <button onClick={refresh}>Retry</button>}
      </div>
    );
  const completed = (p: Person, i: number) =>
    p.topic -
    d.items.filter(
      (t) =>
        t.deferred && !t.response && t.source?.startsWith("S" + (i + 1) + "-"),
    ).length;
  const data = d,
    user = d.people[role],
    q = topics[role][user.topic],
    question = user.next || q?.[1],
    open = d.items.filter((x) => !x.done),
    current = Math.floor((Date.now() - d.start) / day),
    pct = Math.round(d.people.reduce((s, p, i) => s + completed(p, i), 0) * 4);
  const late =
    open.some((x) => x.due < current) ||
    open.some((x) => x.shift && x.shift > 0) ||
    (current >= schedule[d.phase][1] && d.phase < 5);
  const status = late ? "At risk" : "On track";
  const when = (offset: number) => date(data.start + offset * day);
  const stamp = (offset: number) =>
    new Date(data.start + offset * day).toISOString().slice(0, 10);
  async function save(type: string, body: any = {}) {
    if (busy) return false;
    B(true);
    E("");
    try {
      let next = await (
        await apiRequest("POST", "/api/project", {
          type,
          role,
          version: data.version,
          ...body,
        })
      ).json();
      set(next);
      M("");
      return true;
    } catch (e) {
      await refresh();
      E(
        String(e).includes("409")
          ? "Project changed. Review the refreshed question before retrying."
          : "Could not save. Check your entry and try again.",
      );
      return false;
    } finally {
      B(false);
    }
  }
  function go(n: number, i = role) {
    if (rec || process || busy)
      return E("Finish the current recording or upload first.");
    if (
      (i !== role || n !== 1) &&
      page === 1 &&
      (draft || img) &&
      !confirm("Discard your unsent draft?")
    )
      return;
    if (n !== 1 || i !== role) {
      A("");
      G("");
      K(false);
    }
    M("");
    E("");
    R(i);
    P(n);
    F(-1);
    window.scrollTo(0, 0);
  }
  async function send(skip = false) {
    if (process || rec || busy || (!skip && !draft.trim())) return;
    if (
      skip &&
      (draft || img) &&
      !confirm("Leave this question open and discard the draft?")
    )
      return;
    if (
      await save("turn", {
        question,
        text: skip ? "" : draft.trim(),
        image: skip ? "" : img,
        mode: skip ? "skip" : ask ? "ask" : "answer",
      })
    ) {
      A("");
      G("");
      K(false);
      setTimeout(() => entry.current?.focus(), 60);
    }
  }
  function item(i: number) {
    I(i);
    M("Item details");
  }
  function phase(i: number) {
    I(i);
    M(phases[i]);
  }
  function add() {
    M("New open item");
  }
  function exportNotes() {
    const files = data.people.map((p, i) => ({
      role: p.role,
      name: p.name,
      turns: p.turns.map(({ image, ...turn }, j) => ({
        ...turn,
        source: "S" + (i + 1) + "-" + (j + 1),
        attachment: !!image,
      })),
    }));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              purpose:
                "Discovery notes for workflow design, not approved requirements",
              files,
              transcript: files.flatMap((p) =>
                p.turns
                  .filter((t) => t.kind === "answer" || t.kind === "follow")
                  .map((t) => ({
                    speaker: p.name,
                    timestamp: t.date + " " + t.source,
                    text: t.a,
                  })),
              ),
              schedule: phases.map((name, i) => ({
                name,
                start: stamp(schedule[i][0]),
                end: stamp(schedule[i][1] - 1),
              })),
              status,
              items: data.items,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "ImplementOS-discovery.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function capture(im: any, w: number, h: number) {
    let c = document.createElement("canvas"),
      scale = Math.min(1, 1350 / w, 1000 / h);
    c.width = w * scale;
    c.height = h * scale;
    c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    let uri = c.toDataURL("image/jpeg", 0.76);
    if (uri.length > 1500000) throw Error();
    G(uri);
  }
  async function upload(f?: File) {
    if (!f) return;
    try {
      if (
        f.size > 12000000 ||
        !["image/png", "image/jpeg", "image/webp"].includes(f.type)
      )
        throw Error();
      let im = await createImageBitmap(f);
      capture(im, im.width, im.height);
      im.close();
    } catch {
      E("Choose a smaller PNG, JPEG or WebP image under 12 MB.");
    } finally {
      if (file.current) file.current.value = "";
    }
  }
  async function screen() {
    let stream: MediaStream | undefined;
    W("Selecting a screen…");
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      let v = document.createElement("video");
      v.srcObject = stream;
      v.muted = true;
      await v.play();
      await new Promise((r) => setTimeout(r, 320));
      capture(v, v.videoWidth, v.videoHeight);
    } catch {
      E(
        "Screen capture unavailable or cancelled. Attach a screenshot instead.",
      );
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      W("");
    }
  }
  async function voice(recording?: File) {
    if (rec) {
      recorder.current?.stop();
      return;
    }
    let stream: MediaStream | undefined;
    try {
      let chunks: Blob[] = [];
      const finish = async () => {
        stream?.getTracks().forEach((t) => t.stop());
        V(false);
        W("Transcribing on this server…");
        try {
          let ctx = new AudioContext(),
            ab = await ctx.decodeAudioData(
              await new Blob(chunks).arrayBuffer(),
            );
          await ctx.close();
          if (ab.duration > 31) {
            E("Choose a voice clip of 30 seconds or less.");
            return;
          }
          let off = new OfflineAudioContext(
              1,
              Math.ceil(ab.duration * 16000),
              16000,
            ),
            src = off.createBufferSource();
          src.buffer = ab;
          src.connect(off.destination);
          src.start();
          let pcm = (await off.startRendering()).getChannelData(0);
          let arr = Int16Array.from(
            pcm,
            (x) => Math.max(-1, Math.min(x, 1)) * 32767,
          );
          let raw = new Uint8Array(arr.buffer),
            str = "";
          for (let i = 0; i < raw.length; i += 8192)
            str += String.fromCharCode(...raw.slice(i, i + 8192));
          let result = await (
            await apiRequest("POST", "/api/voice", { audio: btoa(str) })
          ).json();
          if (!result.text) throw Error();
          A((old) => (old + " " + result.text).trim());
          entry.current?.focus();
        } catch {
          E("No clear speech detected. Try again or type your answer.");
        } finally {
          W("");
        }
      };
      if (recording) {
        chunks.push(recording);
        await finish();
        return;
      }
      W("Waiting for microphone…");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let m = new MediaRecorder(stream);
      recorder.current = m;
      m.ondataavailable = (e) => chunks.push(e.data);
      m.onstop = finish;
      m.start();
      V(true);
      setTimeout(() => {
        if (m.state === "recording") m.stop();
      }, 28000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      E(
        "Microphone unavailable. Attach a short audio clip with the paperclip or use keyboard dictation.",
      );
    } finally {
      W("");
    }
  }
  const person = (p: Person, i: number) => (
    <button
      className={"person " + (page === 1 && i === role ? "selected" : "")}
      key={i}
      onClick={() => go(1, i)}
    >
      {pic(i)}
      <span className="grow">
        <b>{p.name}</b>
        <small>{p.role}</small>
      </span>
      {page === 0 && (
        <span className="meter">
          <span style={{ width: completed(p, i) * 20 + "%" }} />
        </span>
      )}
      <span className="count">{completed(p, i)}/5</span>
      <ChevronRight size={16} />
    </button>
  );
  const tasks = (all = false) =>
    data.items
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => (all ? t.done === showDone : !t.done))
      .sort((a, b) => a.t.due - b.t.due)
      .slice(0, all ? 1000 : 4)
      .map(({ t, i }) => (
        <div className="task" key={i}>
          <button
            className="check"
            aria-label={t.done ? "Reopen" : "Mark done"}
            onClick={() =>
              t.deferred && !t.response ? item(i) : save("toggle", { i })
            }
          >
            {t.done ? <CheckCircle2 /> : <Circle />}
          </button>
          <button className="grow" onClick={() => item(i)}>
            <b>{t.title}</b>
            <small>
              {data.people[t.owner].name}
              {t.source ? " · " + t.source : ""}
            </small>
          </button>
          <button
            className={"due " + (t.due < current && !t.done ? "late" : "")}
            onClick={() => item(i)}
          >
            {when(t.due)}
          </button>
        </div>
      ));
  const nav = (i: number) => {
    let Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "active" : ""}
        onClick={() => go(i)}
      >
        <Icon />
        {pages[i]}
      </button>
    );
  };
  const ai = (
    <span className="ai">
      <Sparkles />
    </span>
  );
  const title = (name: string, sub: string, button?: any) => (
    <div className="title">
      <div>
        <h1>{name}</h1>
        <p>{sub}</p>
      </div>
      {button}
    </div>
  );
  const tableStart = zoom ? Math.max(0, current - 5) : 0,
    days = zoom ? 28 : 56;
  return (
    <>
      <header>
        <div className="wrap">
          <button className="brand" onClick={() => go(0)}>
            {logo}ImplementOS
          </button>
          <nav>{pages.map((_, i) => nav(i))}</nav>
          <div className="right">
            <button
              title="Privacy and help"
              onClick={() => M("About this workspace")}
            >
              <HelpCircle />
            </button>
            <button onClick={() => M("About this workspace")}>{pic(5)}</button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {page === 0 && (
          <>
            <div className="title">
              <div>
                <div className="row">
                  <h1>Contingent workforce rollout</h1>
                  <button
                    className={"badge " + (late ? "risk" : "")}
                    onClick={() => M("Project health")}
                  >
                    <i />
                    {status}
                  </button>
                </div>
                <p>
                  <Building2 /> Northstar Labs <span className="sep" />{" "}
                  <CalendarDays /> {when(0)} – {when(55)},{" "}
                  {new Date(d.start + 55 * day).getUTCFullYear()}{" "}
                  <span className="sep" /> Demo project
                </p>
              </div>
              <button className="primary" onClick={() => go(1, 1)}>
                <Sparkles />
                Open discovery
                <ArrowRight />
              </button>
            </div>
            <section className="timeline">
              <div className="bar">
                <h2>Project timeline</h2>
                <div className="grow" />
                <button className="control" onClick={() => Z(!zoom)}>
                  <CalendarDays />
                  {zoom ? "4 weeks" : "8 weeks"}
                  <ChevronDown />
                </button>
                <button
                  title="Project schedule"
                  onClick={() => M("Edit schedule")}
                >
                  <SlidersHorizontal />
                </button>
              </div>
              <div className="scroll">
                <div className="gantt">
                  <div className="ghead">
                    <b>Phase</b>
                    <div className="weeks">
                      {Array.from({ length: days / 7 }, (_, i) => (
                        <span key={i}>{when(tableStart + i * 7)}</span>
                      ))}
                    </div>
                  </div>
                  <div className="tracks">
                    {phases.map((name, i) => {
                      let [a, b] = schedule[i],
                        Icon = [
                          Flag,
                          MessagesSquare,
                          Layers,
                          Settings2,
                          FlaskConical,
                          Rocket,
                        ][i],
                        done = i < d.phase,
                        active = i === d.phase,
                        left = Math.max(0, a - tableStart),
                        right = Math.min(days, b - tableStart);
                      return (
                        <button
                          className={"gline " + (active ? "now" : "")}
                          key={i}
                          onClick={() => phase(i)}
                        >
                          <span className="gname">
                            <Icon />
                            {name}
                            {done && <CheckCircle2 className="green" />}
                          </span>
                          <span
                            className="track"
                            style={{ backgroundSize: 700 / days + "% 100%" }}
                          >
                            {left < right && (
                              <span
                                className={
                                  "band " +
                                  (done ? "complete" : active ? "current" : "")
                                }
                                style={{
                                  left: (left / days) * 100 + "%",
                                  width:
                                    "calc(" +
                                    ((right - left) / days) * 100 +
                                    "% - 4px)",
                                }}
                              >
                                {active && (
                                  <span
                                    className="fill"
                                    style={{
                                      width:
                                        (i === 1
                                          ? pct
                                          : Math.max(
                                              0,
                                              Math.min(
                                                100,
                                                ((current - a) / (b - a)) * 100,
                                              ),
                                            )) + "%",
                                    }}
                                  />
                                )}
                                <b>
                                  {active && i === 1
                                    ? pct + "%"
                                    : right - left >= 6
                                      ? when(a) + " – " + when(b - 1)
                                      : done
                                        ? "Done"
                                        : ""}
                                </b>
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                    {current >= tableStart && current < tableStart + days && (
                      <div className="marker">
                        <div
                          style={{
                            left:
                              ((current - tableStart + 0.5) * 100) / days + "%",
                          }}
                        >
                          <b>Today</b>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
            <div className="grid">
              <section>
                <div className="bar">
                  <h2>
                    Stakeholders <em>5</em>
                  </h2>
                  <button className="link" onClick={() => go(1)}>
                    Interviews <ArrowRight />
                  </button>
                </div>
                {d.people.map(person)}
              </section>
              <section>
                <div className="bar">
                  <h2>
                    Open items <em>{open.length}</em>
                  </h2>
                  <button
                    className="link"
                    onClick={() => {
                      D(false);
                      go(2);
                    }}
                  >
                    View all <ArrowRight />
                  </button>
                </div>
                {tasks()}
                {!open.length && <p className="pad">No outstanding items.</p>}
                <button className="add" onClick={add}>
                  <Plus />
                  Add item
                </button>
              </section>
            </div>
          </>
        )}
        {page === 1 && (
          <>
            {title(
              "Discovery interviews",
              "Contingent workforce rollout · " +
                pct +
                "% of core topics answered",
              <button className="control" onClick={() => go(3)}>
                <NotebookText />
                Meeting notes
              </button>,
            )}
            <div className="interviews">
              <section className="roster">
                <div className="bar">
                  <h2>Stakeholders</h2>
                  <button
                    title="Edit names"
                    onClick={() => M("Edit stakeholders")}
                  >
                    <Settings2 />
                  </button>
                </div>
                {d.people.map(person)}
                <div className="pad description">
                  <LockKeyhole />
                  {notice}
                  <p>{desc}</p>
                </div>
              </section>
              <section className="conversation">
                <div className="bar">
                  {pic(role)}
                  <div className="grow">
                    <b>{user.name}</b>
                    <small>{user.role}</small>
                  </div>
                  <button
                    className="link"
                    onClick={() => M("About this workspace")}
                  >
                    <LockKeyhole />
                    Privacy
                  </button>
                </div>
                <div className="dialogue">
                  {user.turns.map((t, i) => (
                    <div key={i}>
                      {t.kind !== "ask" &&
                        user.turns[i - 1]?.kind !== "ask" && (
                          <div className="bot">
                            {ai}
                            <span>{t.q}</span>
                          </div>
                        )}
                      <div className="answer">
                        {t.kind === "skip" ? "Deferred for follow-up" : t.a}
                        {t.image && (
                          <img src={t.image} onClick={() => U(t.image!)} />
                        )}
                        <small>
                          {t.sample ? "Sample · " : ""}
                          {fmt(t.date)}
                        </small>
                      </div>
                      {t.reply && (
                        <div className="bot">
                          {ai}
                          <span>{t.reply}</span>
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="bot">
                    {ai}
                    <div>
                      <small>
                        ImplementOS AI ·{" "}
                        {q
                          ? user.next
                            ? "Follow-up"
                            : q[0] + " · " + (user.topic + 1) + " of 5"
                          : "Review"}
                      </small>
                      <strong>
                        {question ||
                          "Interview complete. Review your notes and any deferred items."}
                      </strong>
                      {!q && (
                        <button className="link" onClick={() => go(3)}>
                          Review meeting notes <ArrowRight />
                        </button>
                      )}
                    </div>
                  </div>
                  <div ref={bottom} />
                </div>
                {q && (
                  <>
                    <div className="tools">
                      <button
                        onClick={() => {
                          K(!ask);
                          entry.current?.focus();
                        }}
                        className={ask ? "link" : ""}
                      >
                        <MessageCircleQuestion />
                        {ask ? "Return to answer" : "Ask a question"}
                      </button>
                      <button onClick={() => send(true)}>
                        Follow up later
                      </button>
                    </div>
                    <div className={"composer " + (ask ? "asking" : "")}>
                      {img && (
                        <div className="thumb">
                          <img src={img} onClick={() => U(img)} />
                          <button onClick={() => G("")}>
                            <X />
                          </button>
                        </div>
                      )}
                      <textarea
                        ref={entry}
                        maxLength={3600}
                        onPaste={(e) => {
                          if (e.clipboardData.files.length)
                            upload(e.clipboardData.files[0]);
                        }}
                        value={draft}
                        onChange={(e) => A(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing
                          ) {
                            e.preventDefault();
                            send();
                          }
                        }}
                        placeholder={
                          ask
                            ? "Ask about this topic or a workforce term…"
                            : "Type your answer or record a voice note…"
                        }
                      />
                      <div className="row">
                        <input
                          ref={file}
                          type="file"
                          hidden
                          accept="image/png,image/jpeg,image/webp,audio/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f?.type.startsWith("audio/")) {
                              e.target.value = "";
                              if (f.size > 12000000)
                                return E("Choose a voice clip under 12 MB.");
                              voice(f);
                            } else upload(f);
                          }}
                        />
                        <button
                          title="Attach screenshot or audio clip (30 seconds)"
                          disabled={!!process || rec}
                          onClick={() => file.current?.click()}
                        >
                          <Paperclip />
                        </button>
                        <button
                          title="Capture one screen image"
                          disabled={!!process || rec}
                          onClick={screen}
                        >
                          <MonitorUp />
                        </button>
                        <button
                          title="Record up to 28 seconds"
                          className={rec ? "red" : ""}
                          onClick={() => voice()}
                          disabled={!!process}
                        >
                          {rec ? (
                            <>
                              <Square />
                              Stop
                            </>
                          ) : (
                            <Mic />
                          )}
                        </button>
                        <small className="grow">
                          {rec ? "Recording…" : process}
                        </small>
                        <button
                          className="primary"
                          disabled={!draft.trim() || busy || !!process || rec}
                          onClick={() => send()}
                        >
                          {busy ? "Thinking…" : ask ? "Ask AI" : "Send"}
                          <SendHorizontal />
                        </button>
                      </div>
                    </div>
                  </>
                )}
                <div className="fine">
                  <LockKeyhole />
                  Workflow discovery only. No AI training. Shared demo,
                  fictional data only.
                </div>
              </section>
            </div>
          </>
        )}
        {page === 2 && (
          <>
            {title(
              "Open items",
              "Track unanswered questions and implementation dependencies.",
              <button className="primary" onClick={add}>
                <Plus />
                Add item
              </button>,
            )}
            <section>
              <div className="bar">
                <button
                  className={!showDone ? "link" : ""}
                  onClick={() => D(false)}
                >
                  Open ({open.length})
                </button>
                <button
                  className={showDone ? "link" : ""}
                  onClick={() => D(true)}
                >
                  Completed ({d.items.length - open.length})
                </button>
              </div>
              {tasks(true)}
              {!(showDone ? d.items.length - open.length : open.length) && (
                <p className="pad">Nothing here yet.</p>
              )}
            </section>
          </>
        )}
        {page === 3 && (
          <>
            {title(
              "Meeting notes",
              "Source-linked interview responses for implementation review.",
              <button className="control" onClick={exportNotes}>
                <Download />
                Export JSON
              </button>,
            )}
            <section>
              <div className="bar">
                <select value={filter} onChange={(e) => F(+e.target.value)}>
                  <option value={-1}>All stakeholders</option>
                  {d.people.map((p, i) => (
                    <option key={i} value={i}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button className="link" onClick={() => go(2)}>
                  Open items <ArrowRight />
                </button>
              </div>
              {d.people.flatMap((p, i) =>
                filter !== -1 && filter !== i
                  ? []
                  : p.turns.map((t, j) => (
                      <article className="pad" key={i + ":" + j}>
                        <div className="row">
                          {pic(i)}
                          <div className="grow">
                            <b>
                              {p.name} · {p.role}
                            </b>
                            <small>
                              S{i + 1}-{j + 1} · {fmt(t.date)}{" "}
                              {t.sample ? "· Sample" : ""}
                            </small>
                          </div>
                          <button title="Interview" onClick={() => go(1, i)}>
                            <ArrowUpRight />
                          </button>
                        </div>
                        <p>{t.q}</p>
                        <div>{t.a || "Deferred for follow-up"}</div>
                        {t.reply && <p>{t.reply}</p>}
                        {t.image && (
                          <button className="link" onClick={() => U(t.image!)}>
                            View attachment
                          </button>
                        )}
                      </article>
                    )),
              )}
              {filter >= 0 && !d.people[filter].turns.length && (
                <p className="pad">
                  No responses yet.{" "}
                  <button className="link" onClick={() => go(1, filter)}>
                    Start interview
                  </button>
                </p>
              )}
            </section>
          </>
        )}
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M("");
          }}
        >
          <section className="modal" role="dialog" aria-modal="true">
            <div className="bar">
              <h2>{modal}</h2>
              <button aria-label="Close" onClick={() => M("")}>
                <X />
              </button>
            </div>
            <div className="pad">
              {modal === "About this workspace" && (
                <>
                  <h2>ImplementOS v0.2</h2>
                  <p>{notice}</p>
                  <p>
                    {desc} This is not an authenticated organization workspace.
                  </p>
                  <p>
                    Local AI ranks follow-ups and retrieves explanations. It
                    does not verify answers. Voice is transcribed on the app
                    server without saving audio. Review text before sending.
                    Screen capture takes one still image, not a live stream.
                  </p>
                  <p>
                    Submitted answers and attached images are saved in this demo
                    database. Export notes before redeploying. Avoid identifying
                    or sensitive details.
                  </p>
                  <button className="control" onClick={() => M("Reset demo")}>
                    Reset demo
                  </button>
                  <button
                    className="control"
                    onClick={() => M("Edit stakeholders")}
                  >
                    Edit stakeholders
                  </button>
                </>
              )}
              {modal === "Reset demo" && (
                <>
                  <p>
                    Delete all submitted demo answers, attachments and edits for
                    everyone and restore the sample project?
                  </p>
                  <button className="primary" onClick={() => save("reset")}>
                    Reset shared demo
                  </button>
                  <button
                    className="control"
                    onClick={() => save("reset", { blank: true })}
                  >
                    Clear all and start five blank interviews
                  </button>
                </>
              )}
              {modal === "Project health" && (
                <>
                  <h2>{status}</h2>
                  <p>
                    {open.filter((t) => t.due < current).length} overdue items ·{" "}
                    {phases[d.phase]} ends {when(schedule[d.phase][1] - 1)}.
                  </p>
                  <p>
                    The project is at risk if a change may delay launch, an item
                    is overdue or the active delivery phase is past its end
                    date. Interview coverage is based on answered core topics,
                    not approval.
                  </p>
                  <button className="link" onClick={() => go(2)}>
                    Review items <ArrowRight />
                  </button>
                </>
              )}
              {modal === phases[idx] && (
                <>
                  <p>
                    {when(schedule[idx][0])} – {when(schedule[idx][1] - 1)}
                  </p>
                  <p>
                    {
                      [
                        "Confirm goals, sponsor and project scope.",
                        "Collect answers from five stakeholders and flag missing details.",
                        "Review approval paths, requirements and exceptions.",
                        "Prepare settings and integration drafts for sandbox review.",
                        "Validate boundary cases and collect business acceptance.",
                        "Review launch risks and arrange post-launch support.",
                      ][idx]
                    }
                  </p>
                  <button
                    className="primary"
                    onClick={() => (idx === 1 ? go(1) : M("Edit schedule"))}
                  >
                    {idx === 1 ? "Open discovery" : "Edit schedule"}
                  </button>
                </>
              )}
              {modal === "Edit schedule" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const x = new FormData(e.currentTarget);
                    save("schedule", {
                      start: Date.parse(String(x.get("start"))),
                      phase: Number(x.get("phase")),
                    });
                  }}
                >
                  <label>
                    Project start
                    <input
                      required
                      type="date"
                      name="start"
                      defaultValue={stamp(0)}
                    />
                  </label>
                  <label>
                    Current phase
                    <select name="phase" defaultValue={d.phase}>
                      {phases.map((p, i) => (
                        <option value={i} key={i}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>
                    The eight-week plan and item due dates move with the start
                    date.
                  </p>
                  <button className="primary">Save schedule</button>
                </form>
              )}
              {modal === "Edit stakeholders" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    save("names", {
                      names: Array.from(new FormData(e.currentTarget).values()),
                    });
                  }}
                >
                  {d.people.map((p, i) => (
                    <label key={i}>
                      {p.role}
                      <input
                        required
                        name={"p" + i}
                        maxLength={42}
                        defaultValue={p.name}
                      />
                    </label>
                  ))}
                  <button className="primary">Save names</button>
                </form>
              )}
              {(modal === "New open item" || modal === "Item details") &&
                (() => {
                  let t = modal === "Item details" ? d.items[idx] : undefined;
                  return (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        let x = new FormData(e.currentTarget);
                        save("item", {
                          i: t ? idx : -1,
                          title: x.get("title"),
                          owner: Number(x.get("owner")),
                          due:
                            (Date.parse(String(x.get("due"))) - d.start) / day,
                          detail: x.get("detail"),
                          response: x.get("response"),
                        });
                      }}
                    >
                      <label>
                        Action
                        <input
                          required
                          name="title"
                          maxLength={240}
                          defaultValue={t?.title}
                        />
                      </label>
                      <label>
                        Owner
                        <select name="owner" defaultValue={t?.owner ?? role}>
                          {d.people.map((p, i) => (
                            <option value={i} key={i}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Due date
                        <input
                          required
                          name="due"
                          type="date"
                          defaultValue={stamp(t?.due ?? current + 2)}
                        />
                      </label>
                      <label>
                        Details
                        <textarea name="detail" defaultValue={t?.detail} />
                      </label>
                      {t?.deferred && (
                        <label>
                          Answer the deferred question to close this item
                          <textarea
                            name="response"
                            maxLength={3000}
                            defaultValue={t.response}
                          />
                        </label>
                      )}
                      {t?.cause && (
                        <p>
                          Review: {t.cause}.{" "}
                          {t.shift === undefined
                            ? "Schedule impact unknown."
                            : "If the delay affects launch: " +
                              when(55 + t.shift) +
                              " (" +
                              t.shift +
                              " days later)."}{" "}
                          The baseline is unchanged.
                        </p>
                      )}
                      <div className="row">
                        <button className="primary">Save item</button>
                        {t && (
                          <button type="button" onClick={() => go(1, t!.owner)}>
                            Interview owner <ArrowRight />
                          </button>
                        )}
                      </div>
                    </form>
                  );
                })()}
            </div>
          </section>
        </div>
      )}
      {view && (
        <div className="overlay" onClick={() => U("")}>
          <img className="full" src={view} />
          <button className="dismiss">
            <X />
          </button>
        </div>
      )}
      {error && (
        <div className="toast" role="alert">
          {error}
          <button onClick={() => E("")}>
            <X />
          </button>
        </div>
      )}
    </>
  );
}
