import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { isFlatPanel } from "@tshirt-platform/shared"
import { ColorsEditor } from "../components/print-config/ColorsEditor"
import { FramesSection } from "../components/print-config/FramesSection"
import { GroupSlotsSection } from "../components/print-config/GroupSlotsSection"
import { MethodPicker } from "../components/print-config/MethodPicker"
import { MockupsSection } from "../components/print-config/MockupsSection"
import { QualityFields } from "../components/print-config/QualityFields"
import { ShirtTypeSelect } from "../components/print-config/ShirtTypeSelect"
import { SizeChartEditor } from "../components/print-config/SizeChartEditor"
import { usePrintForm } from "../components/print-config/usePrintForm"

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-y-3 px-6 py-4">
    <Heading level="h3">{title}</Heading>
    {children}
  </div>
)

const PrintConfigForm = ({ product }: { product: AdminProduct }) => {
  const form = usePrintForm(product)
  const { config, edit, error, changed } = form
  const type = config.shirt_type ?? "tshirt"
  const flat = isFlatPanel(type)

  return (
    <Container className="isolate divide-y p-0">
      <div className="bg-ui-bg-base sticky top-0 z-10 rounded-t-lg">
        <div className="flex items-center justify-between gap-x-4 px-6 py-4">
          <div>
            <Heading level="h2">Cấu hình in</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              {form.everSaved ? "Khách thiết kế trong đúng khung và kiểu in đặt ở đây." : "Sản phẩm chưa có cấu hình, đang hiển thị số đo mặc định."}
            </Text>
          </div>
          <div className="flex shrink-0 items-center gap-x-3">
            {changed && <Text size="small" className="text-ui-fg-subtle">Chưa lưu</Text>}
            <Button size="small" onClick={form.save} isLoading={form.saving} disabled={error !== null || !changed}>Lưu</Button>
          </div>
        </div>
        {error && <div role="alert" className="text-ui-fg-error px-6 pb-3 text-sm">{error}</div>}
      </div>

      <Section title="Loại sản phẩm và số đo">
        <ShirtTypeSelect value={type} onChange={form.setType} />
        <SizeChartEditor
          flat={flat}
          rows={config.size_chart}
          neckFront={config.neck_drop_front_cm}
          neckBack={config.neck_drop_back_cm}
          onRows={(size_chart) => edit((c) => ({ ...c, size_chart }))}
          onNeck={(front, back) => edit((c) => ({ ...c, neck_drop_front_cm: front, neck_drop_back_cm: back }))}
        />
      </Section>

      <Section title="Kiểu in">
        <MethodPicker form={form} />
      </Section>

      <Section title="Chất lượng in">
        <QualityFields form={form} />
      </Section>

      <Section title="Khung in">
        <FramesSection form={form} productId={product.id} />
      </Section>

      <Section title="Chỗ in khi đặt áo nhóm">
        <GroupSlotsSection form={form} />
      </Section>

      <Section title="Màu vải">
        <ColorsEditor colors={config.colors} sold={form.sold} onChange={(colors) => edit((c) => ({ ...c, colors }))} />
      </Section>

      <Section title="Ảnh mockup xem trước">
        <MockupsSection form={form} />
      </Section>
    </Container>
  )
}

/** Keyed, because the page stays mounted when search leads from one product straight to another */
const PrintConfigWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => <PrintConfigForm key={product.id} product={product} />

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default PrintConfigWidget
