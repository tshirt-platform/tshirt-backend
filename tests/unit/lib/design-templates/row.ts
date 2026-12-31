import type { DesignTemplateRow } from "../../../../src/modules/design-template/service"

/** A lettering template as the database gives it */
export const row = (more: Partial<DesignTemplateRow> = {}): DesignTemplateRow =>
  ({
    id: "dtpl_1",
    name: "Áo đội",
    kind: "text",
    lines: [{ text: "12A", font: "Áp phích", color: "ink", width: 400, y: 300 }],
    picture_key: null,
    picture_width: null,
    picture_height: null,
    thumb_key: "starter/team-thumb.webp",
    cloth: "Đỏ",
    rank: 0,
    is_visible: true,
    product_types: [],
    product_ids: [],
    ...more,
  }) as DesignTemplateRow
