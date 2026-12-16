import { projects, seed, State } from "@shared/schema";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
const sqlite = new Database(process.env.DB_PATH || "data.db");
sqlite.exec(
  "CREATE TABLE IF NOT EXISTS projects (id INTEGER PRIMARY KEY,data TEXT NOT NULL)",
);
const db = drizzle(sqlite);
db.insert(projects)
  .values({ id: 1, data: JSON.stringify(seed()) })
  .onConflictDoNothing()
  .run();
export function read(): State {
  return JSON.parse(
    db.select().from(projects).where(eq(projects.id, 1)).get()!.data,
  );
}
export const persist = sqlite.transaction((next: State) => {
  if (read().version !== next.version)
    throw Object.assign(Error(), { status: 409 });
  next.version++;
  db.update(projects)
    .set({ data: JSON.stringify(next) })
    .where(eq(projects.id, 1))
    .run();
  return next;
});
