/**
 * One A4 page: the pictures take the height that the text leaves. A job with more to say runs on to a
 * second page, so the height is a minimum: with a fixed one the notes were printed over the pictures.
 * The heading is a table header because browsers repeat that on every page: loose sheets must not be mixed up
 */
export const WORK_ORDER_CSS = `
@page{size:A4;margin:10mm}
*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{font:13px/1.4 system-ui,"Segoe UI",Roboto,Arial,sans-serif;color:#111;margin:0;background:#fff}
main{width:189mm;max-width:100%;margin:0 auto;display:table;table-layout:fixed}
.head{display:table-header-group;break-inside:avoid}.rest{display:table-row-group}
.body{min-height:262mm;display:flex;flex-direction:column;gap:3mm}
h1{font-size:22px;margin:0}h2{font-size:14px;margin:0 0 1mm}
header{display:flex;justify-content:space-between;align-items:baseline;gap:4mm;border-bottom:2px solid #111;padding-bottom:2mm;margin-bottom:3mm}
.stop{background:#a8003f;color:#fff;font-size:24px;font-weight:700;text-align:center;padding:2mm;margin-bottom:3mm}
.facts{display:grid;grid-template-columns:1.9fr 1.5fr 1.1fr .9fr 1.2fr;border:1px solid #999}
.fact{padding:1.5mm 3mm;border-left:1px solid #999;overflow-wrap:anywhere}.fact:first-child{border-left:0}
.fact span{display:block;color:#555;font-size:12px}.fact strong{font-size:19px;line-height:1.2}
.fact small{display:block;font-size:12px;font-weight:400}
.sw{display:inline-block;width:.85em;height:.85em;border:1px solid #777;margin-right:.35em;vertical-align:-.08em}
.wearer{font-size:19px;border:1px solid #999;padding:1.5mm 3mm;overflow-wrap:anywhere}
.warn{background:#fff1c9;border:2px solid #d99a00;padding:2mm 3mm}.warn ul{margin:0;padding-left:5mm}
table{border-collapse:collapse;width:100%}
th,td{border:1px solid #999;padding:1.5mm 3mm;text-align:left;vertical-align:top}th{width:30mm;background:#f1f1ec}
.big{font-size:19px;margin-right:2mm}.mirror{font-weight:700;color:#a8003f}
.files{display:flex;flex-wrap:wrap;gap:0 5mm}.file{font-size:12px;white-space:nowrap}
code{font:12px ui-monospace,Consolas,monospace}
.pictures{flex:1 0 75mm;max-height:135mm;display:flex;gap:4mm}
figure{flex:1 1 0;min-width:0;margin:0;border:1px solid #999;padding:2mm;display:flex;flex-direction:column}
figure svg,figure img{flex:1 1 0;min-height:0;width:100%;object-fit:contain}
figcaption{text-align:center;font-size:12px;color:#444;padding-top:1mm}
.drawing{flex-grow:1.35}
header,.facts,tr,li,.pictures,figure{break-inside:avoid}h2{break-after:avoid}
.notes p{orphans:3;widows:3;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
@media screen{body{background:#ddd}main{background:#fff;padding:10mm;width:210mm;margin:5mm auto}.pictures{flex-basis:110mm}}
`
