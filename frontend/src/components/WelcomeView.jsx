import { STARTER_PROMPTS } from "../constants/curriculum";
import { FeatherNibIcon } from "./Icons";

export default function WelcomeView({ onSelectStarter }) {
  return (
    <div className="my-auto flex flex-col items-center py-6 text-center">
      <div
        className="welcome-emblem mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EAD6C4] bg-[#F0E3D5] text-[#C4552F] shadow-sm"
        aria-hidden="true"
      >
        <FeatherNibIcon size={26} />
      </div>

      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C4552F]">
        Adaptive Science Notebook
      </p>
      <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#1A1A1A] sm:text-[38px] sm:leading-[1.15]">
        What shall we{" "}
        <span className="italic font-normal text-[#C4552F]">study</span> together?
      </h2>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#6B6257]">
        Type a question, speak in English, हिंदी, or मराठी, or upload a photo of
        your textbook problem — tailored from Grade 1 to Graduation.
      </p>

      <div className="mt-8 grid w-full gap-3 text-left sm:grid-cols-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item.subject}
            type="button"
            onClick={() => onSelectStarter(item.subject, item.prompt)}
            className="starter-card"
          >
            <span className="starter-kicker">{item.subject}</span>
            <span className="starter-title">{item.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
