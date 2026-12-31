#!/usr/bin/env node
// `medusa build` only takes code along. Pictures that belong to the code go next to the compiled server
import { cpSync, existsSync, globSync } from "node:fs"

cpSync("assets", ".medusa/server/assets", { recursive: true })

// Medusa leaves out every folder named "test" without a word, and the route then only answers in development
const lost = globSync("src/api/**/route.ts").filter((file) => !existsSync(`.medusa/server/${file.replace(/\.ts$/, ".js")}`))
if (lost.length > 0) {
  console.error(`These routes are missing from the build:\n${lost.join("\n")}`)
  process.exit(1)
}
