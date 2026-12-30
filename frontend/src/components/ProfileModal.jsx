import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_GRADE,
  DEFAULT_LANGUAGE,
  GRADE_LEVELS,
  LANGUAGES,
} from "../constants/curriculum";
import { CloseIcon } from "./Icons";

export default function ProfileModal({
  isOpen,
  profiles,
  activeProfile,
  currentUserId,
  currentGradeLevel,
  currentLanguage,
  onClose,
  onSwitchProfile,
  onSaveProfile,
}) {
  const [creatingNew, setCreatingNew] = useState(false);
  const [name, setName] = useState("");
  const [gradeLevel, setGradeLevel] = useState(DEFAULT_GRADE);
  const [preferredLanguage, setPreferredLanguage] = useState(DEFAULT_LANGUAGE);
  const [statusMessage, setStatusMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setCreatingNew(false);
    setStatusMessage("");
    if (activeProfile) {
      setName(activeProfile.name || "");
      setGradeLevel(activeProfile.grade_level || DEFAULT_GRADE);
      setPreferredLanguage(
        activeProfile.preferred_language || DEFAULT_LANGUAGE
      );
    }
  }, [isOpen, activeProfile]);

  if (!isOpen) return null;

  const stats = creatingNew
    ? { questions_solved: 0, top_subject: "—", subjects_explored: 0 }
    : activeProfile?.stats || {
        questions_solved: 0,
        top_subject: "—",
        subjects_explored: 0,
      };

  const handleStartNewProfile = () => {
    setCreatingNew(true);
    setName("");
    setGradeLevel(currentGradeLevel || DEFAULT_GRADE);
    setPreferredLanguage(currentLanguage || DEFAULT_LANGUAGE);
    setStatusMessage("Enter a name and click Save Profile.");
    setTimeout(() => nameInputRef.current?.focus(), 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setStatusMessage("Please enter a student name.");
      return;
    }

    setIsSaving(true);
    try {
      await onSaveProfile({
        id: creatingNew ? null : currentUserId,
        name: trimmed,
        grade_level: gradeLevel,
        preferred_language: preferredLanguage,
      });
      setCreatingNew(false);
      setStatusMessage("Profile saved!");
    } catch (err) {
      setStatusMessage(err.message || "Could not save profile.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profileModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/40 p-4 backdrop-blur-[2px]"
    >
      <div className="editorial-modal w-full max-w-md rounded-2xl border border-[#E7DCCC] bg-[#FAF6F0] p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2
              id="profileModalTitle"
              className="font-serif text-xl font-semibold text-[#1A1A1A]"
            >
              {creatingNew ? "New Student Profile" : "Student Profile"}
            </h2>
            <p className="mt-0.5 text-xs text-[#6B6257]">
              Saved locally in SQLite · Separate history per student
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student profile"
            className="rounded-lg border border-[#E7DCCC] bg-[#F4ECE1] px-2.5 py-1.5 text-xs font-medium text-[#6B6257] transition hover:border-[#C4552F] hover:text-[#A8421F]"
          >
            <CloseIcon size={14} />
          </button>
        </div>

        {/* Switch or Create Profile */}
        <div className="mb-4 flex items-center gap-2">
          <select
            aria-label="Select student profile"
            value={currentUserId}
            onChange={(e) => {
              setCreatingNew(false);
              setStatusMessage("");
              onSwitchProfile(Number(e.target.value));
            }}
            className="flex-1 rounded-xl border border-[#E7DCCC] bg-[#F4ECE1] px-3 py-2 text-sm text-[#1A1A1A] outline-none transition focus:border-[#C4552F]"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleStartNewProfile}
            className="shrink-0 rounded-xl border border-[#EAD6C4] bg-[#F0E3D5] px-3.5 py-2 text-xs font-semibold text-[#A8421F] transition hover:border-[#C4552F] hover:bg-[#EAD6C4]"
          >
            + New
          </button>
        </div>

        {/* Live Stats */}
        <div className="mb-5 grid grid-cols-3 gap-2.5">
          <div className="stat-card rounded-xl border border-[#E7DCCC] bg-[#F4ECE1] px-2 py-2.5 text-center">
            <p className="font-serif text-lg font-semibold text-[#C4552F]">
              {stats.questions_solved}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B6257]">
              Solved
            </p>
          </div>
          <div className="stat-card rounded-xl border border-[#E7DCCC] bg-[#F4ECE1] px-2 py-2.5 text-center">
            <p className="truncate font-serif text-sm font-semibold text-[#1A1A1A]">
              {stats.top_subject || "—"}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B6257]">
              Top Subject
            </p>
          </div>
          <div className="stat-card rounded-xl border border-[#E7DCCC] bg-[#F4ECE1] px-2 py-2.5 text-center">
            <p className="font-serif text-lg font-semibold text-[#1A1A1A]">
              {stats.subjects_explored}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B6257]">
              Subjects
            </p>
          </div>
        </div>

        {/* Profile Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="profileNameInput"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6B6257]"
            >
              Student Name
            </label>
            <input
              ref={nameInputRef}
              id="profileNameInput"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-[#E7DCCC] bg-white px-3 py-2 text-sm text-[#1A1A1A] placeholder-[#6B6257]/60 outline-none transition focus:border-[#C4552F]"
            />
          </div>

          <div>
            <label
              htmlFor="profileGradeSelect"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6B6257]"
            >
              Default Education Level
            </label>
            <select
              id="profileGradeSelect"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full rounded-xl border border-[#E7DCCC] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none transition focus:border-[#C4552F]"
            >
              {GRADE_LEVELS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="profileLangSelect"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6B6257]"
            >
              Preferred Language
            </label>
            <select
              id="profileLangSelect"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full rounded-xl border border-[#E7DCCC] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none transition focus:border-[#C4552F]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <p className="min-h-[16px] text-xs font-medium text-[#A8421F]">
            {statusMessage}
          </p>

          <button
            type="submit"
            disabled={isSaving}
            className="btn-terracotta w-full rounded-xl bg-[#C4552F] py-2.5 text-sm font-medium text-[#FAF6F0] transition hover:bg-[#A8421F] disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
