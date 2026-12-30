import { isValidMockupId } from "../../../src/api/admin/mockups/proxy"
import {
  derivePrintArea,
  parsePrintConfig,
  toGarmentMeasurements,
} from "@tshirt-platform/shared"
import {
  COLORS,
  SIZES,
  COLLECTIONS,
  PRODUCTS,
  buildPrintConfig,
  buildVariants,
} from "../../../src/scripts/seed-data"

describe("Seed Data", () => {
  describe("COLORS", () => {
    it("has 10 colors", () => {
      expect(COLORS).toHaveLength(10)
    })

    it("includes required colors", () => {
      expect(COLORS).toContain("Trắng")
      expect(COLORS).toContain("Đen")
      expect(COLORS).toContain("Navy")
    })
  })

  describe("SIZES", () => {
    it("has 5 sizes in order", () => {
      expect(SIZES).toEqual(["S", "M", "L", "XL", "XXL"])
    })
  })

  describe("COLLECTIONS", () => {
    it("has 3 collections with correct handles", () => {
      expect(COLLECTIONS).toHaveLength(3)
      const handles = COLLECTIONS.map((c) => c.handle)
      expect(handles).toEqual(["tshirt", "polo", "hoodie"])
    })
  })

  describe("PRODUCTS", () => {
    it("has 4 products", () => {
      expect(PRODUCTS).toHaveLength(4)
    })

    it("each product has required fields", () => {
      for (const product of PRODUCTS) {
        expect(product.title).toBeTruthy()
        expect(product.handle).toBeTruthy()
        expect(product.description).toBeTruthy()
        expect(product.category).toBeTruthy()
        expect(product.collectionHandle).toBeTruthy()
        expect(product.weight).toBeGreaterThan(0)
        expect(product.priceVnd).toBeGreaterThan(0)
      }
    })

    it("each product maps to a valid collection", () => {
      const collectionHandles = COLLECTIONS.map((c) => c.handle)
      for (const product of PRODUCTS) {
        expect(collectionHandles).toContain(product.collectionHandle)
      }
    })

    it("has correct prices in VND", () => {
      const prices = PRODUCTS.map((p) => p.priceVnd)
      expect(prices).toEqual([199000, 249000, 299000, 399000])
    })
  })

  describe("buildVariants", () => {
    const product = PRODUCTS[0] // T-shirt Basic

    it("generates color × size variants", () => {
      const variants = buildVariants(product)
      expect(variants).toHaveLength(COLORS.length * SIZES.length)
    })

    it("generates correct SKU format", () => {
      const variants = buildVariants(product)
      const firstVariant = variants[0]
      expect(firstVariant.sku).toMatch(/^TSHIRT_BASIC-S-/)
    })

    it("sets VND prices on all variants", () => {
      const variants = buildVariants(product)
      for (const variant of variants) {
        expect(variant.prices).toEqual([
          { amount: 199000, currency_code: "vnd" },
        ])
      }
    })

    it("includes Size and Color options", () => {
      const variants = buildVariants(product)
      for (const variant of variants) {
        expect(variant.options).toHaveProperty("Size")
        expect(variant.options).toHaveProperty("Color")
        expect(SIZES).toContain(variant.options.Size)
        expect(COLORS).toContain(variant.options.Color)
      }
    })

    it("generates unique SKUs", () => {
      const variants = buildVariants(product)
      const skus = variants.map((v) => v.sku)
      expect(new Set(skus).size).toBe(skus.length)
    })

    it("generates unique titles", () => {
      const variants = buildVariants(product)
      const titles = variants.map((v) => v.title)
      expect(new Set(titles).size).toBe(titles.length)
    })
  })

  describe("buildPrintConfig", () => {
    it.each(PRODUCTS.map((p) => [p.handle, p] as const))(
      "%s gets a valid config whose print fits on both sides",
      (_handle, product) => {
        const config = buildPrintConfig(product)
        expect(parsePrintConfig(config)).not.toBeNull()
        expect(config.shirt_type).toBe(product.shirtType)

        const measurements = toGarmentMeasurements(config)
        for (const side of ["front", "back"] as const) {
          expect(() => derivePrintArea(measurements, side)).not.toThrow()
        }
      }
    )

    it("covers every colour the variants use", () => {
      const names = buildPrintConfig(PRODUCTS[0]).colors.map((c) => c.name)
      expect(names.sort()).toEqual([...COLORS].sort())
    })

    it("puts photos of people in T-shirts on T-shirts only", () => {
      for (const p of PRODUCTS) {
        const { mockups } = buildPrintConfig(p)
        if (p.shirtType !== "tshirt") expect(mockups).toBeUndefined()
        else for (const id of [...mockups!.front!, ...mockups!.back!]) expect(isValidMockupId(id)).toBe(true)
      }
    })

    it("gives each garment type its own collar depth", () => {
      const depth = (i: number) => buildPrintConfig(PRODUCTS[i]).neck_drop_front_cm
      const byType = PRODUCTS.map((p, i) => [p.shirtType, depth(i)])
      expect(new Set(byType.map(([, d]) => d)).size).toBe(3)
    })
  })
})
