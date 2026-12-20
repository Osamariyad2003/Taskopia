import type { BuildCategory, NotionBlock, NotionPageItem, Size, SubtaskItem } from "./types";

const THEME_CATEGORY_MAP: Record<string, BuildCategory> = {
  developer: "office",
  writer: "library",
  designer: "studio",
  student: "school",
  founder: "tower",
  athlete: "gym",
};

function normalizeSizeRaw(raw?: string | null): Size | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  if (v.startsWith("s") || v.includes("xs") || v.includes("low")) return "small";
  if (v.startsWith("m")) return "medium";
  if (v.startsWith("l") || v.includes("xl") || v.includes("high")) return "large";
  if (v.startsWith("e") || v.includes("epic") || v.includes("xxl")) return "epic";
  return null;
}

function normalizeCategoryRaw(raw?: string | null): BuildCategory | null {
  if (!raw) return null;
  const v = raw.toLowerCase();
  if (v.includes("dev") || v.includes("code") || v.includes("tech") || v.includes("office")) return "office";
  if (v.includes("writ") || v.includes("book") || v.includes("doc") || v.includes("library")) return "library";
  if (v.includes("design") || v.includes("art") || v.includes("studio")) return "studio";
  if (v.includes("stud") || v.includes("learn") || v.includes("school") || v.includes("campus")) return "school";
  if (v.includes("found") || v.includes("startup") || v.includes("biz") || v.includes("tower")) return "tower";
  if (v.includes("athl") || v.includes("sport") || v.includes("fit") || v.includes("gym")) return "gym";
  if (v.includes("cafe") || v.includes("coffee")) return "cafe";
  if (v.includes("food") || v.includes("rest") || v.includes("meal")) return "restaurant";
  if (v.includes("park") || v.includes("nature")) return "park";
  if (v.includes("home") || v.includes("house") || v.includes("personal")) return "house";
  return THEME_CATEGORY_MAP[v] || null;
}

function inferCategoryFromText(text: string): BuildCategory {
  const t = text.toLowerCase();
  if (/\b(api|bug|code|deploy|test|git|server|db|backend|frontend|react|node|devops|debug|refactor|software|engineer)\b/.test(t)) {
    return "office";
  }
  if (/\b(design|ui|ux|figma|mockup|prototype|logo|brand|illustration|creative|art)\b/.test(t)) {
    return "studio";
  }
  if (/\b(learn|study|course|tutorial|research|homework|exam|lesson|workshop|getting started|guide|onboarding)\b/.test(t)) {
    return "school";
  }
  if (/\b(launch|pitch|funding|investor|revenue|marketing|sales|strategy|roadmap|okr|kpi|meeting|workspace|owner|founder)\b/.test(t)) {
    return "tower";
  }
  if (/\b(run|workout|gym|exercise|swim|bike|yoga|sport|fitness|health)\b/.test(t)) {
    return "gym";
  }
  if (/\b(write|doc|blog|article|readme|notes|journal|essay|book|wiki|handbook)\b/.test(t)) {
    return "library";
  }
  if (/\b(home|family|personal|life|grocer|chore)\b/.test(t)) {
    return "house";
  }
  return "library";
}

function countBlocks(blocks: NotionBlock[]): number {
  let total = 0;
  for (const b of blocks) {
    total += 1;
    if (b.children?.length) total += countBlocks(b.children);
  }
  return total;
}

function collectPlainText(blocks: NotionBlock[], maxChars = 600): string {
  const parts: string[] = [];
  let len = 0;
  const walk = (list: NotionBlock[]) => {
    for (const b of list) {
      if (len >= maxChars) return;
      const line = (b.richText || []).map((r) => r.plain_text).join("").trim();
      if (line) {
        parts.push(line);
        len += line.length + 1;
      }
      if (b.children?.length) walk(b.children);
    }
  };
  walk(blocks);
  return parts.join("\n").slice(0, maxChars);
}

function collectTodoSubtasks(blocks: NotionBlock[]): SubtaskItem[] {
  const out: SubtaskItem[] = [];
  const walk = (list: NotionBlock[]) => {
    for (const b of list) {
      if (b.type === "to_do") {
        const text = (b.richText || []).map((r) => r.plain_text).join("").trim();
        if (text) {
          out.push({ id: `nsub_${b.id}`, text: text.slice(0, 120), done: Boolean(b.checked) });
        }
      }
      if (b.children?.length) walk(b.children);
    }
  };
  walk(blocks);
  return out.slice(0, 25);
}

export function inferBuildingForNotionPage(page: NotionPageItem): {
  text: string;
  size: Size;
  category: BuildCategory;
  notes?: string;
  subtasks?: SubtaskItem[];
  tags?: string[];
} {
  const props = page.properties || [];
  let size: Size | null = null;
  let category: BuildCategory | null = null;
  const tags: string[] = [];

  for (const p of props) {
    const key = p.name.toLowerCase();
    if (!size && ["size", "effort", "priority", "estimate"].includes(key)) {
      size = normalizeSizeRaw(p.value);
    }
    if (!category && ["theme", "category", "type", "area", "project", "membership type"].includes(key)) {
      category = normalizeCategoryRaw(p.value);
    }
    if ((p.type === "select" || p.type === "status" || p.type === "multi_select") && p.value) {
      for (const piece of p.value.split(",")) {
        const clean = piece.trim().slice(0, 20);
        if (clean && !tags.includes(clean)) tags.push(clean);
      }
    }
  }

  const blockCount = countBlocks(page.blocks || []);
  const previewText = collectPlainText(page.blocks || []);

  if (!size) {
    if (blockCount >= 24) size = "epic";
    else if (blockCount >= 10) size = "large";
    else if (blockCount >= 3) size = "medium";
    else size = "small";
  }

  if (!category) {
    category = inferCategoryFromText(`${page.title} ${previewText.slice(0, 200)}`);
  }

  const subtasks = collectTodoSubtasks(page.blocks || []);

  return {
    text: (page.title || "Untitled Notion Page").slice(0, 80),
    size,
    category,
    notes: previewText || undefined,
    subtasks: subtasks.length > 0 ? subtasks : undefined,
    tags: tags.length > 0 ? tags.slice(0, 5) : undefined,
  };
}
