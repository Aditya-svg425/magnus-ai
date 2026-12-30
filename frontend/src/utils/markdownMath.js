import { marked } from "marked";
import renderMathInElement from "katex/contrib/auto-render";

export function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function cleanHistoryTitle(text) {
  return (text || "")
    .replace(/\\\(|\\\)|\\\[|\\\]|\$\$/g, "")
    .replace(/\$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateText(text, maxLen = 58) {
  const cleaned = cleanHistoryTitle(text);
  if (!cleaned) return "New science session";
  return cleaned.length > maxLen
    ? `${cleaned.slice(0, maxLen - 1).trimEnd()}…`
    : cleaned;
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  if (!ok) {
    throw new Error("Clipboard unavailable");
  }
}

/**
 * Convert Markdown into HTML while preserving LaTeX blocks outside fenced/inline code.
 */
export function renderMarkdownWithMath(rawText) {
  const source = rawText == null ? "" : String(rawText);
  const mathBlocks = [];

  const stashMath = (match) => {
    const token = `MAGNUSMATHBLOCK${mathBlocks.length}END`;
    mathBlocks.push(match);
    return token;
  };

  const pattern =
    /```[\s\S]*?```|`[^`\n]+`|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$/g;

  const protectedText = source.replace(pattern, (match) => {
    if (match.startsWith("`")) return match;
    return stashMath(match);
  });

  let html = marked.parse(protectedText, { breaks: true, gfm: true });
  html = html.replace(
    /MAGNUSMATHBLOCK(\d+)END/g,
    (_, idx) => mathBlocks[Number(idx)] ?? ""
  );
  return html;
}

export function renderMathInContainer(element) {
  if (!element) return;
  renderMathInElement(element, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false },
    ],
    throwOnError: false,
  });
}

const HASH_COMMENT_LANGS = new Set([
  "py",
  "python",
  "bash",
  "sh",
  "shell",
  "zsh",
  "yaml",
  "yml",
  "r",
  "ruby",
  "rb",
  "perl",
  "toml",
  "ini",
  "dockerfile",
  "",
]);

/**
 * Apply warm muted syntax token spans to code content.
 */
export function highlightCode(rawCode, lang) {
  const normalized = (lang || "").toLowerCase();
  const allowHashComment = HASH_COMMENT_LANGS.has(normalized);

  const tokenRegex = allowHashComment
    ? /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(def|class|function|const|let|var|return|if|elif|else|for|while|break|continue|import|from|as|try|except|finally|raise|with|yield|async|await|in|not|and|or|is|True|False|None|true|false|null|undefined|void|int|float|double|char|bool|struct|public|private|static|new|this|switch|case|default|export|extends|implements|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|DELETE|CREATE|TABLE|JOIN|ORDER|BY|GROUP)\b|\b(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()/g
    : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(def|class|function|const|let|var|return|if|elif|else|for|while|break|continue|import|from|as|try|except|finally|raise|with|yield|async|await|in|not|and|or|is|True|False|None|true|false|null|undefined|void|int|float|double|char|bool|struct|public|private|static|new|this|switch|case|default|export|extends|implements|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|DELETE|CREATE|TABLE|JOIN|ORDER|BY|GROUP)\b|\b(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()/g;

  let out = "";
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(rawCode)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(rawCode.slice(lastIndex, match.index));
    }
    if (match[1]) {
      out += `<span class="tok-cmt">${escapeHtml(match[1])}</span>`;
    } else if (match[2]) {
      out += `<span class="tok-str">${escapeHtml(match[2])}</span>`;
    } else if (match[3]) {
      out += `<span class="tok-kw">${escapeHtml(match[3])}</span>`;
    } else if (match[4]) {
      out += `<span class="tok-num">${escapeHtml(match[4])}</span>`;
    } else if (match[5]) {
      out += `<span class="tok-fn">${escapeHtml(match[5])}</span>`;
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < rawCode.length) {
    out += escapeHtml(rawCode.slice(lastIndex));
  }
  return out;
}
