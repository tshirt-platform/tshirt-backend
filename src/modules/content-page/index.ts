import { Module } from "@medusajs/framework/utils"
import ContentPageService from "./service"

export const CONTENT_PAGE_MODULE = "contentPage"

export default Module(CONTENT_PAGE_MODULE, {
  service: ContentPageService,
})
