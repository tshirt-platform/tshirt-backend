import { Module } from "@medusajs/framework/utils"
import BankTransferService from "./service"

export const BANK_TRANSFER_MODULE = "bankTransfer"

export default Module(BANK_TRANSFER_MODULE, { service: BankTransferService })
