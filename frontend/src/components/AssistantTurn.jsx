import { useEffect, useRef, useState } from "react";
import { LANG_LABELS } from "../constants/curriculum";
import {
  copyToClipboard,
  highlightCode,
  renderMarkdownWithMath,
  renderMathInContainer,
} from "../utils/markdownMath";
import {
  CopyIcon,
  FeatherNibIcon,
  ListenIcon,
  RegenerateIcon,
  StopIcon,
} from "./Icons";

const COPY_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;

function decorateCodeBlocks(container) {
  const preNodes = container.querySelectorAll("pre");
  preNodes.forEach((pre) => {
    if (pre.parentElement?.classList.contains("code-block")) return;

    const codeEl = pre.querySelector("code");
    const rawCode = (codeEl ? codeEl.textContent : pre.textContent) || "";
    const className = codeEl ? codeEl.className : "";
    const langMatch = className.match(/(?:language-|lang-)([^\s]+)/);
    const infoLabel = langMatch ? langMatch[1] : "code";

    const isFilename =
      infoLabel.includes(".") ||
      infoLabel.includes("/") ||
      infoLabel.includes(":");
    const ext = isFilename ? infoLabel.split(".").pop() : infoLabel;

    if (codeEl) {
      codeEl.innerHTML = highlightCode(rawCode, ext);
    }

    const wrapper = document.createElement("div");
    wrapper.className = "code-block";

    const header = document.createElement("div");
    header.className = "code-block-header";

    const labelSpan = document.createElement("span");
    labelSpan.className = isFilename
      ? "code-block-filename"
      : "code-block-lang";
    labelSpan.textContent = infoLabel;

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "code-copy-btn";
    copyBtn.innerHTML = `${COPY_SVG}<span>Copy</span>`;
    copyBtn.addEventListener("click", async () => {
      try {
        await copyToClipboard(rawCode);
        copyBtn.innerHTML = `${COPY_SVG}<span>Copied!</span>`;
      } catch {
        copyBtn.innerHTML = `${COPY_SVG}<span>Failed</span>`;
      }
      setTimeout(() => {
        copyBtn.innerHTML = `${COPY_SVG}<span>Copy</span>`;
      }, 1500);
    });

    header.appendChild(labelSpan);
    header.appendChild(copyBtn);

    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(header);
    wrapper.appendChild(pre);
  });
}

export default function AssistantTurn({
  turn,
  isSpeaking,
  isSubmitting,
  onToggleSpeak,
  onRegenerate,
}) {
  const bodyRef = useRef(null);
  const [copyStatus, setCopyStatus] = useState("Copy");

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.innerHTML = renderMarkdownWithMath(turn.answer);
    decorateCodeBlocks(el);
    renderMathInContainer(el);
  }, [turn.answer]);

  const handleCopyAnswer = async () => {
    try {
      await copyToClipboard(turn.answer || "");
      setCopyStatus("Copied!");
    } catch {
      setCopyStatus("Failed");
    }
    setTimeout(() => setCopyStatus("Copy"), 1500);
  };

  const langLabel = LANG_LABELS[turn.language] || turn.language;

  return (
    <article className="ai-turn">
      <div className="ai-turn-header">
        <div className="ai-turn-identity">
          <span className="ai-turn-mark">
            <FeatherNibIcon size={12} />
          </span>
          <span className="ai-author">MAGNUS AI</span>
        </div>
        <span className="ai-turn-meta">
          {turn.subject} · {langLabel}
          {turn.createdAt ? ` · ${turn.createdAt}` : ""}
        </span>
      </div>

      <div ref={bodyRef} className="prose-ai" />

      <div className={`ai-actions ${isSpeaking ? "is-active" : ""}`}>
        <button
          type="button"
          onClick={() => onToggleSpeak(turn)}
          className={`action-chip ${isSpeaking ? "is-active" : ""}`}
        >
          {isSpeaking ? <StopIcon size={12} /> : <ListenIcon size={12} />}
          <span>{isSpeaking ? "Stop" : "Listen"}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyAnswer}
          className="action-chip"
        >
          <CopyIcon size={12} />
          <span>{copyStatus}</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onRegenerate(turn)}
          className="action-chip disabled:opacity-50"
        >
          <RegenerateIcon size={12} />
          <span>Regenerate</span>
        </button>
      </div>
    </article>
  );
}
