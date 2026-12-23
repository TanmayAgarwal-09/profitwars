import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { currentUser, type User } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
type Ctx = { params: Promise<Record<string, string>> };

/** Wraps a route: blocks cross-site writes, enforces login/role, turns errors into JSON. */
export function route(
  opts: { auth?: "user" | "admin" | "none"; allowTempPassword?: boolean },
  fn: (req: Request, user: User, params: Record<string, string>) => Promise<unknown>,
) {
  return async (req: Request, ctx: Ctx) => {
    try {
      if (req.method !== "GET") {
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
        if (origin && new URL(origin).host !== host) throw new HttpError(403, "Cross-site request blocked");
      }
      let user = null as unknown as User;
      if (opts.auth !== "none") {
        const u = await currentUser();
        if (!u) throw new HttpError(401, "Please log in");
        if (u.mustChangePassword && !opts.allowTempPassword) throw new HttpError(403, "Change your temporary password first");
        if (opts.auth === "admin" && u.role !== "admin") throw new HttpError(403, "Admins only");
        user = u;
      }
      const out = await fn(req, user, await ctx.params);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues[0].message }, { status: 400 });
      if (e instanceof SyntaxError) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}
