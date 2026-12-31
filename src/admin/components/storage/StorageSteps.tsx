import type { ReactNode } from "react"
import { Text } from "@medusajs/ui"
import type { StorageView } from "../../lib/storage"
import { StorageField } from "./StorageField"
import type { useStorage } from "./useStorage"

type Props = { store: ReturnType<typeof useStorage>; view: StorageView }

function Step({ no, title, how, children }: { no: number; title: string; how: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-x-3">
      <span className="bg-ui-bg-component txt-compact-small-plus flex size-6 shrink-0 items-center justify-center rounded-full border">{no}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-y-3">
        <div>
          <Text weight="plus">{title}</Text>
          <Text size="small" className="text-ui-fg-subtle">{how}</Text>
        </div>
        {children}
      </div>
    </li>
  )
}

/** A name exactly as it stands on the provider's page */
const On = ({ children }: { children: ReactNode }) => <span className="text-ui-fg-base font-medium">{children}</span>

const Keys = ({ store, view }: Props) => {
  const stored = view.saved?.secrets ?? {}
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StorageField store={store} name="access_key_id" label="Access Key ID" stored={stored.access_key_id} />
      <StorageField store={store} name="secret_access_key" label="Secret Access Key" secret stored={stored.secret_access_key} />
    </div>
  )
}

export function R2Steps(props: Props) {
  const { store } = props
  return (
    <ol className="flex flex-col gap-y-6">
      <Step no={1} title="Tạo bucket" how={<>Bucket là ngăn chứa file. Vào dash.cloudflare.com, mở <On>R2 Object Storage</On>, bấm <On>Create bucket</On> và đặt tên.</>}>
        <StorageField store={store} name="bucket" label="Tên bucket" placeholder="ao-in-tenshop" />
      </Step>
      <Step no={2} title="Chép Account ID" how={<>Ở trang chính của R2 (<On>Overview</On>), mục <On>Account Details</On>.</>}>
        <StorageField store={store} name="endpoint" label="Account ID" placeholder="32 chữ số và chữ cái">
          Dán cả địa chỉ S3 API cũng được.
        </StorageField>
      </Step>
      <Step
        no={3}
        title="Cho khách xem được ảnh"
        how={<>Mở bucket, vào <On>Settings</On>. Ở <On>Public Development URL</On>, bấm <On>Enable</On>, gõ “allow” rồi chép địa chỉ hiện ra.</>}
      >
        <StorageField store={store} name="public_url" label="Địa chỉ công khai" placeholder="https://pub-xxxx.r2.dev">
          Địa chỉ r2.dev bị Cloudflare giới hạn lượt xem, chỉ hợp để thử. Khi bán hàng, hãy nối tên miền riêng ở mục <On>Custom Domains</On> và nhập tên miền đó.
        </StorageField>
      </Step>
      <Step
        no={4}
        title="Tạo khóa cho cửa hàng"
        how={<>Về trang chính của R2, ở <On>API Tokens</On> bấm <On>Manage</On>, tạo token mới. Chọn quyền <On>Object Read & Write</On> và chỉ cho dùng bucket vừa tạo. Secret chỉ hiện một lần, hãy chép ngay.</>}
      >
        <Keys {...props} />
      </Step>
    </ol>
  )
}

export function S3Steps(props: Props) {
  const { store } = props
  return (
    <ol className="flex flex-col gap-y-6">
      <Step no={1} title="Bucket" how="Tên và khu vực ghi trong danh sách bucket của nhà cung cấp.">
        <div className="grid gap-3 md:grid-cols-2">
          <StorageField store={store} name="bucket" label="Tên bucket" placeholder="ao-in-tenshop" />
          <StorageField store={store} name="region" label="Khu vực (region)" placeholder="ap-southeast-1" />
        </div>
      </Step>
      <Step no={2} title="Địa chỉ" how="Dùng Amazon S3 thì để trống cả hai ô. Nhà cung cấp khác sẽ ghi hai địa chỉ này trong phần hướng dẫn S3.">
        <div className="grid gap-3 md:grid-cols-2">
          <StorageField store={store} name="endpoint" label="Địa chỉ máy chủ (endpoint)" placeholder="https://s3.nhacungcap.vn" />
          <StorageField store={store} name="public_url" label="Địa chỉ công khai" placeholder="https://files.tenshop.vn">
            Địa chỉ khách mở được ảnh. Bucket phải cho mọi người xem.
          </StorageField>
        </div>
      </Step>
      <Step no={3} title="Khóa" how="Khóa cần quyền đọc, ghi và xóa file trong bucket này.">
        <Keys {...props} />
      </Step>
    </ol>
  )
}
