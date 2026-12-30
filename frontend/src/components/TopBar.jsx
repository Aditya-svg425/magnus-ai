import { useState } from "react";
import { LANG_LABELS } from "../constants/curriculum";
import { MenuIcon, PlusIcon, ShareIcon } from "./Icons";

export default function TopBar({
  threadTitle,
  subject,
  gradeLevel,
  language,
  isSidebarOpen,
  onToggleSidebar,
  onShareThread,
  onNewQuestion,
}) {
  const [shareLabel, setShareLabel] = useState("Share");

  const langDisplay = LANG_LABELS[language] || language;
  const activeBadgeText = `${subject} · ${gradeLevel} · ${langDisplay}`;

  const handleShareClick = async () => {
    const result = await onShareThread();
    setShareLabel(result);
    setTimeout(() => setShareLabel("Share"), 1600);
  };

  return (
    <header className="glass-topbar sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#E7DCCC] px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          aria-expanded={isSidebarOpen}
          aria-controls="sidebar"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E7DCCC] bg-[#F4ECE1] text-[#1A1A1A] transition hover:border-[#C4552F] hover:text-[#C4552F] md:hidden"
        >
          <MenuIcon size={16} />
        </button>

        <div className="min-w-0">
          <h2 className="truncate font-serif text-base font-semibold text-[#1A1A1A] sm:text-[17px]">
            {threadTitle}
          </h2>
          <p className="truncate text-[11px] font-medium text-[#6B6257]">
            {activeBadgeText}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={handleShareClick}
          title="Copy conversation summary"
          className="header-action-btn inline-flex items-center gap-1.5 rounded-lg border border-[#E7DCCC] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-medium text-[#6B6257] transition hover:border-[#C4552F]/50 hover:text-[#1A1A1A]"
        >
          <ShareIcon size={13} />
          <span className="hidden sm:inline">{shareLabel}</span>
        </button>

        <button
          type="button"
          onClick={onNewQuestion}
          title="Start a new question"
          className="header-action-btn inline-flex items-center gap-1.5 rounded-lg border border-[#EAD6C4] bg-[#F0E3D5] px-2.5 py-1.5 text-xs font-medium text-[#A8421F] transition hover:border-[#C4552F] hover:bg-[#EAD6C4]"
        >
          <PlusIcon size={13} />
          <span>New</span>
        </button>
      </div>
    </header>
  );
}
