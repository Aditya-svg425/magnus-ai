import { useEffect, useRef, useState } from "react";
import {
  GRADE_LEVELS,
  LANGUAGES,
  MAX_IMAGE_BYTES,
  SUBJECTS,
} from "../constants/curriculum";
import { getSpeechRecognitionClass } from "../utils/speech";
import {
  ArrowUpIcon,
  ChevronDownIcon,
  MicIcon,
  PaperclipIcon,
} from "./Icons";

const DEFAULT_HINT = "Press Enter to send · Shift + Enter for new line";

export default function Composer({
  question,
  onQuestionChange,
  subject,
  onSubjectChange,
  gradeLevel,
  onGradeChange,
  language,
  onLanguageChange,
  attachedImage,
  onAttachImage,
  onClearImage,
  onImageError,
  onSubmit,
  isSubmitting,
  inputRef,
}) {
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const [hintText, setHintText] = useState(DEFAULT_HINT);

  useEffect(() => {
    const el = inputRef?.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [question, inputRef]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
    };
  }, []);

  const compressIfNeeded = (file, dataUrl) =>
    new Promise((resolve) => {
      const targetMaxBytes = 2.5 * 1024 * 1024;
      if (file.size <= targetMaxBytes) {
        resolve({ dataUrl, mimeType: file.type || "image/png" });
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve({ dataUrl: compressedUrl, mimeType: "image/jpeg" });
      };
      img.onerror = () =>
        resolve({ dataUrl, mimeType: file.type || "image/png" });
      img.src = dataUrl;
    });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      onImageError("Please choose an image smaller than 8 MB.");
      onClearImage();
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const { dataUrl, mimeType } = await compressIfNeeded(file, reader.result);
      const base64 = String(dataUrl).split(",")[1];
      onAttachImage({
        base64,
        mimeType,
        dataUrl,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleToggleVoice = () => {
    const SpeechRecognition = getSpeechRecognitionClass();
    if (!SpeechRecognition) {
      setHintText("Voice input works best in Google Chrome or Microsoft Edge.");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const langObj = LANGUAGES.find((l) => l.value === language);
    const recognition = new SpeechRecognition();
    recognition.lang = langObj?.locale || "en-IN";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = question ? `${question} ` : "";

    recognition.onstart = () => {
      setIsListening(true);
      setHintText(`Listening in ${language}… speak your question now.`);
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += `${piece} `;
        } else {
          interim += piece;
        }
      }
      onQuestionChange((finalTranscript + interim).trim());
    };

    recognition.onerror = () => {
      setHintText(
        "Could not hear voice clearly. Try again or check mic permission."
      );
    };

    recognition.onend = () => {
      setIsListening(false);
      setHintText(DEFAULT_HINT);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="glass-composer sticky bottom-0 z-20 px-4 pb-3 pt-2 sm:px-6">
      <div className="mx-auto w-full max-w-[760px]">
        {attachedImage && (
          <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-[#EAD6C4] bg-[#F0E3D5] px-3 py-2">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={attachedImage.dataUrl}
                alt="Attached question preview"
                className="h-10 w-10 rounded-lg border border-[#E7DCCC] object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#1A1A1A]">
                  {attachedImage.name}
                </p>
                <p className="text-[11px] text-[#6B6257]">
                  Photo attached — ready to solve
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearImage();
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="rounded-lg border border-[#E7DCCC] bg-[#FAF6F0] px-2.5 py-1 text-xs font-medium text-[#6B6257] transition hover:border-[#C4552F] hover:text-[#A8421F]"
            >
              Remove
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="composer-card flex flex-col rounded-2xl border border-[#E7DCCC] bg-white/95 p-3 transition focus-within:border-[#C4552F]/70"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <textarea
            ref={inputRef}
            rows={1}
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a science question, attach a photo, or use voice..."
            aria-label="Ask a science question"
            className="max-h-40 w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-relaxed text-[#1A1A1A] placeholder-[#6B6257]/70 outline-none"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7DCCC]/70 pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach question photo (up to 8 MB)"
                aria-label="Attach photo"
                className="composer-icon-btn"
              >
                <PaperclipIcon size={15} />
              </button>

              <button
                type="button"
                onClick={handleToggleVoice}
                title="Ask with voice"
                aria-label="Voice input"
                className={`composer-icon-btn ${isListening ? "listening" : ""}`}
              >
                <MicIcon size={15} />
              </button>

              {/* Subject Selector Pill */}
              <div className="pill-select-wrap" title="Select Science Subject">
                <span className="pill-dot" aria-hidden="true" />
                <select
                  aria-label="Subject"
                  value={subject}
                  onChange={(e) => onSubjectChange(e.target.value)}
                  className="pill-select"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={11} className="pill-caret" />
              </div>

              {/* Grade Level Selector Pill */}
              <div className="pill-select-wrap" title="Select Education Level">
                <select
                  aria-label="Education Level"
                  value={gradeLevel}
                  onChange={(e) => onGradeChange(e.target.value)}
                  className="pill-select"
                >
                  {GRADE_LEVELS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={11} className="pill-caret" />
              </div>

              {/* Language Selector Pill */}
              <div className="pill-select-wrap" title="Select Response Language">
                <select
                  aria-label="Response Language"
                  value={language}
                  onChange={(e) => onLanguageChange(e.target.value)}
                  className="pill-select"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={11} className="pill-caret" />
              </div>
            </div>

            <div className="ml-auto flex items-center gap-2.5">
              <span className="hidden text-[11px] font-medium text-[#6B6257]/80 sm:inline">
                ⏎ to send
              </span>
              <button
                type="submit"
                disabled={isSubmitting}
                title="Send question"
                aria-label="Send question"
                className="send-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#C4552F] text-[#FAF6F0] shadow-sm transition hover:bg-[#A8421F] disabled:opacity-45"
              >
                <ArrowUpIcon size={16} />
              </button>
            </div>
          </div>
        </form>

        <div className="mt-2 flex flex-col items-center gap-0.5 text-center text-[11px] text-[#6B6257]">
          <p>{hintText}</p>
          <p className="text-[#6B6257]/80">
            MAGNUS AI adapts to your grade level · Double-check important
            formulas.
          </p>
        </div>
      </div>
    </div>
  );
}
