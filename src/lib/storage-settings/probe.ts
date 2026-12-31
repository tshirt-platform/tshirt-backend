import { randomUUID } from "node:crypto"
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { bucketAddress, S3_CLIENT_OPTIONS, type S3Settings } from "../design-storage"
import { explainPublicStatus, explainS3Error, PUBLIC_UNREACHABLE, WRONG_CONTENT, type Problem } from "./problems"

const TIMEOUT_MS = 10_000

export type ProbeStep = "write" | "read" | "public" | "delete"
export interface ProbeResult {
  ok: boolean
  steps: { step: ProbeStep; state: "ok" | "failed" | "skipped" }[]
  problem: Problem | null
}

function clientFor(settings: S3Settings): S3Client {
  return new S3Client({
    ...S3_CLIENT_OPTIONS,
    region: settings.region,
    endpoint: settings.endpoint,
    forcePathStyle: Boolean(settings.endpoint),
    // Someone is waiting for the answer
    maxAttempts: 1,
    requestHandler: { connectionTimeout: 5_000, requestTimeout: TIMEOUT_MS },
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

/** Does with a small file what the shop will do with every design: store it, read it, show it to a customer, remove it */
export async function probeStorage(settings: S3Settings, client: S3Client = clientFor(settings)): Promise<ProbeResult> {
  const Bucket = settings.bucket
  const Key = `connection-test/${randomUUID()}.txt`
  const content = `Kiem tra ket noi ${randomUUID()}`
  const states: Record<ProbeStep, "ok" | "failed" | "skipped"> = { write: "skipped", read: "skipped", public: "skipped", delete: "skipped" }
  let problem: Problem | null = null

  async function attempt(step: ProbeStep, run: () => Promise<Problem | null>): Promise<void> {
    const found = await run().catch((e: unknown) => explainS3Error(e))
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
    await attempt("public", () => checkPublic(`${bucketAddress(settings)}/${Key}`, content))
    await attempt("delete", async () => {
      await client.send(new DeleteObjectCommand({ Bucket, Key }))
      return null
    })
  }
  client.destroy()

  const steps = (["write", "read", "public", "delete"] as const).map((step) => ({ step, state: states[step] }))
  return { ok: problem === null, steps, problem }
}
