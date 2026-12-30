import { useState } from "react"
import { Button, FocusModal, Tabs } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { mockupsForColor } from "@tshirt-platform/shared"
import { changeMockup, type Mockup, type SampleArt } from "../../lib/api"
import { HintEditor } from "./HintEditor"
import { LightControls } from "./LightControls"
import { MeshEditor } from "./MeshEditor"
import { SamplePicture } from "./SamplePicture"
import { useMockupTask } from "./useMockupTask"

type Props = { mockup: Mockup; colors: GarmentColor[]; onChanged: (m: Mockup) => void; onClose: () => void }

const ARTS: [SampleArt, string][] = [["design", "Hình mẫu"], ["grid", "Lưới"], ["none", "Áo trơn"]]

/** Check and correct one mockup: the cut-out, then where the print lies, next to the finished picture */
export function MockupEditor({ mockup, colors, onChanged, onClose }: Props) {
  const task = useMockupTask(onChanged)
  // Only the colours customers will see on this photo
  const suited = colors.filter((c) => mockupsForColor([{ dark: true }, { dark: false }], c.hex)[0].dark === mockup.dark)
  const choices = suited.length > 0 ? suited : [{ name: mockup.dark ? "Đen" : "Trắng", hex: mockup.dark ? "#1A1A1A" : "#F4F4F0" }]
  const [hex, setHex] = useState(choices[0].hex)
  const [art, setArt] = useState<SampleArt>("design")

  async function approve() {
    if (await task.run(() => changeMockup(mockup.id, { checked: true }))) onClose()
  }

  return (
    <FocusModal open onOpenChange={(open) => !open && onClose()}>
      <FocusModal.Content>
        <FocusModal.Header>
          <Button size="small" isLoading={task.busy} onClick={() => void approve()}>Ảnh này dùng được</Button>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto p-6">
          <FocusModal.Title className="mb-1 text-lg font-medium">{mockup.name}</FocusModal.Title>
          <FocusModal.Description className="text-ui-fg-subtle mb-4 text-sm">
            {mockup.dark ? "Áo đen: dùng cho vải đen và các màu rất tối." : "Áo trắng: dùng cho vải trắng và mọi màu sáng."}
          </FocusModal.Description>
          {task.error && <p role="alert" className="text-ui-fg-error mb-4 text-sm">{task.error}</p>}
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Tabs defaultValue={mockup.can_split && !mockup.checked ? "cut" : "mesh"}>
              <Tabs.List className="mb-4">
                <Tabs.Trigger value="cut">1. Cắt áo</Tabs.Trigger>
                <Tabs.Trigger value="mesh">2. Đặt khổ in</Tabs.Trigger>
              </Tabs.List>
              <Tabs.Content value="cut"><HintEditor mockup={mockup} task={task} /></Tabs.Content>
              <Tabs.Content value="mesh"><MeshEditor mockup={mockup} hex={hex} task={task} /></Tabs.Content>
            </Tabs>

            <aside className="flex flex-col gap-y-3 lg:sticky lg:top-0">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Xem thử với">
                <span className="mr-auto font-medium">Khách sẽ thấy</span>
                {ARTS.map(([value, label]) => (
                  <Button key={value} size="small" variant={art === value ? "primary" : "secondary"} aria-pressed={art === value} onClick={() => setArt(value)}>
                    {label}
                  </Button>
                ))}
              </div>
              <SamplePicture mockup={mockup} hex={hex} art={art} width={900} fit />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Màu vải">
                {choices.map((c) => (
                  <button
                    key={c.name + c.hex}
                    type="button"
                    title={c.name}
                    aria-label={c.name}
                    aria-pressed={c.hex === hex}
                    onClick={() => setHex(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`size-8 rounded-full border ${c.hex === hex ? "ring-ui-border-interactive ring-2 ring-offset-2" : ""}`}
                  />
                ))}
              </div>
              <LightControls mockup={mockup} task={task} />
            </aside>
          </div>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  )
}
