const PAGE = `*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{font:13px/1.35 system-ui,"Segoe UI",Roboto,Arial,sans-serif;color:#111;margin:0;background:#fff}
main{width:190mm;max-width:100%;margin:0 auto}
@media screen{body{background:#ddd}main{background:#fff;padding:10mm;width:210mm;margin:5mm auto}}`

export const SHEET_CSS = `@page{size:A4;margin:10mm}
${PAGE}
header{display:flex;justify-content:space-between;align-items:baseline;gap:4mm;border-bottom:2px solid #111;padding-bottom:2mm}
h1{font-size:24px;margin:0}h2{font-size:18px;margin:5mm 0 2mm;break-after:avoid;overflow-wrap:anywhere}
.stop{background:#a8003f;color:#fff;font-size:24px;font-weight:700;text-align:center;padding:2mm;margin-top:3mm}
.take{border:1px solid #999;padding:2mm 3mm;margin-bottom:2mm;font-size:15px;break-inside:avoid}
table{border-collapse:collapse;width:100%}thead{display:table-header-group}tr{break-inside:avoid}
th,td{border:1px solid #999;padding:1.5mm 2mm;text-align:left;vertical-align:middle;overflow-wrap:break-word}th{background:#f1f1ec;white-space:nowrap}
.no{font-size:19px;font-weight:700;text-align:center;white-space:nowrap}.pics{white-space:nowrap}
.pics img{height:17mm;max-width:17mm;object-fit:contain}.tick{width:10mm}.look{color:#a8003f;font-weight:700;white-space:nowrap}`

export const TAG_CSS = `@page{size:A4;margin:10mm}
${PAGE}
main{display:grid;grid-template-columns:1fr 1fr;gap:0}
.tag{height:39mm;border:1px dashed #999;padding:3mm;display:flex;gap:3mm;align-items:center;break-inside:avoid;overflow:hidden}
.tag img{width:27mm;height:33mm;object-fit:contain;flex:none}.words{min-width:0;flex:1}
.top{display:flex;justify-content:space-between;align-items:baseline}.top b{font-size:26px;line-height:1}
.tag strong{display:block;font-size:17px;line-height:1.2;max-height:2.4em;overflow:hidden;overflow-wrap:anywhere}small{color:#444}`
