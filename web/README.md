# ImplementOS v0.2 | Workforce discovery

Review build for one shared synthetic workspace. It has no verified user identities or organization isolation. Never enter real employment, client, financial or contact data. All people with access can view and modify all interviews. Portraits and sample responses are fictional.

## Run locally

Use Node 20.19+ or Node 22, npm, curl and a POSIX shell. From this directory:

    npm ci
    sh script/models.sh
    npx tsx script/test.ts
    npm run check
    npm run build
    npm start

Visit localhost:5000. The initial model download requires internet; user content is not sent to a third-party inference API. Model artifacts are not committed. The installer fetches [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and [Whisper tiny English](https://huggingface.co/Xenova/whisper-tiny.en). Pin and review model revisions before a production rollout.

## Five-minute review

- Start in Overview. The eight-week sample plan uses overlapping phases. Select a phase for detail. Edit the start and current phase with the schedule control. Overdue items, a missed phase end or a positive proposed delay flag the sample project as at risk.
- Open Discovery as Daniel, the hands-on hiring manager. Try “We need to change the approval workflow for engineering.” Then answer “A manual process could delay testing by 4 days.” Review the proposed impact in Open items. The schedule is never moved automatically. Estimates use explicit days or weeks from text and need confirmation; they are not critical-path calculations.
- Switch to Finance. Ask “What is an EOR?” without advancing the interview. Answer with a fictional rate, then describe what happens exactly at the threshold. Follow up later creates an assigned item. Answer the deferred question inside that item to restore coverage.
- Use the microphone or attach a short English voice recording. Review the transcription before sending. A paperclip also accepts PNG, JPEG or WebP. The monitor captures one still image, not a stream. Embedded browser permissions vary. Images are resized before submission and available to reviewers, not interpreted by the model.
- Meeting notes exports JSON with source IDs, schedule, open items and transcript turns. Images are omitted. The transcript array is input for the v0.1 draft workflow, not approval of a requirement. Review speaker and timestamp references before validating. The Python CLI remains independent.
- The help menu can restore the example or clear the shared project for five blank interviews. This affects everyone.

## Boundaries

The assistant uses fixed question sets, local semantic retrieval, decision rules and one follow-up per core question. It is not an open-ended generative assistant. The on-server inference process does not train models on answers. Audio is processed transiently. Answers, attached screenshots, questions, notes and tasks persist in a local SQLite file, not across fresh deployments. No emails, account invitations, production changes or autonomous approvals are performed.

Before a pilot: authenticated organization and participant permissions, consent and retention review, deletion controls, encrypted durable storage, explicit approval of external notifications, concurrency and accessibility testing, and review of change estimates by project owners.
