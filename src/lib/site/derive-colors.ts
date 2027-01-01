// This file is the same in tshirt-store and tshirt-backend (src/lib/site), so that the admin warns about, and shows,
// what the store will do. Change both, and the hash in derive-colors.json next to each one's tests

/** The five colours a shop chooses */
export interface ChosenColors {
  ink: string
  accent: string
  leaf: string
  sun: string
  background: string
}

/** What WCAG asks of ordinary text */
export const READABLE = 4.5
const CARDS = "#ffffff"

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** From 1 (the same) to 21 (black on white) */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** `share` of `into` in `color` */
export const mix = (color: string, into: string, share: number): string =>
  `#${[1, 3, 5].map((at) => Math.round(parseInt(color.slice(at, at + 2), 16) * (1 - share) + parseInt(into.slice(at, at + 2), 16) * share).toString(16).padStart(2, "0")).join("")}`

const readsOn = (words: string, ...grounds: string[]): boolean => grounds.every((ground) => contrast(words, ground) >= READABLE)
const better = (ground: string, a: string, b: string): string => (contrast(b, ground) > contrast(a, ground) ? b : a)

/** The first of these that can be read on the ground, else a near black or white. Pure black reads where near black does not quite */
export function wordsOn(ground: string, ...wanted: string[]): string {
  const soft = better(ground, "#111111", "#ffffff")
  return wanted.find((color) => readsOn(color, ground)) ?? (readsOn(soft, ground) ? soft : better(ground, "#000000", "#ffffff"))
}

/** As much of `into` in `color` as leaves it readable on all the grounds */
function softened(color: string, into: string, share: number, grounds: string[]): string {
  for (let s = share; s > 0.01; s -= 0.05) {
    const soft = mix(color, into, s)
    if (readsOn(soft, ...grounds)) return soft
  }
  return color
}

/** The colour, moved towards the ink until it can be read on all the grounds */
function strengthened(color: string, ink: string, grounds: string[]): string {
  for (let s = 0; s < 1; s += 0.1) {
    const strong = mix(color, ink, s)
    if (readsOn(strong, ...grounds)) return strong
  }
  return ink
}

/**
 * All the colours of the site. The ink comes first and everything words of ink stand on is worked out from it, so that
 * a ground in the middle, where both a light and a dark site would do, gets one of them and not half of each.
 */
export function deriveColors(chosen: ChosenColors) {
  const { accent, leaf, sun, background } = chosen
  // Words that cannot be read on the page are nobody's brand
  const ink = wordsOn(background, chosen.ink)
  const dark = luminance(ink) > luminance(background)
  /** A little of a colour over a ground, or if that hides the ink, a little of what the ink is not */
  const tinted = (ground: string, color: string, share: number): string => {
    const tint = mix(ground, color, share)
    return readsOn(ink, tint) ? tint : mix(ground, dark ? "#000000" : "#ffffff", share)
  }
  /** What cards are made of; words on ink have this colour too */
  const paper = dark ? tinted(background, "#ffffff", 0.08) : CARDS
  const stage = tinted(background, ink, 0.1)
  const soft = tinted(background, ink, 0.07)
  const grounds = [background, paper, stage, soft]
  const on = (color: string): string => wordsOn(color, ink, paper)
  return {
    dark,
    ink,
    accent,
    leaf,
    sun,
    background,
    paper,
    /** A pressed or pointed-at button of ink */
    deep: dark ? "#ffffff" : "#000000",
    ink2: softened(ink, background, 0.3, grounds),
    line: mix(ink, background, 0.72),
    stage,
    soft,
    /** Handles and focus rings, and words on cards and the page */
    select: strengthened(accent, ink, [background, paper]),
    danger: strengthened(dark ? "#ff8f86" : "#b3170f", ink, grounds),
    /** Lines and words on a light shirt, which stays light on a dark site */
    shade: dark ? (contrast(background, "#ffffff") >= 7 ? background : "#111111") : ink,
    onAccent: on(accent),
    /** The second pass of ink behind the poster's words */
    echo: contrast(on(accent), sun) >= 2 ? sun : ink,
    onLeaf: on(leaf),
    onSun: on(sun),
    /** Marked parts of a card */
    leafSoft: tinted(paper, leaf, 0.25),
    sunSoft: tinted(paper, sun, 0.4),
  }
}
export type DerivedColors = ReturnType<typeof deriveColors>

/** Every pair of words and ground the site has, as [words, ground] */
export const readingPairs = (): [keyof DerivedColors, keyof DerivedColors][] => {
  const grounds = ["background", "paper", "stage", "soft"] as const
  const words = ["ink", "ink2", "danger"] as const
  return [
    ...words.flatMap((w) => grounds.map((g): [keyof DerivedColors, keyof DerivedColors] => [w, g])),
    ["select", "background"],
    ["select", "paper"],
    ["paper", "ink"],
    ["paper", "ink2"],
    ["paper", "danger"],
    ["paper", "deep"],
    ["onAccent", "accent"],
    ["onLeaf", "leaf"],
    ["onSun", "sun"],
    ["ink", "leafSoft"],
    ["ink", "sunSoft"],
  ]
}
