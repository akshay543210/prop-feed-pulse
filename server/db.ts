import postgres from "postgres";
export type Row = Record<string, unknown>;
export type Query = <T = Row>(
  sql: string,
  ...params: unknown[]
) => Promise<T[]>;
export interface DB {
  query: Query;
  transaction: <T>(fn: (q: Query) => Promise<T>) => Promise<T>;
}
export function connect(): DB {
  if (!process.env.DATABASE_URL) throw Error("Missing database configuration");
  const sql = postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 3,
    idle_timeout: 15,
    onnotice: () => {},
  });
  const wrap =
    (client: Pick<typeof sql, "unsafe">): Query =>
    async <T>(s: string, ...p: unknown[]) =>
      Array.from(await client.unsafe(s, p as never[])) as T[];
  return {
    query: wrap(sql),
    transaction: (fn) =>
      sql.begin((tx) => fn(wrap(tx))) as ReturnType<typeof fn>,
  };
}
export function check(
  condition: unknown,
  message = "Access denied",
  status = 403,
): asserts condition {
  if (!condition) throw new Failure(message, status);
}
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
