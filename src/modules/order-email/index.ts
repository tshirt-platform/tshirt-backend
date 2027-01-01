import { Module } from "@medusajs/framework/utils"
import OrderEmailService from "./service"

export const ORDER_EMAIL_MODULE = "orderEmail"

export default Module(ORDER_EMAIL_MODULE, { service: OrderEmailService })
