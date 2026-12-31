import { randomUUID } from "node:crypto"
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { bucketAddress, s3ClientOptions, type S3Settings } from "../design-storage"
import { explainPublicStatus, explainS3Error, PUBLIC_UNREACHABLE, WRONG_CONTENT, type Problem } from "./problems"

const TIMEOUT_MS = 10_000

export type ProbeStep = "write" | "read" | "list" | "public" | "delete"
export interface ProbeResult {
  ok: boolean
  steps: { step: ProbeStep; state: "ok" | "failed" | "skipped" }[]
  problem: Problem | null
}

function clientFor(settings: S3Settings, idleMs: number): S3Client {
  return new S3Client({
    ...s3ClientOptions(settings, idleMs),
    region: settings.region,
    endpoint: settings.endpoint,
    // Someone is waiting for the answer
    maxAttempts: 1,
    credentials: { accessKeyId: settings.accessKeyId ?? "", secretAccessKey: settings.secretAccessKey ?? "" },
  })
}

async function checkPublic(url: string, expected: string): Promise<Problem | null> {
  let res: Response
  try {
    res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    return PUBLIC_UNREACHABLE
  }
  if (!res.ok) {
    await res.body?.cancel()
    return explainPublicStatus(res.status)
  }
  // Another site's page could be of any size, and only ours has exactly this length
  const declared = res.headers.get("content-length")
  if (declared && Number(declared) !== expected.length) {
    await res.body?.cancel()
    return WRONG_CONTENT
  }
  const said = await res.text().catch(() => "")
  return said === expected ? null : WRONG_CONTENT
}

/**
 * Most S3 clones want the bucket's name behind the host, some only in front of it. Tries both where there
 * is a choice, and says which one worked
 */
export async function probeBucket(settings: S3Settings, idleMs = TIMEOUT_MS): Promise<{ result: ProbeResult; pathStyle: boolean }> {
  const first = await probeStorage(settings, clientFor(settings, idleMs), 2 * idleMs)
  const refused = first.steps[0].state === "failed" && first.problem?.field !== "endpoint"
  if (!settings.endpoint || !refused) return { result: first, pathStyle: settings.pathStyle ?? false }

  const other = { ...settings, pathStyle: !settings.pathStyle }
  const second = await probeStorage(other, clientFor(other, idleMs), 2 * idleMs)
  const better = second.steps[0].state === "ok"
  return better ? { result: second, pathStyle: other.pathStyle } : { result: first, pathStyle: settings.pathStyle ?? false }
}

/** An answer that begins and then stalls is not noticed by the SDK. A few bytes have no reason to take this long */
async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("No answer in time"), { name: "TimeoutError" })), ms)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

/** Does with a small file what the shop will do with every design: store it, read it, show it to a customer, remove it */
export async function probeStorage(settings: S3Settings, client: S3Client, limitMs = 2 * TIMEOUT_MS): Promise<ProbeResult> {
  const Bucket = settings.bucket
  const Key = `connection-test/${randomUUID()}.txt`
  const content = `Kiem tra ket noi ${randomUUID()}`
  const states: Record<ProbeStep, "ok" | "failed" | "skipped"> = { write: "skipped", read: "skipped", list: "skipped", public: "skipped", delete: "skipped" }
  let problem: Problem | null = null

  async function attempt(step: ProbeStep, run: () => Promise<Problem | null>): Promise<void> {
    const found = await within(limitMs, run()).catch((e: unknown) => explainS3Error(e))
    states[step] = found ? "failed" : "ok"
    problem ??= found
  }

  await attempt("write", async () => {
    await client.send(new PutObjectCommand({ Bucket, Key, Body: content, ContentType: "text/plain" }))
    return null
  })
  if (states.write === "ok") {
    await attempt("read", async () => {
      const out = await client.send(new GetObjectCommand({ Bucket, Key }))
      const same = (await out.Body?.transformToString()) === content
      return same ? null : { field: "bucket", message: "File đọc lại không giống file vừa lưu. Hãy xem lại bucket" }
    })
    // Old exports are found by listing; a key without that right would leave them there for good
    await attempt("list", async () => {
      await client.send(new ListObjectsV2Command({ Bucket, Prefix: Key, MaxKeys: 1 }))
      return null
    })
    await attempt("public", () => checkPublic(`${bucketAddress(settings)}/${Key}`, content))
    await attempt("delete", async () => {
      await client.send(new DeleteObjectCommand({ Bucket, Key }))
      return null
    })
  }
  client.destroy()

  const steps = (["write", "read", "list", "public", "delete"] as const).map((step) => ({ step, state: states[step] }))
  return { ok: problem === null, steps, problem }
}
