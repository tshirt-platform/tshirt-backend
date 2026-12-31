#!/usr/bin/env node
// `medusa build` only takes code along. Pictures that belong to the code go next to the compiled server
import { cpSync } from "node:fs"

cpSync("assets", ".medusa/server/assets", { recursive: true })
