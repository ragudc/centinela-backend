import type { z, ZodTypeAny } from "zod";

// Inferring from the whole schema (S) rather than forcing a single T into
// ZodType<T>'s Output *and* Input slot matters here: fields with `.default()`
// have Input !== Output (input allows omission, output never does), and
// ZodType<T> silently resolves T from the wrong side, typing every defaulted
// field as `X | undefined` even though it's always defined at runtime.
export function loadEnv<S extends ZodTypeAny>(schema: S): z.output<S> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}
