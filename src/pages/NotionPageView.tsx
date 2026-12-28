import { useEffect, useState, useMemo, useRef, type ReactNode } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { useToast } from "../ToastContext";
import { useNotionPages } from "../hooks/useNotionPages";
import { inferBuildingForNotionPage } from "../notionBuilding";
import { CATEGORY_INFO } from "../scene/cityBuilders";
import { getSectionForCategory } from "../scene/cityGrid";
import { SIZE_SCORE, SIZE_CO2 } from "../constants";
import { formatTime } from "../utils";
import BuildingCustomizer from "../components/BuildingCustomizer";
import type { BuiltTask, NotionBlock, NotionRichText } from "../types";

const QUICK_EMOJIS = [
  "📄", "📝", "✅", "🚀", "💡", "📚", "🎯", "🏢",
  "🎨", "⚡", "🌱", "👋", "🔥", "⭐", "📌", "🛠️",
];

const BLOCK_TYPE_OPTIONS: Array<{ type: string; label: string; badge: string }> = [
  { type: "paragraph", label: "Text", badge: "T" },
  { type: "heading_1", label: "Heading 1", badge: "H1" },
  { type: "heading_2", label: "Heading 2", badge: "H2" },
  { type: "heading_3", label: "Heading 3", badge: "H3" },
  { type: "to_do", label: "To-do", badge: "☑" },
  { type: "bulleted_list_item", label: "Bullet", badge: "•" },
  { type: "numbered_list_item", label: "Numbered", badge: "1." },
  { type: "toggle", label: "Toggle", badge: "▸" },
  { type: "quote", label: "Quote", badge: "❝" },
  { type: "callout", label: "Callout", badge: "💡" },
  { type: "code", label: "Code", badge: "</>" },
];

const EDITABLE_TEXT_TYPES = new Set(BLOCK_TYPE_OPTIONS.map((o) => o.type));

function getSafeUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === "http:" || u.protocol === "https:" || u.protocol === "mailto:") {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getYouTubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
    }
    if (u.hostname === "youtu.be") {
      const id = u.pathname.replace(/^\//, "");
      if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
    }
  } catch {
    return null;
  }
  return null;
}

function colorClass(color?: string): string {
  if (!color || color === "default") return "";
  return `nc-${color.replace(/_/g, "-")}`;
}

function plainTextOf(richText?: NotionRichText[]): string {
  if (!richText || richText.length === 0) return "";
  return richText.map((r) => r.plain_text).join("");
}

function makeRichText(text: string): NotionRichText[] {
  return text ? [{ plain_text: text }] : [];
}

function collectRecapItems(blocks: NotionBlock[]): Array<{ id: string; text: string; month: string; week: string }> {
  const items: Array<{ id: string; text: string; month: string; week: string }> = [];
  let month = "Monthly Recap";
  let week = "Weekly Recap";
  const monthNames = /(month|january|february|march|april|may|june|july|august|september|october|november|december)/i;
  const weekNames = /^(week\b|w(?:eek)?[\s_-]*\d|\bweek\s+\d)/i;

  const walk = (nodes: NotionBlock[]) => {
    for (const block of nodes) {
      const text = plainTextOf(block.richText).trim();
      if (block.type === "heading_1" || block.type === "heading_2" || block.type === "heading_3") {
        if (text && block.type === "heading_1" && monthNames.test(text)) month = text;
        else if (text && weekNames.test(text)) week = text;
        else if (text && block.type === "heading_1") month = text;
        else if (text && block.type === "heading_2") week = text;
      } else if (["to_do", "bulleted_list_item", "numbered_list_item"].includes(block.type) && text) {
        items.push({ id: block.id, text, month, week });
      }
      if (block.children?.length) walk(block.children);
    }
  };

  walk(blocks);
  return items;
}

function createLocalBlock(type: string, initialText = ""): NotionBlock {
  const id = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const base: NotionBlock = {
    id,
    type,
    isLocal: true,
  };
  if (type === "divider") return base;
  base.richText = makeRichText(initialText);
  if (type === "to_do") base.checked = false;
  if (type === "callout") {
    base.icon = "💡";
    base.iconType = "emoji";
  }
  if (type === "code") base.language = "plain text";
  if (type === "toggle") base.children = [];
  return base;
}

// Recursive immutable helpers for block tree edits
function updateBlockInTree(
  blocks: NotionBlock[],
  targetId: string,
  updater: (b: NotionBlock) => NotionBlock,
): NotionBlock[] {
  return blocks.map((b) => {
    if (b.id === targetId) return updater(b);
    if (b.children && b.children.length > 0) {
      const nextChildren = updateBlockInTree(b.children, targetId, updater);
      if (nextChildren !== b.children) return { ...b, children: nextChildren };
    }
    return b;
  });
}

function deleteBlockInTree(blocks: NotionBlock[], targetId: string): NotionBlock[] {
  const out: NotionBlock[] = [];
  for (const b of blocks) {
    if (b.id === targetId) continue;
    if (b.children && b.children.length > 0) {
      out.push({ ...b, children: deleteBlockInTree(b.children, targetId) });
    } else {
      out.push(b);
    }
  }
  return out;
}

function insertAfterBlockInTree(
  blocks: NotionBlock[],
  afterId: string,
  newBlock: NotionBlock,
): NotionBlock[] {
  const out: NotionBlock[] = [];
  for (const b of blocks) {
    if (b.id === afterId) {
      out.push(b, newBlock);
    } else if (b.children && b.children.length > 0) {
      out.push({ ...b, children: insertAfterBlockInTree(b.children, afterId, newBlock) });
    } else {
      out.push(b);
    }
  }
  return out;
}

function moveBlockInTree(
  blocks: NotionBlock[],
  targetId: string,
  direction: -1 | 1,
): NotionBlock[] {
  const idx = blocks.findIndex((b) => b.id === targetId);
  if (idx >= 0) {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= blocks.length) return blocks;
    const copy = [...blocks];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    return copy;
  }
  return blocks.map((b) =>
    b.children && b.children.length > 0
      ? { ...b, children: moveBlockInTree(b.children, targetId, direction) }
      : b,
  );
}

interface BlockEditContext {
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  openMenuBlockId: string | null;
  setOpenMenuBlockId: (id: string | null) => void;
  onChangeBlockText: (id: string, text: string) => void;
  onToggleTodo: (id: string) => void;
  onChangeBlockType: (id: string, nextType: string) => void;
  onChangeCodeLang: (id: string, lang: string) => void;
  onInsertAfter: (id: string, type?: string) => void;
  onMoveBlock: (id: string, dir: -1 | 1) => void;
  onDeleteBlock: (id: string) => void;
  onOpenSubpage: (id: string) => void;
  allHeadings: Array<{ id: string; level: number; text: string }>;
  builtByNotionId: Map<string, BuiltTask>;
  onBuildTodoBlock: (block: NotionBlock) => void;
  onViewBuilding: (builtId: string) => void;
}

function RichText({ items }: { items?: NotionRichText[] }) {
  if (!items || items.length === 0) return null;

  return (
    <>
      {items.map((item, idx) => {
        const ann = item.annotations;
        let content: ReactNode = item.plain_text;

        if (ann?.code) {
          content = <code className="npage-inline-code">{content}</code>;
        }
        if (ann?.bold) content = <strong>{content}</strong>;
        if (ann?.italic) content = <em>{content}</em>;
        if (ann?.underline) content = <u>{content}</u>;
        if (ann?.strikethrough) content = <s>{content}</s>;

        const cls = colorClass(ann?.color);
        if (cls) {
          content = <span className={cls}>{content}</span>;
        }

        const safeHref = getSafeUrl(item.href);
        if (safeHref) {
          content = (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="npage-link"
              onClick={(e) => e.stopPropagation()}
            >
              {content}
            </a>
          );
        }

        return <span key={idx}>{content}</span>;
      })}
    </>
  );
}

function AutoGrowText({
  value,
  placeholder,
  className,
  multilineEnter,
  onChange,
  onBlur,
  onEnterNew,
}: {
  value: string;
  placeholder?: string;
  className?: string;
  multilineEnter?: boolean;
  onChange: (next: string) => void;
  onBlur: () => void;
  onEnterNew?: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, []);

  return (
    <textarea
      ref={ref}
      dir="auto"
      className={`npage-inline-editor ${className || ""}`}
      value={value}
      placeholder={placeholder || "Type something..."}
      rows={1}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onBlur();
        } else if (e.key === "Enter" && !e.shiftKey && !multilineEnter && onEnterNew) {
          e.preventDefault();
          onEnterNew();
        }
      }}
    />
  );
}

function EditableTextSpan({
  block,
  ctx,
  className,
  placeholder,
  multilineEnter,
}: {
  block: NotionBlock;
  ctx: BlockEditContext;
  className?: string;
  placeholder?: string;
  multilineEnter?: boolean;
}) {
  const isEditing = ctx.editingId === block.id;
  const raw = plainTextOf(block.richText);

  if (isEditing) {
    return (
      <AutoGrowText
        value={raw}
        placeholder={placeholder}
        className={className}
        multilineEnter={multilineEnter}
        onChange={(next) => ctx.onChangeBlockText(block.id, next)}
        onBlur={() => ctx.setEditingId(null)}
        onEnterNew={() => {
          const nextType =
            block.type === "to_do" ||
            block.type === "bulleted_list_item" ||
            block.type === "numbered_list_item"
              ? block.type
              : "paragraph";
          ctx.onInsertAfter(block.id, nextType);
        }}
      />
    );
  }

  return (
    <span
      className={`npage-editable-hit ${className || ""}${raw ? "" : " is-placeholder"}`}
      dir="auto"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) return;
        ctx.setEditingId(block.id);
      }}
      title="Click to edit"
    >
      {raw ? <RichText items={block.richText} /> : (placeholder || "Click to write...")}
    </span>
  );
}

function BlockHoverTools({ block, ctx }: { block: NotionBlock; ctx: BlockEditContext }) {
  const canConvert = EDITABLE_TEXT_TYPES.has(block.type);
  const isMenuOpen = ctx.openMenuBlockId === block.id;
  const currentOpt = BLOCK_TYPE_OPTIONS.find((o) => o.type === block.type) || BLOCK_TYPE_OPTIONS[0];

  return (
    <div className={`npage-block-tools${isMenuOpen ? " menu-open" : ""}`} onClick={(e) => e.stopPropagation()}>
      {canConvert && (
        <div className="npage-type-dd">
          <button
            type="button"
            className={`npage-block-type-trigger${isMenuOpen ? " active" : ""}`}
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            aria-label={`Block type: ${currentOpt.label}`}
            title="Change block type"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => ctx.setOpenMenuBlockId(isMenuOpen ? null : block.id)}
          >
            <span>{currentOpt.label}</span>
            <svg
              className={`npage-dd-caret${isMenuOpen ? " open" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {isMenuOpen && (
            <div className="npage-type-menu glass" role="menu" aria-label="Convert block type">
              {BLOCK_TYPE_OPTIONS.map((opt) => {
                const isSelected = opt.type === block.type;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    className={`npage-type-option${isSelected ? " active" : ""}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      ctx.onChangeBlockType(block.id, opt.type);
                      ctx.setOpenMenuBlockId(null);
                    }}
                  >
                    <span className="npage-type-badge">{opt.badge}</span>
                    <span className="npage-type-label">{opt.label}</span>
                    {isSelected && <span className="npage-type-check">✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      <button
        type="button"
        className="npage-tool-btn"
        onClick={() => {
          ctx.setOpenMenuBlockId(null);
          ctx.onInsertAfter(block.id, "paragraph");
        }}
        title="Add block below"
      >
        +
      </button>
      <button
        type="button"
        className="npage-tool-btn"
        onClick={() => {
          ctx.setOpenMenuBlockId(null);
          ctx.onMoveBlock(block.id, -1);
        }}
        title="Move up"
      >
        ↑
      </button>
      <button
        type="button"
        className="npage-tool-btn"
        onClick={() => {
          ctx.setOpenMenuBlockId(null);
          ctx.onMoveBlock(block.id, 1);
        }}
        title="Move down"
      >
        ↓
      </button>
      <button
        type="button"
        className="npage-tool-btn danger"
        onClick={() => {
          ctx.setOpenMenuBlockId(null);
          ctx.onDeleteBlock(block.id);
        }}
        title="Delete block"
      >
        ×
      </button>
    </div>
  );
}

function CodeBlock({ block, ctx }: { block: NotionBlock; ctx: BlockEditContext }) {
  const [copied, setCopied] = useState(false);
  const rawCode = plainTextOf(block.richText);
  const isEditing = ctx.editingId === block.id;

  function handleCopy() {
    navigator.clipboard
      ?.writeText(rawCode)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => { /* ignore */ });
  }

  return (
    <div className="npage-code-wrap">
      <div className="npage-code-head">
        <input
          className="npage-code-lang-input"
          value={block.language || "plain text"}
          onChange={(e) => ctx.onChangeCodeLang(block.id, e.target.value)}
          aria-label="Code language"
        />
        <div className="npage-code-head-btns">
          <button
            type="button"
            className="npage-code-copy"
            onClick={() => ctx.setEditingId(isEditing ? null : block.id)}
          >
            {isEditing ? "Done" : "Edit"}
          </button>
          <button type="button" className="npage-code-copy" onClick={handleCopy}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      {isEditing ? (
        <div className="npage-code-edit-wrap">
          <AutoGrowText
            value={rawCode}
            placeholder="Write code..."
            className="npage-code-textarea"
            multilineEnter
            onChange={(next) => ctx.onChangeBlockText(block.id, next)}
            onBlur={() => ctx.setEditingId(null)}
          />
        </div>
      ) : (
        <pre className="npage-code-pre" onClick={() => ctx.setEditingId(block.id)} title="Click to edit code">
          <code>{rawCode || "// Click to edit code..."}</code>
        </pre>
      )}
      {block.caption && block.caption.length > 0 && (
        <div className="npage-caption">
          <RichText items={block.caption} />
        </div>
      )}
    </div>
  );
}

function ToggleBlock({
  block,
  headingTag,
  ctx,
}: {
  block: NotionBlock;
  headingTag?: "h1" | "h2" | "h3";
  ctx: BlockEditContext;
}) {
  const [open, setOpen] = useState(true);

  const label = (
    <EditableTextSpan
      block={block}
      ctx={ctx}
      className="npage-toggle-text"
      placeholder="Toggle heading..."
    />
  );

  return (
    <div className={`npage-toggle ${colorClass(block.color)}`}>
      <div className="npage-toggle-head">
        <button
          type="button"
          className="npage-toggle-caret"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title={open ? "Collapse toggle" : "Expand toggle"}
        >
          <svg
            className={`npage-toggle-arrow${open ? " open" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
        <div className="npage-toggle-label-wrap">
          {headingTag === "h1" ? (
            <h1 className="npage-h1 inline">{label}</h1>
          ) : headingTag === "h2" ? (
            <h2 className="npage-h2 inline">{label}</h2>
          ) : headingTag === "h3" ? (
            <h3 className="npage-h3 inline">{label}</h3>
          ) : (
            label
          )}
        </div>
      </div>
      {open && block.children && block.children.length > 0 && (
        <div className="npage-toggle-body">
          <NotionBlockList blocks={block.children} ctx={ctx} />
        </div>
      )}
    </div>
  );
}

function NotionBlockNode({ block, ctx }: { block: NotionBlock; ctx: BlockEditContext }) {
  const cls = colorClass(block.color);
  const isEditing = ctx.editingId === block.id;
  const isMenuOpen = ctx.openMenuBlockId === block.id;

  const wrapEditable = (inner: ReactNode) => (
    <div className={`npage-block-row${isEditing ? " is-editing" : ""}${isMenuOpen ? " menu-open" : ""}`}>
      <div className="npage-block-main">{inner}</div>
      <BlockHoverTools block={block} ctx={ctx} />
    </div>
  );

  switch (block.type) {
    case "paragraph":
      return wrapEditable(
        <div className={`npage-p-wrap ${cls}`}>
          <p className="npage-p">
            <EditableTextSpan block={block} ctx={ctx} placeholder="Type text..." />
          </p>
          {block.children && block.children.length > 0 && (
            <div className="npage-nested">
              <NotionBlockList blocks={block.children} ctx={ctx} />
            </div>
          )}
        </div>,
      );

    case "heading_1":
      return wrapEditable(
        block.children && block.children.length > 0 ? (
          <ToggleBlock block={block} headingTag="h1" ctx={ctx} />
        ) : (
          <h1 id={`b-${block.id}`} className={`npage-h1 ${cls}`}>
            <EditableTextSpan block={block} ctx={ctx} placeholder="Heading 1" />
          </h1>
        ),
      );

    case "heading_2":
      return wrapEditable(
        block.children && block.children.length > 0 ? (
          <ToggleBlock block={block} headingTag="h2" ctx={ctx} />
        ) : (
          <h2 id={`b-${block.id}`} className={`npage-h2 ${cls}`}>
            <EditableTextSpan block={block} ctx={ctx} placeholder="Heading 2" />
          </h2>
        ),
      );

    case "heading_3":
      return wrapEditable(
        block.children && block.children.length > 0 ? (
          <ToggleBlock block={block} headingTag="h3" ctx={ctx} />
        ) : (
          <h3 id={`b-${block.id}`} className={`npage-h3 ${cls}`}>
            <EditableTextSpan block={block} ctx={ctx} placeholder="Heading 3" />
          </h3>
        ),
      );

    case "to_do": {
      const todoBuilding = ctx.builtByNotionId.get(block.id);
      const todoPlain = plainTextOf(block.richText).trim();
      return wrapEditable(
        <div className={`npage-todo ${cls}`}>
          <div className="npage-todo-row">
            <button
              type="button"
              className={`npage-checkbox${block.checked ? " checked" : ""}`}
              onClick={() => ctx.onToggleTodo(block.id)}
              aria-label={block.checked ? "Mark to-do incomplete" : "Mark to-do complete"}
              title={block.checked ? "Mark incomplete" : "Mark complete"}
            >
              {block.checked ? "✓" : ""}
            </button>
            <span className={`npage-todo-text${block.checked ? " done" : ""}`}>
              <EditableTextSpan block={block} ctx={ctx} placeholder="To-do item..." />
            </span>
            {todoPlain &&
              (todoBuilding ? (
                <button
                  type="button"
                  className="npage-todo-bldg-btn built"
                  onClick={() => ctx.onViewBuilding(todoBuilding.id)}
                  title="Jump to this task's 3D building in the city"
                >
                  {CATEGORY_INFO[todoBuilding.category || "office"]?.icon || "🏢"} View 3D ↗
                </button>
              ) : (
                <button
                  type="button"
                  className="npage-todo-bldg-btn"
                  onClick={() => ctx.onBuildTodoBlock(block)}
                  title="Add this to-do item as a 3D building"
                >
                  + Build 3D
                </button>
              ))}
          </div>
          {block.children && block.children.length > 0 && (
            <div className="npage-nested">
              <NotionBlockList blocks={block.children} ctx={ctx} />
            </div>
          )}
        </div>,
      );
    }

    case "toggle":
      return wrapEditable(<ToggleBlock block={block} ctx={ctx} />);

    case "quote":
      return wrapEditable(
        <blockquote className={`npage-quote ${cls}`}>
          <div>
            <EditableTextSpan block={block} ctx={ctx} placeholder="Quote..." />
          </div>
          {block.children && block.children.length > 0 && (
            <div className="npage-nested">
              <NotionBlockList blocks={block.children} ctx={ctx} />
            </div>
          )}
        </blockquote>,
      );

    case "callout":
      return wrapEditable(
        <div className={`npage-callout ${cls}`}>
          <div className="npage-callout-icon">
            {block.iconType === "image" && block.icon ? (
              <img src={block.icon} alt="" />
            ) : (
              <span>{block.icon || "💡"}</span>
            )}
          </div>
          <div className="npage-callout-content">
            <div>
              <EditableTextSpan block={block} ctx={ctx} placeholder="Callout note..." />
            </div>
            {block.children && block.children.length > 0 && (
              <div className="npage-callout-children">
                <NotionBlockList blocks={block.children} ctx={ctx} />
              </div>
            )}
          </div>
        </div>,
      );

    case "code":
      return wrapEditable(<CodeBlock block={block} ctx={ctx} />);

    case "divider":
      return wrapEditable(<hr className="npage-divider" />);

    case "image": {
      const safeUrl = getSafeUrl(block.url);
      if (!safeUrl) return null;
      return wrapEditable(
        <figure className="npage-figure">
          <img src={safeUrl} alt={plainTextOf(block.caption)} loading="lazy" />
          {block.caption && block.caption.length > 0 && (
            <figcaption className="npage-caption">
              <RichText items={block.caption} />
            </figcaption>
          )}
        </figure>,
      );
    }

    case "video": {
      const safeUrl = getSafeUrl(block.url);
      if (!safeUrl) return null;
      const yt = getYouTubeEmbed(safeUrl);
      return wrapEditable(
        <figure className="npage-figure">
          {yt ? (
            <div className="npage-embed-frame">
              <iframe
                src={yt}
                title="Embedded video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <video className="npage-video" src={safeUrl} controls />
          )}
          {block.caption && block.caption.length > 0 && (
            <figcaption className="npage-caption">
              <RichText items={block.caption} />
            </figcaption>
          )}
        </figure>,
      );
    }

    case "audio": {
      const safeUrl = getSafeUrl(block.url);
      if (!safeUrl) return null;
      return wrapEditable(
        <div className="npage-media-box">
          <audio src={safeUrl} controls style={{ width: "100%" }} />
          {block.caption && block.caption.length > 0 && (
            <div className="npage-caption">
              <RichText items={block.caption} />
            </div>
          )}
        </div>,
      );
    }

    case "file":
    case "pdf": {
      const safeUrl = getSafeUrl(block.url);
      if (!safeUrl) return null;
      return wrapEditable(
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="npage-bookmark"
        >
          <span className="npage-bookmark-icon">{block.type === "pdf" ? "📄" : "📎"}</span>
          <div className="npage-bookmark-meta">
            <strong>{block.title || (block.type === "pdf" ? "PDF Document" : "Attachment")}</strong>
            <span>{safeUrl}</span>
          </div>
          <span className="npage-bookmark-ext">↗</span>
        </a>,
      );
    }

    case "bookmark":
    case "embed":
    case "link_preview": {
      const safeUrl = getSafeUrl(block.url);
      if (!safeUrl) return null;
      let host = safeUrl;
      try {
        host = new URL(safeUrl).hostname.replace(/^www\./, "");
      } catch { /* ignore */ }
      return wrapEditable(
        <div className="npage-bookmark-wrap">
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="npage-bookmark"
          >
            <span className="npage-bookmark-icon">🔗</span>
            <div className="npage-bookmark-meta">
              <strong>{host}</strong>
              <span>{safeUrl}</span>
            </div>
            <span className="npage-bookmark-ext">↗</span>
          </a>
          {block.caption && block.caption.length > 0 && (
            <div className="npage-caption">
              <RichText items={block.caption} />
            </div>
          )}
        </div>,
      );
    }

    case "equation":
      return wrapEditable(
        <div className="npage-equation">
          <code>{block.expression}</code>
        </div>,
      );

    case "table": {
      const rows = (block.children || []).filter((c) => c.type === "table_row");
      if (rows.length === 0) return null;
      return wrapEditable(
        <div className="npage-table-wrap">
          <table className="npage-table">
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={row.id}>
                  {(row.cells || []).map((cell, cIdx) => {
                    const isHeader =
                      (block.hasColumnHeader && rIdx === 0) ||
                      (block.hasRowHeader && cIdx === 0);
                    return isHeader ? (
                      <th key={cIdx}>
                        <RichText items={cell} />
                      </th>
                    ) : (
                      <td key={cIdx}>
                        <RichText items={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    }

    case "column_list": {
      const cols = (block.children || []).filter((c) => c.type === "column");
      if (cols.length === 0) return null;
      return (
        <div
          className="npage-columns"
          style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
        >
          {cols.map((col) => (
            <div key={col.id} className="npage-column">
              {col.children && col.children.length > 0 && (
                <NotionBlockList blocks={col.children} ctx={ctx} />
              )}
            </div>
          ))}
        </div>
      );
    }

    case "synced_block":
      if (!block.children || block.children.length === 0) return null;
      return (
        <div className="npage-synced">
          <NotionBlockList blocks={block.children} ctx={ctx} />
        </div>
      );

    case "child_page":
      return (
        <button
          type="button"
          className="npage-subpage-card"
          onClick={() => ctx.onOpenSubpage(block.id)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <span>{block.title || "Untitled"}</span>
          <span className="npage-subpage-open">Open page →</span>
        </button>
      );

    case "link_to_page":
      if (!block.url) return null;
      return (
        <button
          type="button"
          className="npage-subpage-card"
          onClick={() => ctx.onOpenSubpage(block.url!)}
        >
          <span>↗</span>
          <span>{block.title || "Linked page"}</span>
          <span className="npage-subpage-open">Open →</span>
        </button>
      );

    case "child_database": {
      const db = block.database;
      return (
        <div className="npage-db-card">
          <div className="npage-db-head">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            <h4>{db?.title || block.title || "Database"}</h4>
            {db && <span className="badge">{db.rows.length} rows</span>}
          </div>
          {db && db.columns.length > 0 ? (
            <div className="npage-table-wrap">
              <table className="npage-table">
                <thead>
                  <tr>
                    {db.columns.map((col) => (
                      <th key={col}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {db.rows.length === 0 ? (
                    <tr>
                      <td colSpan={db.columns.length} className="npage-db-empty">
                        No entries in this database
                      </td>
                    </tr>
                  ) : (
                    db.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="npage-db-row"
                        onClick={() => ctx.onOpenSubpage(row.id)}
                        title="Open row page"
                      >
                        {db.columns.map((col, idx) => (
                          <td key={col} className={idx === 0 ? "npage-db-title-cell" : undefined}>
                            {row.cells[col] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="npage-db-empty">Database preview unavailable</div>
          )}
        </div>
      );
    }

    case "table_of_contents":
      if (ctx.allHeadings.length === 0) return null;
      return (
        <nav className="npage-toc" aria-label="Table of contents">
          <div className="npage-toc-title">Table of Contents</div>
          {ctx.allHeadings.map((h) => (
            <a key={h.id} href={`#b-${h.id}`} className={`npage-toc-item lvl-${h.level}`}>
              {h.text}
            </a>
          ))}
        </nav>
      );

    default:
      if (block.richText && block.richText.length > 0) {
        return wrapEditable(
          <p className={`npage-p ${cls}`}>
            <EditableTextSpan block={block} ctx={ctx} />
          </p>,
        );
      }
      if (block.children && block.children.length > 0) {
        return (
          <div className="npage-nested">
            <NotionBlockList blocks={block.children} ctx={ctx} />
          </div>
        );
      }
      return null;
  }
}

function NotionBlockList({ blocks, ctx }: { blocks: NotionBlock[]; ctx: BlockEditContext }) {
  const elements: ReactNode[] = [];
  let i = 0;

  while (i < blocks.length) {
    const cur = blocks[i];
    if (cur.type === "bulleted_list_item" || cur.type === "numbered_list_item") {
      const listType = cur.type;
      const group: NotionBlock[] = [];
      while (i < blocks.length && blocks[i].type === listType) {
        group.push(blocks[i]);
        i += 1;
      }
      const ListTag = listType === "bulleted_list_item" ? "ul" : "ol";
      elements.push(
        <ListTag
          key={`list-${group[0].id}`}
          className={`npage-list ${listType === "bulleted_list_item" ? "ul" : "ol"}`}
        >
          {group.map((item) => (
            <li key={item.id} className={colorClass(item.color)}>
              <div className={`npage-block-row${ctx.editingId === item.id ? " is-editing" : ""}${ctx.openMenuBlockId === item.id ? " menu-open" : ""}`}>
                <div className="npage-block-main">
                  <EditableTextSpan block={item} ctx={ctx} placeholder="List item..." />
                </div>
                <BlockHoverTools block={item} ctx={ctx} />
              </div>
              {item.children && item.children.length > 0 && (
                <NotionBlockList blocks={item.children} ctx={ctx} />
              )}
            </li>
          ))}
        </ListTag>,
      );
    } else {
      elements.push(<NotionBlockNode key={cur.id} block={cur} ctx={ctx} />);
      i += 1;
    }
  }

  return <>{elements}</>;
}

function collectHeadings(blocks: NotionBlock[]): Array<{ id: string; level: number; text: string }> {
  const out: Array<{ id: string; level: number; text: string }> = [];
  const walk = (list: NotionBlock[]) => {
    for (const b of list) {
      if (b.type === "heading_1" || b.type === "heading_2" || b.type === "heading_3") {
        const text = plainTextOf(b.richText).trim();
        if (text) {
          out.push({
            id: b.id,
            level: b.type === "heading_1" ? 1 : b.type === "heading_2" ? 2 : 3,
            text,
          });
        }
      }
      if (b.children && b.children.length > 0) walk(b.children);
    }
  };
  walk(blocks);
  return out;
}

export default function NotionPageView() {
  const { pageId } = useParams<{ pageId: string }>();
  const navigate = useNavigate();
  const { state, dispatch } = useStore();
  const toast = useToast();
  const {
    fetchPage,
    fetchingId,
    savingId,
    updatePage,
    savePageToNotion,
    buildLandmarkForPage,
    removePage,
    error,
  } = useNotionPages();

  const [brokenCoverUrl, setBrokenCoverUrl] = useState<string | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openMenuBlockId, setOpenMenuBlockId] = useState<string | null>(null);
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
  const [deletedBlockIds, setDeletedBlockIds] = useState<string[]>([]);

  useEffect(() => {
    if (!openMenuBlockId) return;
    const onOutsideClick = () => setOpenMenuBlockId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuBlockId(null);
    };
    window.addEventListener("click", onOutsideClick);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", onOutsideClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenuBlockId]);

  const page = useMemo(
    () => state.notionPages.find((p) => p.id === pageId) || null,
    [state.notionPages, pageId],
  );

  const builtByNotionId = useMemo(() => {
    const map = new Map<string, BuiltTask>();
    for (const b of state.built) {
      if (b.notionId) map.set(b.notionId, b);
      if (b.id.startsWith("n_")) map.set(b.id.slice(2), b);
    }
    return map;
  }, [state.built]);

  const linkedBuilding = useMemo(
    () => (page ? builtByNotionId.get(page.id) || null : null),
    [builtByNotionId, page],
  );

  const inferredSpec = useMemo(
    () => (page ? inferBuildingForNotionPage(page) : null),
    [page],
  );

  useEffect(() => {
    if (pageId && !page) {
      fetchPage(pageId, { silent: true });
    }
  }, [pageId, page, fetchPage]);

  const headings = useMemo(
    () => (page ? collectHeadings(page.blocks || []) : []),
    [page],
  );

  const isRefreshing = Boolean(pageId && fetchingId === pageId);
  const isSaving = Boolean(pageId && savingId === pageId);

  function handleViewBuilding(builtId: string) {
    navigate(`/city?select=${encodeURIComponent(builtId)}`);
  }

  function handleAddAsBuilding() {
    if (!page) return;
    if (!linkedBuilding) {
      buildLandmarkForPage(page);
    } else {
      setCustomizerOpen(true);
    }
  }

  function handleTitleChange(nextTitle: string) {
    if (!page) return;
    updatePage({ ...page, title: nextTitle });
  }

  function handleIconSelect(emoji: string | null) {
    if (!page) return;
    updatePage({
      ...page,
      icon: emoji,
      iconType: emoji ? "emoji" : null,
    });
    setEmojiMenuOpen(false);
  }

  function handleChangeBlockText(blockId: string, text: string) {
    if (!page) return;
    const nextBlocks = updateBlockInTree(page.blocks || [], blockId, (b) => ({
      ...b,
      richText: makeRichText(text),
    }));
    updatePage({ ...page, blocks: nextBlocks });
  }

  function handleToggleTodo(blockId: string) {
    if (!page) return;
    const nextBlocks = updateBlockInTree(page.blocks || [], blockId, (b) => ({
      ...b,
      checked: !b.checked,
    }));
    updatePage({ ...page, blocks: nextBlocks });
  }

  function handleChangeBlockType(blockId: string, nextType: string) {
    if (!page) return;
    const nextBlocks = updateBlockInTree(page.blocks || [], blockId, (b) => {
      const updated: NotionBlock = { ...b, type: nextType };
      if (nextType === "to_do" && updated.checked === undefined) updated.checked = false;
      if (nextType === "callout" && !updated.icon) {
        updated.icon = "💡";
        updated.iconType = "emoji";
      }
      if (nextType === "code" && !updated.language) updated.language = "plain text";
      return updated;
    });
    updatePage({ ...page, blocks: nextBlocks });
  }

  function handleChangeCodeLang(blockId: string, lang: string) {
    if (!page) return;
    const nextBlocks = updateBlockInTree(page.blocks || [], blockId, (b) => ({
      ...b,
      language: lang,
    }));
    updatePage({ ...page, blocks: nextBlocks });
  }

  function handleInsertAfter(afterId: string, type = "paragraph") {
    if (!page) return;
    const fresh = createLocalBlock(type);
    const nextBlocks = insertAfterBlockInTree(page.blocks || [], afterId, fresh);
    updatePage({ ...page, blocks: nextBlocks });
    if (type !== "divider") setEditingId(fresh.id);
  }

  function handleAddBlock(type: string) {
    if (!page) return;
    const fresh = createLocalBlock(type);
    updatePage({ ...page, blocks: [...(page.blocks || []), fresh] });
    if (type !== "divider") setEditingId(fresh.id);
  }

  function handleMoveBlock(blockId: string, dir: -1 | 1) {
    if (!page) return;
    const nextBlocks = moveBlockInTree(page.blocks || [], blockId, dir);
    updatePage({ ...page, blocks: nextBlocks });
  }

  function handleDeleteBlock(blockId: string) {
    if (!page) return;
    const nextBlocks = deleteBlockInTree(page.blocks || [], blockId);
    updatePage({ ...page, blocks: nextBlocks });
    if (!blockId.startsWith("local_")) {
      setDeletedBlockIds((prev) => (prev.includes(blockId) ? prev : [...prev, blockId]));
    }
    if (editingId === blockId) setEditingId(null);
  }

  function handlePropertyChange(propName: string, nextValue: string) {
    if (!page) return;
    const nextProps = (page.properties || []).map((p) =>
      p.name === propName ? { ...p, value: nextValue } : p,
    );
    updatePage({ ...page, properties: nextProps });
  }

  async function handleSaveToNotion() {
    if (!page) return;
    const res = await savePageToNotion(page, deletedBlockIds);
    if (res) {
      setDeletedBlockIds([]);
    }
  }

  function handleBuildTodoBlock(block: NotionBlock) {
    const text = plainTextOf(block.richText).trim();
    if (!text) return;
    if (builtByNotionId.has(block.id)) {
      handleViewBuilding(builtByNotionId.get(block.id)!.id);
      return;
    }
    const category = inferredSpec?.category || "office";
    dispatch({
      type: "BUILD_TASK",
      text: text.slice(0, 80),
      size: "small",
      category,
      notionId: block.id,
      source: "notion",
    });
    toast(`Built 3D ${CATEGORY_INFO[category]?.label || "landmark"} for "${text.slice(0, 40)}"`, "ok");
  }

  function handleCreateRecapTasks() {
    if (!page) return;
    const recapItems = collectRecapItems(page.blocks || []);
    if (recapItems.length === 0) {
      toast("No checklist or timeline items found in this page", "warn");
      return;
    }

    const linkedIds = new Set([
      ...state.todos.map((todo) => todo.notionId).filter((id): id is string => Boolean(id)),
      ...state.built.map((built) => built.notionId).filter((id): id is string => Boolean(id)),
    ]);
    const newItems = recapItems.filter((item) => !linkedIds.has(item.id));
    if (newItems.length === 0) {
      toast("This recap is already linked to tasks", "ok");
      return;
    }

    for (const item of newItems) {
      dispatch({
        type: "ADD_TODO",
        text: item.text,
        size: "small",
        category: inferredSpec?.category || "office",
        priority: "medium",
        notes: `${item.month} · ${item.week}`,
        tags: ["weekly-recap", "monthly-recap", `month:${item.month}`, `week:${item.week}`],
        notionId: item.id,
      });
    }
    toast(`Created ${newItems.length} recap ${newItems.length === 1 ? "task" : "tasks"}`, "ok");
  }

  async function handleOpenSubpage(targetId: string) {
    const existing = state.notionPages.find((p) => p.id === targetId);
    if (existing) {
      navigate(`/notion/${existing.id}`);
      return;
    }
    const fetched = await fetchPage(targetId);
    if (fetched) {
      navigate(`/notion/${fetched.id}`);
    }
  }

  function handleRemove() {
    if (!page) return;
    removePage(page.id);
    toast(`Removed "${page.title || "Untitled"}" from Workspace`, "warn");
    navigate("/");
  }

  if (!page) {
    return (
      <div className="npage-shell">
        <div className="npage-state-card glass">
          {isRefreshing ? (
            <>
              <span className="npage-loader" />
              <h3>Loading Notion page...</h3>
              <p>Fetching blocks and content from Notion.</p>
            </>
          ) : (
            <>
              <h3>Notion page not found</h3>
              <p>{error || "This page is not in your Workspace yet, or could not be loaded."}</p>
              <div className="npage-state-actions">
                {pageId && (
                  <button type="button" className="build-btn" onClick={() => fetchPage(pageId)}>
                    Try Fetching Again
                  </button>
                )}
                <button type="button" className="ghost" onClick={() => navigate("/")}>
                  Back to Dashboard
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const safeNotionUrl = getSafeUrl(page.url);
  const displayCat = linkedBuilding?.category || inferredSpec?.category || "library";
  const displaySize = linkedBuilding?.size || inferredSpec?.size || "medium";
  const displaySection = getSectionForCategory(displayCat);

  const editCtx: BlockEditContext = {
    editingId,
    setEditingId,
    openMenuBlockId,
    setOpenMenuBlockId,
    onChangeBlockText: handleChangeBlockText,
    onToggleTodo: handleToggleTodo,
    onChangeBlockType: handleChangeBlockType,
    onChangeCodeLang: handleChangeCodeLang,
    onInsertAfter: handleInsertAfter,
    onMoveBlock: handleMoveBlock,
    onDeleteBlock: handleDeleteBlock,
    onOpenSubpage: handleOpenSubpage,
    allHeadings: headings,
    builtByNotionId,
    onBuildTodoBlock: handleBuildTodoBlock,
    onViewBuilding: handleViewBuilding,
  };

  return (
    <div className="npage-shell">
      <header className="npage-topbar">
        <div className="npage-crumbs">
          <span>Workspace</span>
          <span>/</span>
          <span className="npage-crumb-notion">Notion</span>
          <span>/</span>
          <span className="npage-crumb-cur">{page.title || "Untitled"}</span>
        </div>

        <div className="npage-actions">
          <button
            type="button"
            className="ghost npage-btn"
            onClick={handleCreateRecapTasks}
            title="Convert month and week recap items into tasks"
          >
            <span>+ Month & Week Tasks</span>
          </button>
          {linkedBuilding && (
            <button
              type="button"
              className="build-btn npage-btn npage-view3d-btn"
              onClick={() => handleViewBuilding(linkedBuilding.id)}
              title="Jump directly to this page's 3D building in your city"
            >
              <span>{CATEGORY_INFO[linkedBuilding.category || "office"]?.icon || "🏢"} View in 3D →</span>
            </button>
          )}
          {!linkedBuilding && (
            <button
              type="button"
              className="build-btn npage-btn"
              onClick={handleAddAsBuilding}
              title="Add this Notion page as a 3D building in your city"
            >
              <span>+ Add as Building</span>
            </button>
          )}

          {page.dirty && (
            <button
              type="button"
              className="ghost npage-btn npage-save-btn"
              disabled={isSaving}
              onClick={handleSaveToNotion}
              title="Push your edits back to Notion"
            >
              <span className="npage-dirty-dot" />
              <span>{isSaving ? "Saving..." : "Save to Notion"}</span>
            </button>
          )}

          {page.fetchedAt > 0 && !page.dirty && (
            <span className="npage-synced-meta" title={new Date(page.fetchedAt).toLocaleString()}>
              Synced {formatTime(page.fetchedAt)}
            </span>
          )}

          <button
            type="button"
            className="ghost npage-btn"
            disabled={isRefreshing}
            onClick={() => fetchPage(page.id)}
            title="Refresh page content from Notion"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              width="14"
              height="14"
              className={isRefreshing ? "sync-spinner-svg" : ""}
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
            </svg>
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>

          {safeNotionUrl && (
            <a
              href={safeNotionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ghost npage-btn"
              title="Open original page in Notion"
            >
              <span>Open in Notion</span>
              <span aria-hidden="true">↗</span>
            </a>
          )}

          <button
            type="button"
            className="icon-btn-sm"
            onClick={handleRemove}
            title="Remove page from Workspace sidebar"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="14" height="14">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
          </button>
        </div>
      </header>

      <article className="npage-doc">
        {page.cover && brokenCoverUrl !== page.cover && (
          <div className="npage-cover">
            <img
              src={page.cover}
              alt=""
              onError={() => setBrokenCoverUrl(page.cover || null)}
            />
          </div>
        )}

        <div className="npage-content">
          <div className="npage-header">
            <div className="npage-icon-row">
              {page.icon ? (
                <button
                  type="button"
                  className="npage-icon npage-icon-btn"
                  onClick={() => setEmojiMenuOpen((v) => !v)}
                  title="Change page icon"
                >
                  {page.iconType === "image" ? (
                    <img src={page.icon} alt="" />
                  ) : (
                    <span>{page.icon}</span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  className="npage-add-icon-btn"
                  onClick={() => setEmojiMenuOpen((v) => !v)}
                >
                  + Add icon
                </button>
              )}

              {emojiMenuOpen && (
                <div className="npage-emoji-popover glass">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className="npage-emoji-opt"
                      onClick={() => handleIconSelect(em)}
                    >
                      {em}
                    </button>
                  ))}
                  {page.icon && (
                    <button
                      type="button"
                      className="npage-emoji-clear"
                      onClick={() => handleIconSelect(null)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
            </div>

            <input
              className="npage-title npage-title-input"
              value={page.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Untitled"
              aria-label="Page title"
            />

            <div className="npage-meta-line">
              {page.dirty
                ? "Edited locally · Click Save to Notion to sync changes"
                : page.lastEditedTime
                  ? `Last edited in Notion on ${new Date(page.lastEditedTime).toLocaleString()} · Click any block to edit`
                  : "Click any block to edit"}
            </div>
          </div>

          {/* Linked 3D Building Status Card */}
          <div className={`npage-building-card${linkedBuilding ? " linked" : ""}`}>
            <div className="npage-bldg-icon">
              <span>{CATEGORY_INFO[displayCat]?.icon || "🏢"}</span>
            </div>
            <div className="npage-bldg-meta">
              <div className="npage-bldg-kicker">
                {linkedBuilding ? "Linked 3D City Building" : "Add as 3D Building"}
              </div>
              <div className="npage-bldg-title">
                <strong>
                  {linkedBuilding
                    ? linkedBuilding.text
                    : CATEGORY_INFO[displayCat]?.label || "Landmark"}
                </strong>
                <span className={`chip ${displaySize[0]}`}>{displaySize}</span>
                <span className="npage-bldg-district">{displaySection.label}</span>
              </div>
              <div className="npage-bldg-sub">
                {linkedBuilding
                  ? `Built in your city · +${SIZE_SCORE[linkedBuilding.size]} pts · +${SIZE_CO2[linkedBuilding.size]}g CO₂`
                  : `Turn this page into a ${displaySize} ${CATEGORY_INFO[displayCat]?.label || "building"} (+${SIZE_SCORE[displaySize]} pts) in your 3D city.`}
              </div>
            </div>
            <div className="npage-bldg-actions">
              {linkedBuilding ? (
                <>
                  <button
                    type="button"
                    className="ghost npage-btn"
                    onClick={() => setCustomizerOpen(true)}
                  >
                    Style 3D
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="ghost npage-btn"
                    onClick={() => setCustomizerOpen(true)}
                  >
                    Customize 3D
                  </button>
                </>
              )}
            </div>
          </div>

          {page.properties && page.properties.length > 0 && (
            <div className="npage-props">
              {page.properties.map((prop) => {
                const safePropUrl = prop.type === "url" ? getSafeUrl(prop.value) : null;
                return (
                  <div key={prop.name} className="npage-prop-row">
                    <span className="npage-prop-key">{prop.name}</span>
                    <div className="npage-prop-val">
                      {safePropUrl ? (
                        <a
                          href={safePropUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="npage-link"
                        >
                          {prop.value}
                        </a>
                      ) : (
                        <input
                          className={`npage-prop-input${prop.type === "select" || prop.type === "status" ? " pill" : ""}`}
                          value={prop.value}
                          onChange={(e) => handlePropertyChange(prop.name, e.target.value)}
                          aria-label={prop.name}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="npage-divider" />

          {page.blocks && page.blocks.length > 0 ? (
            <div className="npage-blocks">
              <NotionBlockList blocks={page.blocks} ctx={editCtx} />
            </div>
          ) : (
            <div className="npage-empty-doc">
              <p>This page is empty — click any block below to start writing.</p>
            </div>
          )}

          {/* Quick Add Block Bar */}
          <div className="npage-add-bar" role="group" aria-label="Add content block">
            <span className="npage-add-label">+ Add block:</span>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("paragraph")}>Text</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("heading_1")}>H1</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("heading_2")}>H2</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("to_do")}>To-do</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("bulleted_list_item")}>Bullet</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("numbered_list_item")}>Numbered</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("quote")}>Quote</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("callout")}>Callout</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("code")}>Code</button>
            <button type="button" className="npage-add-chip" onClick={() => handleAddBlock("divider")}>Divider</button>
          </div>
        </div>
      </article>

      {customizerOpen && (
        <BuildingCustomizer
          title={
            linkedBuilding
              ? `Customize Building: ${linkedBuilding.text}`
              : `Add as Building: ${page.title || "Notion Page"}`
          }
          submitLabel={linkedBuilding ? "Save Building" : "Add as Building"}
          initialText={
            linkedBuilding
              ? linkedBuilding.text
              : inferredSpec?.text || page.title || "Notion Page"
          }
          initialSize={displaySize}
          initialCategory={displayCat}
          initialCustom={linkedBuilding?.custom}
          onClose={() => setCustomizerOpen(false)}
          onApply={(res) => {
            if (linkedBuilding) {
              dispatch({
                type: "UPDATE_TASK",
                id: linkedBuilding.id,
                patch: {
                  text: res.text,
                  size: res.size,
                  category: res.category,
                  custom: res.custom,
                },
              });
              toast(`Updated 3D ${CATEGORY_INFO[res.category].label}: ${res.text}`, "ok");
            } else {
              dispatch({
                type: "BUILD_TASK",
                text: res.text,
                size: res.size,
                category: res.category,
                custom: res.custom,
                notes: inferredSpec?.notes,
                subtasks: inferredSpec?.subtasks,
                tags: inferredSpec?.tags,
                notionId: page.id,
                source: "notion",
              });
              dispatch({ type: "MARK_NOTION_SYNCED", ids: [page.id] });
              toast(`Added 3D ${CATEGORY_INFO[res.category].label}: ${res.text}`, "ok");
            }
            setCustomizerOpen(false);
          }}
        />
      )}
    </div>
  );
}
