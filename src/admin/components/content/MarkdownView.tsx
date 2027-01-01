import type { ReactNode } from "react"
import { adminPicture } from "../../../lib/site/file-names"
import { parseMarkdown, type Block } from "../../../lib/site/markdown/blocks"
import type { Inline } from "../../../lib/site/markdown/inline"

const TAG = { strong: "strong", em: "em", strike: "s" } as const

const Words = ({ nodes }: { nodes: Inline[] }): ReactNode =>
  nodes.map((node, i) => {
    switch (node.type) {
      case "text":
        return node.text
      case "break":
        return <br key={i} />
      case "code":
        return <code key={i} className="bg-ui-bg-component rounded px-1">{node.text}</code>
      case "image":
        return <img key={i} src={adminPicture(node.src) ?? undefined} alt={node.alt} className="my-2 max-h-96 max-w-full rounded border" />
      case "link":
        return <a key={i} href={node.href} title={node.href} target="_blank" rel="noreferrer noopener" onClick={(e) => node.href.startsWith("/") && e.preventDefault()} className="text-ui-fg-interactive break-words underline"><Words nodes={node.children} /></a>
      default: {
        const Tag = TAG[node.type]
        return <Tag key={i}><Words nodes={node.children} /></Tag>
      }
    }
  })

const SIZE = ["text-xl", "text-lg", "text-base"]

function Part({ block }: { block: Block }): ReactNode {
  switch (block.type) {
    case "heading":
      return <p role="heading" aria-level={Math.min(6, block.level + 2)} className={`mt-3 font-semibold ${SIZE[Math.min(block.level, 3) - 1]}`}><Words nodes={block.children} /></p>
    case "paragraph":
      return <p className="break-words"><Words nodes={block.children} /></p>
    case "rule":
      return <hr className="my-2" />
    case "code":
      return <pre className="bg-ui-bg-component overflow-x-auto rounded p-3 text-sm">{block.text}</pre>
    case "quote":
      return <blockquote className="border-ui-border-strong border-l-4 pl-3"><Blocks blocks={block.children} /></blockquote>
    case "list": {
      const List = block.ordered ? "ol" : "ul"
      return (
        <List start={block.ordered ? block.start : undefined} className={`flex flex-col gap-y-1 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}>
          {block.items.map((item, i) => <li key={i}><Blocks blocks={item} /></li>)}
        </List>
      )
    }
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b">{block.head.map((cell, i) => <th key={i} className="px-2 py-1.5"><Words nodes={cell} /></th>)}</tr></thead>
            <tbody>{block.rows.map((row, i) => <tr key={i} className="border-b last:border-b-0">{row.map((cell, n) => <td key={n} className="px-2 py-1.5 align-top"><Words nodes={cell} /></td>)}{row.length < block.head.length && <td colSpan={block.head.length - row.length} />}</tr>)}</tbody>
          </table>
        </div>
      )
  }
}

const Blocks = ({ blocks }: { blocks: Block[] }) => <div className="flex flex-col gap-y-2">{blocks.map((block, i) => <Part key={i} block={block} />)}</div>

/** What a text will look like: the store's own reading of it, in the admin's type. Nothing written in it can run */
export const MarkdownView = ({ source }: { source: string }) => <Blocks blocks={parseMarkdown(source)} />
