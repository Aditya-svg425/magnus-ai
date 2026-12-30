import { useCallback, useEffect, useRef, useState } from "react";
import {
  askQuestion,
  clearHistory,
  deleteHistoryItem,
  fetchHistory,
  fetchProfile,
  fetchProfiles,
  saveProfile,
} from "./api/magnusApi";
import Composer from "./components/Composer";
import MessageThread from "./components/MessageThread";
import ProfileModal from "./components/ProfileModal";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import WelcomeView from "./components/WelcomeView";
import {
  DEFAULT_GRADE,
  DEFAULT_LANGUAGE,
  DEFAULT_SUBJECT,
  LANG_LABELS,
} from "./constants/curriculum";
import { copyToClipboard, truncateText } from "./utils/markdownMath";
import { speakText, stopSpeech } from "./utils/speech";

const USER_ID_STORAGE_KEY = "magnus_user_id";

function readInitialUserId() {
  try {
    return Number(localStorage.getItem(USER_ID_STORAGE_KEY)) || 1;
  } catch {
    return 1;
  }
}

export default function App() {
  const [currentUserId, setCurrentUserId] = useState(readInitialUserId);
  const [profiles, setProfiles] = useState([]);
  const [activeProfile, setActiveProfile] = useState(null);

  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [gradeLevel, setGradeLevel] = useState(DEFAULT_GRADE);
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);

  const [historyItems, setHistoryItems] = useState([]);
  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [threadTitle, setThreadTitle] = useState("New science session");
  const [turns, setTurns] = useState([]);
  const [question, setQuestion] = useState("");
  const [attachedImage, setAttachedImage] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [speakingTurnId, setSpeakingTurnId] = useState(null);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const inputRef = useRef(null);
  const turnCounterRef = useRef(0);

  const nextLocalId = () => {
    turnCounterRef.current += 1;
    return `turn-${turnCounterRef.current}`;
  };

  const loadProfilesAndActive = useCallback(
    async (userId, applyDefaults = false) => {
      let resolvedId = userId;
      try {
        const list = await fetchProfiles();
        setProfiles(list);
        if (list.length && !list.some((p) => p.id === resolvedId)) {
          resolvedId = list[0].id;
          setCurrentUserId(resolvedId);
          localStorage.setItem(USER_ID_STORAGE_KEY, String(resolvedId));
        }
      } catch {
        // Ignore transient network errors on initial load
      }

      try {
        const profile = await fetchProfile(resolvedId);
        setActiveProfile(profile);
        if (applyDefaults) {
          if (profile.grade_level) setGradeLevel(profile.grade_level);
          if (profile.preferred_language) setLanguage(profile.preferred_language);
        }
      } catch {
        // Ignore transient network errors
      }
      return resolvedId;
    },
    []
  );

  const loadUserHistory = useCallback(async (userId) => {
    try {
      const items = await fetchHistory(userId);
      setHistoryItems(items);
    } catch {
      // Ignore transient load error
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resolvedId = await loadProfilesAndActive(currentUserId, true);
      if (!cancelled) {
        await loadUserHistory(resolvedId);
      }
    })();
    return () => {
      cancelled = true;
      stopSpeech();
    };
  }, [currentUserId, loadProfilesAndActive, loadUserHistory]);

  const handleNewQuestion = useCallback(() => {
    stopSpeech();
    setSpeakingTurnId(null);
    setActiveHistoryId(null);
    setTurns([]);
    setErrorMessage("");
    setThreadTitle("New science session");
    setAttachedImage(null);
    setIsSidebarOpen(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleNewQuestion();
        return;
      }
      if (e.key === "Escape") {
        if (isProfileModalOpen) {
          setIsProfileModalOpen(false);
        } else if (isSidebarOpen) {
          setIsSidebarOpen(false);
        }
      }
    };
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [handleNewQuestion, isProfileModalOpen, isSidebarOpen]);

  const submitQuestion = async (rawQuestion, overrides = null) => {
    const trimmed = (rawQuestion || "").trim();
    const imgPayload = overrides
      ? overrides.imgPayload || null
      : attachedImage
      ? { ...attachedImage }
      : null;

    if ((!trimmed && !imgPayload) || isSubmitting) return;

    stopSpeech();
    setSpeakingTurnId(null);
    setErrorMessage("");
    setIsSubmitting(true);

    const reqSubject = overrides?.subject || subject;
    const reqGrade = overrides?.grade || gradeLevel;
    const reqLanguage = overrides?.language || language;

    if (overrides) {
      setSubject(reqSubject);
      setGradeLevel(reqGrade);
      setLanguage(reqLanguage);
    } else {
      setQuestion("");
      setAttachedImage(null);
    }

    if (turns.length === 0) {
      setThreadTitle(truncateText(trimmed || "Photo question"));
    }

    const turnId = nextLocalId();
    const pendingTurn = {
      localId: turnId,
      question: trimmed,
      displayQuestion: trimmed || "Solve and explain the attached photo.",
      answer: "",
      subject: reqSubject,
      grade: reqGrade,
      language: reqLanguage,
      imageDataUrl: imgPayload?.dataUrl || null,
      hasImage: Boolean(imgPayload),
      imgPayload,
      createdAt: "",
    };

    setTurns((prev) => [...prev, pendingTurn]);

    try {
      const data = await askQuestion({
        question: trimmed,
        grade_level: reqGrade,
        subject: reqSubject,
        language: reqLanguage,
        user_id: currentUserId,
        image_base64: imgPayload?.base64 || null,
        image_mime_type: imgPayload?.mimeType || null,
      });

      const savedQuestion = data.question || trimmed || "[Photo Question]";
      const savedLang = data.language || reqLanguage;
      const savedSubject = data.subject || reqSubject;
      const savedGrade = data.grade_level || reqGrade;

      setActiveHistoryId(data.id);
      setTurns((prev) =>
        prev.map((t) =>
          t.localId === turnId
            ? {
                ...t,
                question:
                  trimmed ||
                  (savedQuestion === "[Photo Question]" ? "" : savedQuestion),
                answer: data.answer,
                subject: savedSubject,
                grade: savedGrade,
                language: savedLang,
                createdAt: data.created_at || "",
              }
            : t
        )
      );

      await Promise.all([
        loadUserHistory(currentUserId),
        loadProfilesAndActive(currentUserId, false),
      ]);
    } catch (err) {
      setErrorMessage(err.message || "Could not reach the MAGNUS AI backend server.");
    } finally {
      setIsSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const handleSelectHistory = (item) => {
    stopSpeech();
    setSpeakingTurnId(null);
    setErrorMessage("");
    setActiveHistoryId(item.id);
    setSubject(item.subject);
    setGradeLevel(item.grade_level);
    setLanguage(item.language || DEFAULT_LANGUAGE);
    setThreadTitle(truncateText(item.question));

    setTurns([
      {
        localId: nextLocalId(),
        question: item.question,
        displayQuestion: item.question,
        answer: item.answer,
        subject: item.subject,
        grade: item.grade_level,
        language: item.language || DEFAULT_LANGUAGE,
        imageDataUrl: null,
        hasImage: Boolean(item.has_image),
        imgPayload: null,
        createdAt: item.created_at || "",
      },
    ]);
    setIsSidebarOpen(false);
  };

  const handleDeleteHistoryItem = async (itemId) => {
    try {
      await deleteHistoryItem(itemId);
      setHistoryItems((prev) => prev.filter((item) => item.id !== itemId));
      if (activeHistoryId === itemId) {
        setActiveHistoryId(null);
      }
      await loadProfilesAndActive(currentUserId, false);
    } catch {
      // Ignore transient error
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm("Clear saved history for this profile?")) return;
    try {
      await clearHistory(currentUserId);
      setActiveHistoryId(null);
      setHistoryItems([]);
      await loadProfilesAndActive(currentUserId, false);
    } catch {
      // Ignore transient error
    }
  };

  const handleToggleSpeak = (turn) => {
    if (
      speakingTurnId === turn.localId &&
      window.speechSynthesis &&
      window.speechSynthesis.speaking
    ) {
      stopSpeech();
      setSpeakingTurnId(null);
      return;
    }

    speakText(turn.answer, turn.language, {
      onStart: () => setSpeakingTurnId(turn.localId),
      onEnd: () => setSpeakingTurnId(null),
    });
  };

  const handleRegenerate = (turn) => {
    if (isSubmitting) return;
    const origQuestion = turn.question || "";
    const origImg = turn.imgPayload || null;
    if ((!origQuestion || origQuestion === "[Photo Question]") && !origImg) {
      setErrorMessage(
        "Cannot regenerate a photo-only question from saved history because the original image is not stored."
      );
      return;
    }
    submitQuestion(origQuestion, {
      subject: turn.subject,
      grade: turn.grade,
      language: turn.language,
      imgPayload: origImg,
    });
  };

  const handleShareThread = async () => {
    const completedTurns = turns.filter((t) => t.answer);
    if (!completedTurns.length) return "Empty";

    const langDisplay = LANG_LABELS[language] || language;
    const lines = [
      `MAGNUS AI — ${threadTitle}`,
      `${activeProfile?.name || "Guest"} · ${subject} · ${gradeLevel} · ${langDisplay}`,
      "",
    ];
    completedTurns.forEach((turn, idx) => {
      lines.push(`Q${idx + 1}: ${turn.displayQuestion}`);
      lines.push("");
      lines.push(turn.answer);
      lines.push("");
    });

    try {
      await copyToClipboard(lines.join("\n").trim());
      return "Copied!";
    } catch {
      return "Failed";
    }
  };

  const handleSwitchProfile = async (newUserId) => {
    localStorage.setItem(USER_ID_STORAGE_KEY, String(newUserId));
    setCurrentUserId(newUserId);
    handleNewQuestion();
  };

  const handleSaveProfile = async (payload) => {
    const saved = await saveProfile(payload);
    const switchedUser = saved.id !== currentUserId;
    localStorage.setItem(USER_ID_STORAGE_KEY, String(saved.id));
    setCurrentUserId(saved.id);
    if (switchedUser) {
      handleNewQuestion();
    }
    await Promise.all([
      loadProfilesAndActive(saved.id, true),
      loadUserHistory(saved.id),
    ]);
  };

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#FAF6F0]">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNewQuestion={handleNewQuestion}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        historyItems={historyItems}
        activeHistoryId={activeHistoryId}
        onSelectHistory={handleSelectHistory}
        onDeleteHistoryItem={handleDeleteHistoryItem}
        onClearHistory={handleClearHistory}
        activeProfile={activeProfile}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-[#FAF6F0]">
        <TopBar
          threadTitle={threadTitle}
          subject={subject}
          gradeLevel={gradeLevel}
          language={language}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onShareThread={handleShareThread}
          onNewQuestion={handleNewQuestion}
        />

        <section className="custom-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto flex min-h-full w-full max-w-[760px] flex-col">
            {turns.length === 0 ? (
              <WelcomeView
                onSelectStarter={(starterSubject, prompt) =>
                  submitQuestion(prompt, {
                    subject: starterSubject,
                    grade: gradeLevel,
                    language,
                    imgPayload: null,
                  })
                }
              />
            ) : (
              <MessageThread
                turns={turns}
                isThinking={isSubmitting}
                errorMessage={errorMessage}
                speakingTurnId={speakingTurnId}
                isSubmitting={isSubmitting}
                onToggleSpeak={handleToggleSpeak}
                onRegenerate={handleRegenerate}
              />
            )}
          </div>
        </section>

        <Composer
          question={question}
          onQuestionChange={setQuestion}
          subject={subject}
          onSubjectChange={setSubject}
          gradeLevel={gradeLevel}
          onGradeChange={setGradeLevel}
          language={language}
          onLanguageChange={setLanguage}
          attachedImage={attachedImage}
          onAttachImage={setAttachedImage}
          onClearImage={() => setAttachedImage(null)}
          onImageError={(msg) => setErrorMessage(msg)}
          onSubmit={() => submitQuestion(question)}
          isSubmitting={isSubmitting}
          inputRef={inputRef}
        />
      </main>

      <ProfileModal
        isOpen={isProfileModalOpen}
        profiles={profiles}
        activeProfile={activeProfile}
        currentUserId={currentUserId}
        currentGradeLevel={gradeLevel}
        currentLanguage={language}
        onClose={() => setIsProfileModalOpen(false)}
        onSwitchProfile={handleSwitchProfile}
        onSaveProfile={handleSaveProfile}
      />
    </div>
  );
}
