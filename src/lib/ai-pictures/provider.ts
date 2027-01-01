/** What can go wrong at a service. Customers and admins read these in the words of `messages.ts` */
export const FAILURES = ["refused", "busy", "timeout", "no_credit", "bad_key", "failed", "lost", "storage"] as const
export type Failure = (typeof FAILURES)[number]

export class PictureError extends Error {
  /** `charged`: pictures the service may ask money for all the same. Left out when that is not known */
  constructor(readonly failure: Failure, message: string, readonly charged?: number) {
    super(message)
  }
}

export interface Quality {
  id: string
  label: string
  /** What the service's own price list says for one picture */
  usd: number
  /** Side of the square picture: 2048 prints 35 cm wide at 150 DPI */
  pixels: number
}

export interface PictureRequest {
  /** Already written out for a print, see `prompt.ts` */
  prompt: string
  count: number
  quality: Quality
  /** Random id of the customer, for a service that wants to tell its users apart. Says nothing about the person */
  customer: string
  signal: AbortSignal
}

/**
 * One image service. Everything particular to it stays behind this: the rest of the shop knows pictures,
 * not companies. `draw` answers with PNG files that have a transparent background, or throws a PictureError.
 */
export interface PictureProvider {
  id: string
  label: string
  /** Where an admin gets the key */
  keyUrl: string | null
  qualities: Quality[]
  draw(key: string, request: PictureRequest): Promise<{ pictures: Buffer[]; charged: number }>
  /** Tries the key without making a picture. Throws a PictureError */
  check(key: string, signal: AbortSignal): Promise<void>
}
