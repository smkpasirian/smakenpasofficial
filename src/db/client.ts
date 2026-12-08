import {mkdirSync} from "node:fs";
import {dirname} from "node:path";
import {Database} from "bun:sqlite";
import {drizzle} from "drizzle-orm/bun-sqlite";
import * as schema from "./schema";
import {DATABASE_URL} from "../constant";

console.log("Using database path:", DATABASE_URL);

mkdirSync(dirname(DATABASE_URL), {recursive: true});

export const sqlite = new Database(DATABASE_URL);
sqlite.run("PRAGMA foreign_keys = ON;"); // enable foreign keys & wal
sqlite.run("PRAGMA journal_mode = WAL;"); // enable foreign keys & wal
sqlite.run("PRAGMA busy_timeout = 5000;");
sqlite.run("PRAGMA synchronous = NORMAL;");
export const db = drizzle(sqlite, {schema});
