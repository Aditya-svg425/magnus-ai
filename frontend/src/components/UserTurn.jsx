import { LANG_LABELS } from "../constants/curriculum";

export default function UserTurn({ turn }) {
  const langLabel = LANG_LABELS[turn.language] || turn.language;
  const metaText = `${turn.subject} · ${turn.grade} · ${langLabel}${
    !turn.imageDataUrl && turn.hasImage ? " · Photo attached" : ""
  }`;

  return (
    <div className="user-turn">
      <div className="user-bubble">
        <div className="user-bubble-meta">{metaText}</div>
        {turn.imageDataUrl && (
          <img
            src={turn.imageDataUrl}
            alt="Uploaded question"
            className="user-bubble-image"
          />
        )}
        <div className="whitespace-pre-wrap leading-relaxed">
          {turn.displayQuestion || "Solve and explain the attached photo."}
        </div>
      </div>
    </div>
  );
}
