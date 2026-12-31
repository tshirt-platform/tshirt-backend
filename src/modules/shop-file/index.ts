import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import ShopFileProvider from "./service"

export default ModuleProvider(Modules.FILE, { services: [ShopFileProvider] })
