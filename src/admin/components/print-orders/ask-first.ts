import type { BoardStatus } from "../../../lib/print-board/board"

/** Printing one of these is a loss for the shop, so the files are not handed out without asking */
export const ASK_FIRST: Partial<Record<BoardStatus, { title: string; description: string }>> = {
  waiting_payment: {
    title: "Đơn này chưa nhận đủ tiền",
    description: "Khách chưa chuyển khoản đủ nên chưa nên in. Phiếu in trong gói sẽ ghi “CHƯA NHẬN TIỀN”. Bạn vẫn muốn tải?",
  },
  cancelled: { title: "Đơn này đã huỷ", description: "Đơn đã huỷ thì không in nữa. Bạn vẫn muốn tải file in?" },
}
