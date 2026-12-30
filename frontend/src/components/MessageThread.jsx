import { Fragment, useEffect, useRef } from "react";
import { formatThreadSeparatorLabel, getDateKey } from "../utils/dateGroups";
import AssistantTurn from "./AssistantTurn";
import UserTurn from "./UserTurn";

export default function MessageThread({
  turns,
  isThinking,
  errorMessage,
  speakingTurnId,
  isSubmitting,
  onToggleSpeak,
  onRegenerate,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, isThinking, errorMessage]);

  let previousDateKey = null;

  return (
    <div className="space-y-6 pb-4">
      {turns.map((turn) => {
        const currentDateKey = getDateKey(turn.createdAt);
        const showSeparator = currentDateKey !== previousDateKey;
        previousDateKey = currentDateKey;

        return (
          <Fragment key={turn.localId}>
            {showSeparator && (
              <div className="thread-date-separator">
                {formatThreadSeparatorLabel(turn.createdAt)}
              </div>
            )}

            <UserTurn turn={turn} />

            {turn.answer && (
              <AssistantTurn
                turn={turn}
                isSpeaking={speakingTurnId === turn.localId}
                isSubmitting={isSubmitting}
                onToggleSpeak={onToggleSpeak}
                onRegenerate={onRegenerate}
              />
            )}
          </Fragment>
        );
      })}

      {isThinking && (
        <div className="thinking-row" aria-live="polite">
          <div className="thinking-dots">
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="thinking-label">MAGNUS AI is thinking…</span>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="error-turn" role="alert">
          Error: {errorMessage}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
