/** Characters a database or a page cannot hold: control characters, and halves of an emoji */
const BROKEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]|\p{Surrogate}/u

export const hasBroken = (text: string): boolean => BROKEN.test(text)
