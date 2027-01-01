import type { S3Client } from "@aws-sdk/client-s3"
import { S3DesignStorage, type StoredFile } from "../../../../src/lib/design-storage"

describe("browsing a bucket", () => {
  it("goes through every page, and says so when a file has no date", async () => {
    const pages = [
      { Contents: [{ Key: "designs/a/front.png", Size: 5, LastModified: new Date(7) }], NextContinuationToken: "next" },
      { Contents: [{ Key: "designs/b/front.png" }] },
    ]
    const asked: (string | undefined)[] = []
    const client = {
      send: async ({ input }: { input: { ContinuationToken?: string } }) => {
        asked.push(input.ContinuationToken)
        return pages[asked.length - 1]
      },
    } as unknown as S3Client
    const found: StoredFile[] = []
    for await (const f of new S3DesignStorage({ bucket: "b", region: "r" }, client).browse("designs/")) found.push(f)
    expect(asked).toEqual([undefined, "next"])
    expect(found).toEqual([
      { key: "designs/a/front.png", size: 5, modified: new Date(7) }, { key: "designs/b/front.png", size: 0, modified: null },
    ])
  })
})
