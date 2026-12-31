import { Button, Label, Switch, Text } from "@medusajs/ui"
import { PRINT_METHODS } from "@tshirt-platform/shared"
import { QUALITY_LABEL, unusualQuality } from "../../lib/print-form"
import { methodName, qualityErrors } from "../../lib/print-text"
import { NumberField } from "./NumberField"
import type { PrintForm } from "./usePrintForm"

const COLORS_WHEN_LIMITED = 4

/** The numbers a print shop asks about, explained for someone who has never printed */
export function QualityFields({ form }: { form: PrintForm }) {
  const { setup, patchSetup } = form
  const errors = qualityErrors(setup)
  const unusual = unusualQuality(setup)
  const softPictures = setup.min_image_dpi > setup.dpi

  return (
    <div className="flex flex-col gap-y-4">
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <NumberField
          label={QUALITY_LABEL.dpi} unit="DPI" value={setup.dpi} step={10} error={errors.dpi}
          hint="Số chấm mực trên mỗi 2,54 cm. 300 là mức xưởng in thường dùng; cao hơn chỉ làm file nặng."
          onChange={(dpi) => patchSetup({ dpi })}
        />
        <NumberField
          label={QUALITY_LABEL.min_image_dpi} unit="DPI" value={setup.min_image_dpi} step={10} error={errors.min_image_dpi}
          hint={softPictures
            ? "Đang cao hơn độ nét file in, nên khách sẽ bị nhắc cả khi ảnh đã đủ nét."
            : "Khách phóng ảnh to đến mức dưới số này thì được nhắc là in ra sẽ mờ."}
          onChange={(min_image_dpi) => patchSetup({ min_image_dpi })}
        />
        <NumberField
          label={QUALITY_LABEL.min_line_mm} unit="mm" value={setup.min_line_mm} step={0.1} error={errors.min_line_mm}
          hint="Nét mỏng hơn mức này dễ đứt hoặc bong khi giặt. Hỏi xưởng nếu chưa rõ."
          onChange={(min_line_mm) => patchSetup({ min_line_mm })}
        />
        <div className="flex flex-col gap-y-2">
          <div className="flex h-7 items-center gap-x-2">
            <Switch
              id="limit-colors"
              size="small"
              checked={setup.max_colors !== null}
              onCheckedChange={(on) => patchSetup({ max_colors: on ? PRINT_METHODS[setup.method].defaults.max_colors ?? COLORS_WHEN_LIMITED : null })}
            />
            <Label size="small" htmlFor="limit-colors">Giới hạn số màu trong hình</Label>
          </div>
          {setup.max_colors === null ? (
            <Text size="xsmall" className="text-ui-fg-subtle">Đang không giới hạn. Bật lên khi xưởng tính tiền theo từng màu, như in lụa.</Text>
          ) : (
            <NumberField
              label={QUALITY_LABEL.max_colors} unit="màu" value={setup.max_colors} error={errors.max_colors}
              hint="Mỗi màu thêm một khuôn hoặc một lớp decal, nên thêm tiền."
              onChange={(max_colors) => patchSetup({ max_colors })}
            />
          )}
        </div>
      </div>
      {unusual.length > 0 && (
        <div className="text-ui-fg-subtle flex flex-wrap items-center gap-2 text-sm">
          <span>{methodName(setup.method)} thường dùng: {unusual.join("; ")}.</span>
          <Button size="small" variant="secondary" onClick={() => patchSetup(PRINT_METHODS[setup.method].defaults)}>Dùng số thường dùng</Button>
        </div>
      )}
    </div>
  )
}
