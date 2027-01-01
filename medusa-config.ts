import { loadEnv, defineConfig } from '@medusajs/framework/utils'
import { assertValidEnv, sessionHours } from './src/lib/env-check'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())
assertValidEnv()

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    // Sessions live in Redis (redisUrl above). A longer lifetime is a development convenience: it is
    // sliding, so using the admin keeps it alive, and env-check refuses more than a day in production
    sessionOptions: {
      ttl: sessionHours(process.env) * 60 * 60 * 1000,
      rolling: Boolean(process.env.ADMIN_SESSION_TTL_HOURS),
    },
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },
  modules: [
    { resolve: "./src/modules/print-order" },
    { resolve: "./src/modules/shop-settings" },
    { resolve: "@medusajs/medusa/file", options: { providers: [{ resolve: "./src/modules/shop-file", id: "shop" }] } },
    { resolve: "./src/modules/design-template" },
    { resolve: "./src/modules/bank-transfer" },
    { resolve: "./src/modules/ai-picture" },
    { resolve: "./src/modules/content-page" },
    // Medusa's own promotions with discounts by quantity and whole dong added
    { key: "promotion", resolve: "./src/modules/shop-promotion" },
    { resolve: "./src/modules/order-email" },
    { resolve: "./src/modules/order-terms" },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        // One entry per way to pay by transfer: pp_sepay_deposit and pp_sepay_full
        providers: [
          { resolve: "./src/modules/sepay", id: "deposit" },
          { resolve: "./src/modules/sepay", id: "full" },
        ],
      },
    },
  ],
})
