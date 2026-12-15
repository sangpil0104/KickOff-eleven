import { database } from "../lib/db";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

export async function getDb() {
  return drizzle((await database()).client, { schema });
}
