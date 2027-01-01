/** Someone else saved the same thing in the meantime. Saving anyway would quietly undo their work */
export class OutdatedError extends Error {
  constructor() {
    super("Người khác vừa lưu phần này. Hãy tải lại trang để thấy bản mới nhất rồi sửa tiếp.")
  }
}
