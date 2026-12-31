import { AbstractPaymentProvider, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput, CapturePaymentInput, CapturePaymentOutput, DeletePaymentOutput,
  GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput, RefundPaymentInput, RefundPaymentOutput,
  RetrievePaymentInput, RetrievePaymentOutput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types"

/**
 * Bank transfers watched by SePay. The order is placed first and paid afterwards, so authorizing always
 * succeeds and says nothing about money: `lib/transfer/settle.ts` captures what the bank reports.
 *
 * Nothing here can move money. A refund or a cancelled order is only written down; the shop is told to
 * send the money back itself (`to_return` in `lib/transfer/money.ts`).
 */
class SepayProviderService extends AbstractPaymentProvider {
  static identifier = "sepay"

  constructor(container: Record<string, unknown>, options: Record<string, unknown> = {}) {
    super(container, options)
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    // Whatever the browser put in `data` is dropped: the way to pay is the provider itself
    return { id: String(input.data?.session_id ?? ""), data: {}, status: PaymentSessionStatus.PENDING }
  }

  async authorizePayment(): Promise<AuthorizePaymentOutput> {
    return { data: {}, status: PaymentSessionStatus.AUTHORIZED }
  }

  async updatePayment(): Promise<UpdatePaymentOutput> {
    return { data: {} }
  }

  async deletePayment(): Promise<DeletePaymentOutput> {
    return { data: {} }
  }

  async getPaymentStatus(): Promise<GetPaymentStatusOutput> {
    return { data: {}, status: PaymentSessionStatus.AUTHORIZED }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data ?? {} }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    return { data: input.data ?? {} }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data ?? {} }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data: input.data ?? {} }
  }

  /** Medusa's own open webhook address does nothing for us; SePay calls /webhooks/sepay, which checks its signature */
  async getWebhookActionAndData(): Promise<WebhookActionResult> {
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export default SepayProviderService
