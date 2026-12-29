import { Hono } from "hono";
import { createBindingD1Adapter, type D1Binding } from "@backy/api/db/d1-binding-adapter";
import { liveCheckHandler } from "@backy/api/handlers/live";
import { createBindingR2Adapter, type R2Binding } from "@backy/api/r2/binding-adapter";
import { workerRuntimeInfo } from "@backy/api/runtime";
import type { AppEnv } from "../lib/types";
import { toResponse } from "../lib/handler-response";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const db = c.env.DB ? createBindingD1Adapter(c.env.DB as unknown as D1Binding) : undefined;
  const r2 = c.env.R2 ? createBindingR2Adapter(c.env.R2 as unknown as R2Binding) : undefined;
  return toResponse(
    await liveCheckHandler({
      db,
      r2,
      env: {
        ...(c.env.NEXT_PUBLIC_APP_VERSION !== undefined && {
          NEXT_PUBLIC_APP_VERSION: c.env.NEXT_PUBLIC_APP_VERSION,
        }),
      },
      info: workerRuntimeInfo(),
    }),
  );
});

export { app as liveRoutes };
