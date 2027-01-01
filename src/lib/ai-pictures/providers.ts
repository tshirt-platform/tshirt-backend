import { openAi } from "./openai"
import type { PictureProvider, Quality } from "./provider"
import { standIn } from "./stand-in"

/** The services this shop can use. The stand-in draws shapes for development and tests, never for customers */
export function providers(env: NodeJS.ProcessEnv = process.env): PictureProvider[] {
  return env.NODE_ENV === "production" ? [openAi] : [openAi, standIn]
}

export const providerOf = (id: string): PictureProvider | null => providers().find((p) => p.id === id) ?? null

export const qualityOf = (provider: PictureProvider, id: string): Quality =>
  provider.qualities.find((q) => q.id === id) ?? provider.qualities[0]
