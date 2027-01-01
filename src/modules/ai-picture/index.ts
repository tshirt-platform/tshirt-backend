import { Module } from "@medusajs/framework/utils"
import AiPictureService from "./service"

export const AI_PICTURE_MODULE = "aiPicture"

export default Module(AI_PICTURE_MODULE, { service: AiPictureService })
