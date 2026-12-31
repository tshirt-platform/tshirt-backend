import type { AuthenticatedMedusaRequest, MedusaRequest } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/** Who is signed in, as people know them: their email address */
export async function adminEmail(req: MedusaRequest): Promise<string> {
  const id = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
  if (!id) return "không rõ"
  const [user] = await req.scope.resolve(Modules.USER).listUsers({ id }, { take: 1 })
  return user?.email ?? id
}
