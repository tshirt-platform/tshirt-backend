import { Module } from "@medusajs/framework/utils"
import OrderTermsService from "./service"

export const ORDER_TERMS_MODULE = "orderTerms"

export default Module(ORDER_TERMS_MODULE, {
  service: OrderTermsService,
})
