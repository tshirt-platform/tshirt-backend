# tshirt-backend — Custom T-Shirt Platform (Backend)

## Overview
Medusa.js v2 e-commerce backend handling products, orders, and print shop integration for a custom T-shirt platform.

## Tech Stack
| Package | Version |
|---|---|
| @medusajs/medusa | 2.25.7 (all `@medusajs/*` packages on the same version) |
| @medusajs/framework | 2.25.7 |
| postgresql | 15+ |
| redis | 7+ |
| node | 22.22+ |
| zod | 3.x (for our own schemas; Medusa brings its own v4) |
| axios | latest |
| @aws-sdk/client-s3 | 3.x |

## Environment Variables

```
DATABASE_URL=postgres://postgres:password@localhost:5432/tshirt_db
REDIS_URL=redis://localhost:6379
JWT_SECRET=<change-in-production>
COOKIE_SECRET=<change-in-production>
STORE_CORS=http://localhost:3000
ADMIN_CORS=http://localhost:9000
AUTH_CORS=http://localhost:3000,http://localhost:9000
# File storage. Optional: a bucket chosen in the admin (Settings > Lưu trữ file) wins over these.
# With neither, development keeps files in ./static and production refuses uploads.
# Cloudflare R2: AWS_REGION=auto, S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
S3_ENDPOINT=
# Where the bucket is served from (r2.dev URL or custom domain); required with S3_ENDPOINT
S3_PUBLIC_URL=
# "true" for servers that want the bucket behind the host (MinIO). The admin's connection test finds this out by itself
S3_FORCE_PATH_STYLE=
# Extra origins the print package may download design files from (comma separated). The shop's own storage needs no entry
DESIGN_FILE_ORIGINS=
# This server's own public address: file URLs on disk, links to the admin in emails, and where the clean-up of designs may run
BACKEND_PUBLIC_URL=http://localhost:9000
# Seconds a print package may spend on making AI pictures sharp (5 to 600). Keep it well under the timeout of the proxy
SHARPEN_SECONDS=40
# "true" lets a production server send mail through a host in its own network, or on an unusual port
SMTP_PRIVATE_HOSTS=
```

## Folder Structure

```
src/
├── modules/
│   └── print-order/
│       ├── index.ts                      # Module definition (defineModule)
│       ├── service.ts                    # PrintOrderService
│       └── models/
│           └── print-job.ts             # PrintJob data model
├── workflows/
│   └── create-print-job.ts              # Create print job on order placed
├── subscribers/
│   └── order-placed.subscriber.ts       # Triggers on order confirmed
├── links/
│   └── print-job-order.ts              # PrintJob ↔ Order link
└── api/
    └── admin/print-orders/              # Admin routes for managing print jobs
```

## Medusa v2 Module System

### Creating a Custom Module

```ts
// src/modules/print-order/index.ts
import { Module } from "@medusajs/framework/utils"
import PrintOrderService from "./service"

export const PRINT_ORDER_MODULE = "printOrder"

export default Module(PRINT_ORDER_MODULE, {
  service: PrintOrderService,
})
```

### Service Class

```ts
// src/modules/print-order/service.ts
import { MedusaService } from "@medusajs/framework/utils"
import { PrintJob } from "./models/print-job"

class PrintOrderService extends MedusaService({ PrintJob }) {
  // Custom methods beyond CRUD
  async sendToPrintShop(orderId: string) { ... }
}

export default PrintOrderService
```

### Data Model

```ts
// src/modules/print-order/models/print-job.ts
import { model } from "@medusajs/framework/utils"

const PrintJob = model.define("print_job", {
  id: model.id().primaryKey(),
  order_id: model.text(),
  status: model.enum(["pending", "printing", "shipped", "delivered", "failed"]),
  design_png_url: model.text(),
  design_json_url: model.text(),
  external_id: model.text().nullable(),
  // timestamps auto-added
})

export default PrintJob
```

### Register Module in medusa-config

```ts
// medusa-config.ts
module.exports = defineConfig({
  modules: [
    { resolve: "./src/modules/print-order" },
  ],
})
```

## Workflow Syntax

### Creating a Workflow

```ts
// src/workflows/send-to-print-shop.ts
import { createWorkflow, createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

const fetchOrderStep = createStep(
  "fetch-order",
  async ({ order_id }, { container }) => {
    const orderService = container.resolve("order")
    const order = await orderService.retrieveOrder(order_id)
    return new StepResponse(order)
  }
)

const sendToPrintShopStep = createStep(
  "send-to-print-shop",
  async ({ order }, { container }) => {
    const printOrderService = container.resolve("printOrder")
    const result = await printOrderService.sendToPrintShop(order)
    return new StepResponse(result)
  },
  // Compensation (rollback)
  async ({ order }, { container }) => {
    // Cancel print job if later step fails
  }
)

export const sendToPrintShopWorkflow = createWorkflow(
  "send-to-print-shop",
  (input: { order_id: string }) => {
    const order = fetchOrderStep(input)
    const result = sendToPrintShopStep({ order })
    return result
  }
)
```

### Invoking a Workflow

```ts
const { result } = await sendToPrintShopWorkflow(container).run({
  input: { order_id: "order_123" },
})
```

## Subscriber Pattern

```ts
// src/subscribers/order-placed.subscriber.ts
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

export default async function orderPlacedHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const orderId = event.data.id
  const workflow = await import("../workflows/send-to-print-shop")
  await workflow.sendToPrintShopWorkflow(container).run({
    input: { order_id: orderId },
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
```

## Custom API Route Format

```ts
// src/api/admin/print-orders/route.ts
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const printOrderService = req.scope.resolve("printOrder")
  const printJobs = await printOrderService.listPrintJobs()
  res.json({ print_jobs: printJobs })
}

// src/api/webhooks/print-shop/route.ts
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  // Receive status updates from print shop
  const { order_id, status } = req.body
  const printOrderService = req.scope.resolve("printOrder")
  await printOrderService.updateStatus(order_id, status)
  res.sendStatus(200)
}
```

### Path Parameters

```ts
// src/api/admin/print-orders/[id]/route.ts
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  // ...
}
```

### Middleware

```ts
// src/api/middlewares.ts
import { defineMiddlewares } from "@medusajs/framework/http"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/webhooks/print-shop",
      middlewares: [validatePrintShopWebhook],
    },
  ],
})
```

## Print Order Management

Print jobs are managed internally — no external print shop API. Admin downloads design files and handles printing manually.

### Status Flow
```
pending → processing → shipped → delivered
    ↘         ↘
   cancelled  cancelled
```

### Admin Routes
| Method | Route | Action |
|---|---|---|
| GET | `/admin/print-orders` | List print jobs (paginated) |
| GET | `/admin/print-orders/:id` | Print job detail |
| POST | `/admin/print-orders/:id` | Update status |
| POST | `/admin/print-orders/:id/cancel` | Cancel job |
| GET | `/admin/print-orders/:id/package?method=` | Zip for the print shop. `method` (dtf, dtg, screen, sublimation, vinyl) overrides the ordered one |
| GET | `/admin/print-board` | Orders with their print jobs, searchable |
| GET, POST | `/admin/print-board/:orderId` | One order; move all its jobs a step on, or cancel them |
| PUT | `/admin/print-board/:orderId/tracking` | Correct the tracking number of a shipped order |
| GET, PUT, DELETE | `/admin/storage-settings` | Where files are stored; PUT tests first (`force` saves anyway), DELETE goes back to the environment |
| POST | `/admin/storage-settings/check` | Connection test with a small file, saves nothing |
| DELETE | `/admin/storage-settings/former` | Stop reading older files from a former bucket (`address`); the bucket is left alone |
| GET | `/admin/private-files/:name` | Download an export: decrypted here, never from the bucket |

The "Đơn in" page (`src/admin/routes/print-orders/`) and the "In áo" widget on an order use the print-board routes.

### Design Files
The storefront saves designs through this service; it is the only place with bucket credentials.

| Method | Route | Action |
|---|---|---|
| PUT | `/store/designs/:designId/:side/:kind` | Upload `png`, `json` or `jpg` (raw body). Checks the id, side, size and file signature; names the file itself; returns `{ url }` |
| GET | `/store/designs/:designId/:side/json` or `/png` | Read an editor scene or a print file back (no bucket CORS needed) |

- Files live at `designs/{designId}/{side}.{kind}` in S3 or R2 (`src/lib/design-storage`), or in `./static` in development
- `getDesignStorage()` follows the settings without a restart: at once where they were saved, within 10 seconds on other
  instances. Settings are the "storage" group of `src/modules/shop-settings`; the rules are in `design-storage/plan.ts`
- Files are never moved. Every former place stays in `previous` and is read when the bucket in use lacks the file, so
  read designs with `readDesignFile()`, not straight from the bucket. `fetchDesignFile()` turns the shop's own addresses into a key
- Product photos take the same bucket through `src/modules/shop-file` (Medusa's File Module), under `uploads/`
- The bucket is public, so an upload whose `access` is not "public" (exports, import pieces) and every CSV is encrypted
  first (`src/lib/private-files`, key from SETTINGS_ENCRYPTION_KEY or JWT_SECRET) and kept under `private/` with a random
  name. The link in the notification is `/admin/private-files/...` on the admin's own address and needs its login.
  `src/jobs/clear-private-files.ts` removes them after a day, from the places this server has keys for
- A bucket that fell silent ends a request after 30 seconds without a byte; there is no limit on a whole transfer
- A bucket saved without passing the test is never remembered as a former place: the server reads from those addresses
- Admin downloads the print package → brings to print shop. `src/modules/print-order/`: `print-plan.ts` decides method, white
  layer and limits; tshirt-render (`POST /print-files`) makes the files and measures the ink; `work-order*.ts` draws the A4 page
- Sizes and positions given to the shop are those of the ink. The frame in `placement` is only the area a customer could
  design in: never present it as the print size. Without the renderer the package holds the original file and no size
- Limits: png 80 MB, jpg 10 MB, json 5 MB
- Clean-up (`src/lib/design-cleanup`, nightly `clear-old-designs`, off until an admin switches it on in Lưu trữ file): removes
  designs older than the chosen days (drafts, which have no `jpg`, at least 90) that no order, print job or cart item mentions.
  A table or a place that cannot be read means nothing is removed. A new table that keeps design addresses has to be added to
  `references.ts`. It only runs at the `BACKEND_PUBLIC_URL` it was switched on at, so a copy of the database elsewhere removes nothing,
  and in production not without a public `BACKEND_PUBLIC_URL`

## Payments (COD, deposit, bank transfer through SePay)

Set up in Cài đặt > Thanh toán; nothing goes into `.env` (keys are encrypted in `shop-settings`, group `payments`).
Provider ids are the way to pay: `pp_system_default` (COD), `pp_sepay_deposit`, `pp_sepay_full`.

| Method | Route | Action |
|---|---|---|
| GET | `/store/payment-options` | Ways to pay that are on |
| GET | `/store/transfer-payments/:orderId` | What an order still has to transfer; polled by the payment page |
| GET | `/store/transfer-payments/:orderId/qr` | The QR as a PNG file for the phone's share sheet (fetched from vietqr.app) |
| POST | `/webhooks/sepay` | SePay reports a transaction (HMAC or API key). Refuses everything while no key is set |
| GET, POST | `/admin/transfers/settings`, POST `/check`, POST `/sync` | Settings, self test, reconcile now |
| GET, POST | `/admin/transfers/transactions[/:id]` | Transactions; assign one to an order, set it aside |
| POST | `/admin/print-board/:orderId/payment` | An admin confirms money received, or given back |

- `src/modules/bank-transfer` is the ledger and the truth: one `transfer_payment` per order, one `bank_transaction` per transfer.
  Never store a running total: received = max(matched transactions, confirmed by hand, captured in Medusa)
- Every write to the ledger takes one Postgres advisory lock (`ledger-lock.ts`); that is what stops double counting
- Medusa's captures follow from the ledger (`src/lib/transfer/settle.ts`), one at a time. A failed one is retried by the 15 minute job
- `check()` compares the ledger with the live order (total, cancelled, captured) and is, with a confirmation by hand, the only
  thing that releases an order. Call it through `checkPayment`; the webhook never trusts the stored amount due
- `orderMoney` rounds the total to whole dong once; derive every amount from it. The deposit percentage a customer saw is
  `metadata.deposit_percent` on the cart and order
- An order counts as cancelled when Medusa says so or when all its print jobs are cancelled. It cannot move on, COD included
- `owed` (to give back) feeds the "Cần trả lại tiền" tab (`?status=to_return`); `unrecorded` is money Medusa has no payment for
- A print package made before the money is there carries "CHƯA NHẬN TIỀN" on the work order
- An order is not printed until `released_at` is set. Medusa's "refund" only writes a record: money goes back by hand (`to_return`)
- `SEPAY_API_URL` points reconciliation at a stand-in for tests
- `pnpm test:integration:modules` runs the ledger against a real Postgres (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`)

## Discount Codes and Discounts by Quantity

| Method | Route | Action |
|---|---|---|
| GET | `/store/quantity-discounts` | The rows that are on, for the hints in the store |
| POST, DELETE | `/store/carts/:id/discount-code` | Put one code on a cart (replacing the one it had), or take it off. Limited to 20 tries in 10 minutes per network |
| GET, POST | `/admin/quantity-discounts` | The page Cài đặt > Giảm theo số lượng |
| GET, POST | `/admin/promotion-minimums/:id` | The smallest order of a code: widget "Đơn tối thiểu" at the end of a promotion's page |

- `src/modules/shop-promotion` is Medusa's Promotion Module with our service in it: same tables and migrations. Carts and draft orders go
  through its `computeActions`. An order that was placed does not: see "Changing an order" below
- Every row "from N: P%" is an automatic promotion `GIAM-TU-<N>-AO` whose rules look at `total_pieces`, counted there from the lines. Each
  ends where the next begins, so only one applies. The promotions are the setting; edit them on our page only. Saving updates them in
  place, so their ids stay, and writes nothing when nothing changed
- The discount by quantity comes first and a code works on what is left. With `combine` off only the one that takes more off counts
- Medusa leaves fractions of a dong: `whole-amounts.ts` rounds each code once over the cart and divides that over the lines
- Medusa does not work promotions out again when a cart is completed. `discountRefusal` (`lib/discounts/cart.ts`) does, from the one
  `validate` handler completeCartWorkflow can have (`workflows/hooks/check-cart.ts`)
- `promo_codes` is refused on Medusa's own cart routes (`one-door.ts`): they tell which codes exist and have no limit on guessing
- Texts of refusals are in `code-problem.ts`. A code that is off, not started or for certain customers reads like an unknown one
- `discountsOf(order)` (`lib/discounts/order.ts`) lists the discounts of an order; load `DISCOUNT_FIELDS` for it
- Smallest order (`minimum.ts`): a rule on `goods_total`, the prices before any discount and without delivery, which `withTierFirst` puts in the
  context. The dashboard neither shows nor touches rules it does not know. In an edit only taking goods away can lose the code
- A cancelled order gives the use of its code and campaign back, which Medusa does not do (`give-back.ts`): called by `orderChanged`, and by
  `src/jobs/give-back-codes.ts` for lost events. `uses_returned_at` in `order-terms` makes it once per order. Orders from drafts were never counted
- An order of 0 dong has no payment at all: nothing to transfer and nothing to collect

Changing an order (`lib/discounts/reprice.ts`, called around the admin routes by `order-change-door.ts`):
- Medusa leaves the discounts of an edited order at their old amounts unless the change has `carry_over_promotions`, which is off, not in the
  dashboard and refuses fixed amounts. We work them out after every step of an edit, claim or exchange, so the preview has them, and again
  before it is confirmed. Code that changes orders without these routes has to call `repriceChange` itself
- An order is priced by the discounts of the day it was placed, not by today's: the tiers, `combine` and its codes are noted in the
  `order-terms` module at `order.placed`. A customer neither loses nor gains by what the shop changed later
- A code stays although it expired, ran out, was changed, switched off or deleted, and is not counted as used again. Only its conditions
  about what is in the order are checked again, not those about the customer
- Orders from before `order-terms` are looked up in the promotions, deleted ones included. What cannot be found is refused in Vietnamese
- In an edit the tier follows the number of pieces, up and down. Claims and exchanges never lower it, and a code for delivery does not pay
  for their shipping. A plain return changes no price: pieces are given back at what was paid. With a fixed amount that does not divide
  evenly the total then has a fraction, which the ledger and the print board round
- Draft orders are not placed yet: Medusa prices their edits with today's discounts and `repriceChange` leaves them alone
- An order from before the first row by quantity gets none when it is changed
- Cancelling an exchange or claim after it was requested leaves a fixed amount divided as it was for the exchange

Making a code, in the admin under Promotions > Create:
- Percentage: "Percentage off order", method "Promotion code", status Active, value 10
- Fixed amount: "Amount off order", the same, currency VND, value 50000. It is taken off once per order, not per piece
- Certain products only: the "off product" types. Delivery: "Free shipping"; customers can enter it once a way of delivery is chosen
- Last day and number of uses: in the Campaign step. Minimum order amount: our widget on the promotion, once it is made

## Emails

Set up in Cài đặt > Email (SMTP through nodemailer, group `emails` in `shop-settings`, password encrypted); off until then.

| Method | Route | Action |
|---|---|---|
| GET, POST | `/admin/emails/settings`, POST `/check`, `/preview`, `/try` | Settings (switching on needs a connection that works), connection test, preview, trial email |
| GET | `/admin/emails/log?order_id=` | Emails of an order; without it those of the last week that failed |
| POST | `/admin/emails/log/:id/resend`, `/log/retry-failed` | Send again |

- Anything that changes where an order stands calls `orderChanged(scope, orderId)` (`src/lib/emails/notice.ts`) without waiting. It reads
  the order as it is and works out which emails are due (`due.ts`), so callers never name an email and may call twice. Calls today:
  `order.placed` and `order.canceled` subscriber, the print-board and print-orders routes, and `settle()` for all money
- `src/modules/order-email` is the log: one row per order and kind (unique), claimed with `skip locked`. That is what sends each email once
- `src/jobs/send-order-emails.ts` retries every minute (6 tries) and looks every 5 minutes for changes whose event was lost
- Only a connection that breaks after the whole message was handed over is `uncertain`: never sent again by itself, an admin decides.
  Anything earlier is tried again (`failures.ts`), and trouble with the server itself (`outage`) ends the round so the queue keeps its tries
- Emails of one order to the same reader go out in the order of `event_at`. Before sending, `outdated()` skips what no longer fits the
  order, also after "Gửi lại tất cả". Only `by_hand` (the button on one email) goes past that, after a warning
- In production the mail server's name is looked up again for every round and must be public (`mail-host.ts`)
- Nothing from before a kind was switched on, and nothing older than 3 days, is sent
- A new kind or placeholder goes in `kinds.ts` / `placeholders.ts`. Values are escaped after the markdown was read: never build HTML from
  order data elsewhere. `{link_don}` holds the order number only
- Name, logo, colours, contact and how an order number is written (text `order.number`) come from `src/lib/shop-brand.ts`, the only file that knows where they are stored
- Tests use `tests/helpers/smtp-stand-in.ts`. Never connect to a real mail server from a test

## Print Setup per Product

Stored at `product.metadata.print_config` and edited in the "Cấu hình in" widget (`src/admin/widgets/product-print-config.tsx`): type, measurements, print method, quality and one frame per side.
- `print_config.print` holds method, quality and frames. A product without it gets frames worked out from its size chart, and saving something else does not add it
- Frames are in mm from the collar (the top edge of a bag) and serve every size, so they must fit the smallest one
- Bags and panels (`tote`, `other`) keep width x height in the size chart through `panelRow`, with collar depth 0
- The rules live in `src/admin/lib/print-form.ts` and `print-frames.ts` (pure, unit tested)
- Cloth colours belong to the product: customers see those that are among its variants and have a row in `print_config.colors`. The widget
  lists the ones without a row (`fabric-colors.ts`) and never makes up a shade. Names of the colour and size options (Color, Màu, Size, Cỡ...)
  are read by the same patterns in tshirt-store `lib/product/variants.ts`: change both

Scripts for a database that is already in use; both leave alone what an admin set:
```bash
npx medusa exec ./src/scripts/seed.ts                  # only adds products that never existed (deleted ones stay deleted)
npx medusa exec ./src/scripts/backfill-print-config.ts # adds a print setup and photos where there are none
```

## Group Orders

One design in many sizes, a family with a picture each, or a list of names and numbers. Each garment stays a line of its own with
`metadata.group` (`GroupMember` in shared), so prices, discounts, payment and print jobs work as for any line.

| Method | Route | Action |
|---|---|---|
| PUT, DELETE | `/store/carts/:id/groups/:groupId` | Put a whole group in the cart in place of what it had; take it out |
| GET | `/admin/print-orders/:id/package?together=1` | The zip of a job, made for every piece printed from the same file |

- `workflows/replace-cart-group.ts` looks the old lines up under the cart's lock, and deletes them without a refresh: an empty cart loses its code
- Fees for a second side and for names are in group `selling` (Nội dung > Mở bán, giao hàng). `lib/surcharges` works them out from the design and puts
  them on `unit_price` as a custom price (`workflows/hooks/price-designs.ts`); `check-cart.ts` refuses an order whose prices changed since. Never
  take a price from a request
- `lib/group-orders/rules.ts`: the most pieces, no broken group, and from how many pieces a group cannot be paid on delivery
- Jobs with the same picture, cloth and placement are printed from one file (`modules/print-order/together.ts`), named after the lowest place
- The package of a whole order is put together in the admin's browser (`admin/lib/order-package.ts`): files, work orders, count sheet, labels, CSV
- `lib/print-board/follow-edit.ts` brings print jobs in line with an edited order. It never cancels the last live job while the order has pieces
  left: an order without a live job counts as cancelled, in emails and for the money
- `print_config.group_slots` holds where group pictures go, in mm from the collar; without it `suggestGroupSlot` in shared works it out. Children's
  shirts are products of their own. The measurements in the seed are estimates

## Design Templates

Ready-made designs customers start from, edited on the "Mẫu thiết kế" page (`src/admin/routes/design-templates/`) and kept by the `design-template` module.
- Either lettering (`lines`) or a picture. Rules for lines, pictures and file keys are in `src/lib/design-templates/`
- Only the store draws lettering. The admin page shows its `/template-preview` in a frame (`usePreviewFrame.ts`), found through `STORE_CORS`. Never draw it a second time here; without the store the page still saves, without a small picture
- `TEMPLATE_FONTS` repeats the labels of `DESIGN_FONTS` in tshirt-store: a new font has to be added in both
- Pictures are served through `/store/design-templates/:id/(picture|thumb)`, never from the bucket, so a canvas can read them without CORS. A key never changes what it shows
- The first seven come from `src/migration-scripts/seed-design-templates.ts` (once per database; deleted ones stay deleted). Their pictures are in `assets/`, which `pnpm build` copies into the build: a bare `medusa build` leaves them out
- Orders and saved designs carry their own copy and do not depend on a template

## Site Content

Everything the store says and looks like, edited on the "Nội dung" pages (`src/admin/routes/content/`). Nothing of it belongs in code.

| Method | Route | Action |
|---|---|---|
| GET | `/store/site` | Name, colours, contact, menus, home page, changed texts and the list of published pages |
| GET | `/store/pages/:slug` | One published page, with `{dien_thoai}` and the like filled in |
| GET | `/store/site-files/:name`, `/site-files/:name` | An uploaded picture. Medusa wants the publishable key under `/store`; the other one is for browsers |
| GET, PUT | `/admin/site`, `/admin/site/:group` | All settings; save one group (brand, seo, status, announcement, delivery, contact, menus, home, design) |
| GET, PUT | `/admin/site/texts` | The store's own texts (asked from its `/api/texts-catalog`, found through `STORE_CORS`) and the shop's wordings |
| POST | `/admin/site/files?use=` | Upload a picture (raw body): logo, favicon, share, content. SVG is refused |
| GET, POST, DELETE, PUT | `/admin/content-pages[/:id]`, `/order` | Pages in markdown, their order |

- One group = one row in `shop-settings` (`site_<group>`, `site_texts`), so groups never overwrite each other. Saving sends the
  `version` the form was filled from; an outdated one answers 409. Rules are in `src/lib/site/groups.ts`, defaults in `defaults.ts`
- A new field needs a default in `SITE_DEFAULTS`: `readGroup` fills it in for shops that saved before it existed
- `ShopSettingsService.change()` replaces a value under a lock. `save()` merges it, so a key left out stays there
- Links go through `links.ts` and markdown through `markdownProblem`; never accept an address that did not. Pictures are kept as
  `/api/site-files/<name>` (the store's proxy); `adminPicture()` turns that into this server's address
- Group `design` ("Trình thiết kế"): inks, fonts, the T-shirt of the home page. It is only an offer: scenes and templates carry their own hex
  and font, so taking one away changes nothing that was saved. A font's `id` is its entry in `TEMPLATE_FONTS` and never changes; `name` is what
  people read, also in the template editor. Ink and font names are kept here only, not among the interface texts
- `selling.max_quantity` is the most of one line in a cart. `src/workflows/hooks/limit-quantity.ts` refuses more while adding and changing,
  `check-cart.ts` when the order is placed (the limit may have come down since)
- The same files as in tshirt-store, held together by hashes in `tests/unit/lib/site/{markdown.fixture,derive-colors}.json`:
  `markdown/{blocks,inline,marks}.ts` and `derive-colors.ts`. Copy a changed file and its JSON to the other repo. `markdown/href.ts` differs
- Repeated from tshirt-store, change both: `fonts.ts` (heading fonts), the anchors in `src/admin/lib/places.ts`
- Group `announcement` ("Băng báo") is the bar above every page. `announcement.ts` decides by its dates; `/store/site` only has it while it is shown
- Closing the shop is refused on the server: `src/workflows/hooks/check-cart.ts`. Medusa takes one handler for that hook, so
  anything else that may stop an order is added to its `CHECKS`
- Starter pages come from `src/migration-scripts/seed-site-content.ts` (once per database). `[điền vào đây]` marks what only the
  shop knows; the admin warns before such a page is published. Never write a promise on the shop's behalf there
- Uploaded pictures are not cleaned up when nothing uses them any more

## Refusals
What a customer may meet is refused with a code the store has its own, editable text for (`src/lib/refusal.ts`).
- In a route: `refuse(res, 400, { code: "order_not_found", message: "..." })`. Too many tries: `askedTooOften`
- In a workflow or a hook: `throw refusedError({ code, message, values })`. It survives Medusa's workflow errors because it is a
  `MedusaError` of type `not_allowed`; `values` are added to the answer by the error handler in `src/api/middlewares.ts`
- Never rename a code: the store finds its text by it (`lib/refusals.ts` there). The message stays in Vietnamese for a store that does not know the code
- `values` are only what the text needs (`deposit_changed` has `percent`, `shop_closed` has `notice`)
- Group `selling` of the site settings holds the most of one item and the products on a page. `hooks/limit-quantity.ts` holds the
  first when a line is added or changed, `check-cart.ts` when the order is placed (`too_many_of_one`, with `most`)

## AI Pictures

A customer describes a picture in the editor, chooses one of a few and puts it on the shirt. Set up in Cài đặt > Tạo ảnh AI; off until then.

| Method | Route | Action |
|---|---|---|
| GET, POST | `/store/ai-pictures` | Whether the tool is offered; start drawing (answers 202 at once) |
| GET | `/store/ai-pictures/:id`, `/:id/:index` | How a request is doing; one of its pictures |
| GET, POST | `/admin/ai-pictures/settings`, POST `/check` | Settings with usage and cost; try a key without making a picture |

- One image service = one `PictureProvider` (`src/lib/ai-pictures/provider.ts`), listed in `providers.ts`. Nothing else knows a company's name.
  `openai.ts` is the real one; the stand-in is left out in production. Tests never call OpenAI: every picture costs money
- The stand-in takes any key that does not start with `wrong`. `[refuse]`, `[fail]` and `[slow]` in a description bring out those cases
- Keys are encrypted in `shop-settings` (group `ai_pictures`), one per service, and never leave the server
- Money: `claim()` in `src/modules/ai-picture` reserves pictures under a Postgres advisory lock before anything is drawn. It holds the
  daily limits (Vietnam's day) and one job at a time per customer. `request_key` makes a repeated click find the first job
- `charged` only goes down when the service is sure it asked nothing. A `PictureError` without `charged` counts in full, and nothing is tried twice
- The visitor id comes from the browser and can be changed by anyone; the shop's daily limit is what caps the bill
- Turnstile (`bot-check.ts`) is on when both its keys are set. When Cloudflare cannot answer, customers may go on: the limits still hold
- Size, quality and number of pictures come from the settings only; what a customer writes never decides the price
- Customers only get small pictures. `print-order/drawn-pictures.ts` finds those marked `drawn` in the saved scene when the print
  package is made and has tshirt-render (`POST /sharpen`) draw them again at print size. The sharp file is never stored or sent
  to a browser of the shop. At most 8 on a side, within `SHARPEN_SECONDS`
  for all; the renderer finishes and keeps what it began, so a second download gets further. Trouble becomes a warning on the work order (`SharpenProblem`), never a missing package
- One network gets 30% of the shop's day, or what one customer may have when that is more (`networkDaily`). Addresses are counted by network (`networkOf`): a whole IPv6 /64 is one customer
- File names are written to the job before the files are stored, so only those of a `done` job are sure to exist. A former bucket that is
  gone only gives a warning in the clean-up; the storage in use has to answer before a job is forgotten
- Pictures must be whole PNGs with transparency (`pictureProblem`). They are kept under `ai-pictures/` for a week, then
  `src/jobs/clear-ai-pictures.ts` removes them and what the customer typed. Designs carry their own copy

## Lessons Learned

### defineLink — Custom module `linkable` is empty at import time
Custom module's `.linkable` property is only populated at Medusa boot, not at `import` time. When writing `src/links/*.ts`, use manual `InputSource` shape instead of `Module.linkable.ModelName`:
```ts
// ✅ Correct — manual InputSource
import { defineLink } from "@medusajs/framework/utils"
import OrderModule from "@medusajs/medusa/order"
import { PRINT_ORDER_MODULE } from "../modules/print-order"

export default defineLink(
  {
    linkable: {
      serviceName: PRINT_ORDER_MODULE,
      field: "printJob",
      entity: "PrintJob",
      linkable: "print_job_id",
      primaryKey: "id",
    },
    isList: true,
  },
  OrderModule.linkable.order  // built-in modules have linkable populated
)

// ❌ Wrong — will throw "Invalid linkable" at build time
defineLink(PrintOrderModule.linkable.PrintJob, OrderModule.linkable.order)
```

### Workflow step types with WorkflowData wrappers
Medusa wraps step outputs in `WorkflowData<T>`. When one step output feeds into another step's input:
- Make array fields optional (e.g., `items?: Array<...>`) since they come wrapped
- Use `?? []` to handle undefined arrays safely
- Add explicit type annotation on compensation functions

### Store API requires `x-publishable-api-key`
All `/store/*` routes require the `x-publishable-api-key` header. The Medusa JS SDK handles this automatically, but manual API testing (curl, api-tester) must set this header explicitly.

### Windows: inline env vars don't work in npm scripts
`TEST_TYPE=unit jest` fails on Windows cmd. Use bash shell or `cross-env`:
```bash
# In bash (Git Bash, WSL):
TEST_TYPE=unit npx jest --runInBand --forceExit
```

## Cross-Repo Dependencies
- `@tshirt-platform/shared` — shared TypeScript types and constants
- `tshirt-store` communicates via Medusa Store API (CORS: `STORE_CORS`)
