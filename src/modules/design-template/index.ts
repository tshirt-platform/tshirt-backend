import { Module } from "@medusajs/framework/utils"
import DesignTemplateService from "./service"

export const DESIGN_TEMPLATE_MODULE = "designTemplate"

export default Module(DESIGN_TEMPLATE_MODULE, {
  service: DesignTemplateService,
})
