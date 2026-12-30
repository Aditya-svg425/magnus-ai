import { useMemo } from "react";
import { LANG_LABELS } from "../constants/curriculum";
import { groupHistoryByDate } from "../utils/dateGroups";
import { cleanHistoryTitle } from "../utils/markdownMath";
import {
  CameraIcon,
  FeatherNibIcon,
  PlusIcon,
  SearchIcon,
  SettingsGearIcon,
} from "./Icons";

export default function Sidebar({
  isOpen,
  onClose,
  onNewQuestion,
  searchQuery,
  onSearchChange,
  historyItems,
  activeHistoryId,
  onSelectHistory,
  onDeleteHistoryItem,
  onClearHistory,
  activeProfile,
  onOpenProfileModal,
}) {
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return historyItems;
    return historyItems.filter((item) => {
      const hay = `${item.question || ""} ${item.subject || ""} ${
        item.grade_level || ""
      } ${item.answer || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [historyItems, searchQuery]);

  const groupedHistory = useMemo(
    () => groupHistoryByDate(filteredItems),
    [filteredItems]
  );

  const profileName = activeProfile?.name || "Guest";
  const profileInitial = profileName.trim().charAt(0).toUpperCase() || "G";
  const solvedCount = activeProfile?.stats?.questions_solved ?? 0;
  const preferredLang = activeProfile?.preferred_language || "English";
  const profileMeta = `${solvedCount} solved · ${
    LANG_LABELS[preferredLang] || preferredLang
  }`;

  return (
    <>
      <div
        className={`sidebar-backdrop fixed inset-0 z-30 bg-[#1A1A1A]/30 backdrop-blur-[1px] md:hidden ${
          isOpen ? "block" : "hidden"
        }`}
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        id="sidebar"
        aria-label="Navigation and saved history"
        className={`sidebar-panel fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-[#E7DCCC] bg-[#F4ECE1] transition-transform duration-200 ease-out md:static md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-4 pb-3 pt-4">
          <div className="brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAD6C4] bg-[#F0E3D5] text-[#C4552F]">
            <FeatherNibIcon size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="font-serif text-[19px] font-semibold leading-tight tracking-tight text-[#1A1A1A]">
              MAGNUS <span className="italic font-normal text-[#C4552F]">AI</span>
            </h1>
            <p className="text-[11px] font-medium tracking-wide text-[#6B6257]">
              Science Tutor · Gr 1 → Grad
            </p>
          </div>
        </div>

        {/* New Question CTA */}
        <div className="px-3.5 pb-3 pt-1">
          <button
            type="button"
            onClick={onNewQuestion}
            className="btn-terracotta flex w-full items-center justify-between rounded-xl bg-[#C4552F] px-3.5 py-2.5 text-sm font-medium text-[#FAF6F0] shadow-sm transition hover:bg-[#A8421F]"
          >
            <span className="flex items-center gap-2">
              <PlusIcon size={16} />
              <span>New question</span>
            </span>
            <kbd className="rounded border border-[#FAF6F0]/25 bg-[#FAF6F0]/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#FAF6F0]">
              ⌘N
            </kbd>
          </button>
        </div>

        {/* Search Input */}
        <div className="px-3.5 pb-3">
          <div className="relative">
            <SearchIcon
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6257]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search history..."
              aria-label="Search saved history"
              className="history-search-input w-full rounded-lg border border-[#E7DCCC] bg-[#FAF6F0] py-1.5 pl-8 pr-3 text-xs text-[#1A1A1A] placeholder-[#6B6257]/75 outline-none transition focus:border-[#C4552F]"
            />
          </div>
        </div>

        {/* Saved History List */}
        <div className="flex min-h-0 flex-1 flex-col border-t border-[#E7DCCC] px-3 pt-3">
          <div className="mb-2 flex items-center justify-between px-1.5">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B6257]">
              SAVED HISTORY
            </h2>
            <button
              type="button"
              onClick={onClearHistory}
              className="text-[11px] font-medium text-[#6B6257] transition hover:text-[#A8421F]"
              title="Clear all saved history"
            >
              Clear
            </button>
          </div>

          <div className="custom-scroll flex-1 space-y-1 overflow-y-auto pb-3 pr-0.5">
            {historyItems.length === 0 ? (
              <p className="px-2 py-2 text-xs text-[#6B6257]">
                Your solved questions will appear here.
              </p>
            ) : groupedHistory.length === 0 ? (
              <p className="px-2 py-2 text-xs text-[#6B6257]">
                No matching questions found.
              </p>
            ) : (
              groupedHistory.map((group) => (
                <div key={group.label}>
                  <div className="history-group-header">{group.label}</div>
                  {group.items.map((item) => {
                    const isActive = item.id === activeHistoryId;
                    const langTag = LANG_LABELS[item.language] || "English";
                    const title =
                      cleanHistoryTitle(item.question) || "Photo Question";

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => onSelectHistory(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectHistory(item);
                          }
                        }}
                        className={`history-item ${isActive ? "active" : ""}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="history-item-title flex items-center gap-1.5">
                            {Boolean(item.has_image) && (
                              <span
                                className="inline-flex shrink-0 items-center text-[#C4552F]"
                                title="Includes photo"
                              >
                                <CameraIcon size={12} />
                              </span>
                            )}
                            <span className="truncate">{title}</span>
                          </div>
                          <div className="history-item-meta">
                            {item.subject} · {langTag}
                          </div>
                        </div>

                        <button
                          type="button"
                          title="Delete"
                          aria-label="Delete history item"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteHistoryItem(item.id);
                          }}
                          className="history-delete-btn"
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pinned Student Account Row */}
        <div className="border-t border-[#E7DCCC] p-3">
          <button
            type="button"
            onClick={onOpenProfileModal}
            title="Open Student Profile"
            className="profile-trigger flex w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-left transition hover:border-[#EAD6C4] hover:bg-[#F0E3D5]/70"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#EAD6C4] bg-[#F0E3D5] font-serif text-sm font-semibold text-[#C4552F]">
              {profileInitial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#1A1A1A]">
                {profileName}
              </p>
              <p className="truncate text-[11px] text-[#6B6257]">
                {profileMeta}
              </p>
            </div>
            <SettingsGearIcon size={15} className="shrink-0 text-[#6B6257]" />
          </button>
        </div>
      </aside>
    </>
  );
}
