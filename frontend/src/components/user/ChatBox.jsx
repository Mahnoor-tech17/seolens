import { useEffect, useRef, useState } from 'react';
import { Button } from '../common/Button.jsx';
import { Spinner } from '../common/States.jsx';
import { chatApi, getErrorMessage } from '../../services/api.js';

// Backend bhi yehi hadein lagata hai
export const MAX_MESSAGE_LENGTH = 500;
export const HISTORY_LIMIT = 6;

const STARTERS = [
  'What should I fix first?',
  'Why is my score not higher?',
  'Which issues are quick to fix?',
];

export default function ChatBox({ auditId, externalAsk = null, bodyClass = 'max-h-[28rem] min-h-40', className = '' }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [failedText, setFailedText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, pending, error]);

  // Kisi issue ke "Ask AI" icon se aane wala sawal khud bhej do
  const lastExternalId = useRef(null);
  useEffect(() => {
    if (!externalAsk || externalAsk.id === lastExternalId.current) return;
    lastExternalId.current = externalAsk.id;
    ask(externalAsk.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAsk]);

  async function ask(text, { retry = false } = {}) {
    const message = text.trim();
    if (!message || pending) return;

    const history = messages.slice(-HISTORY_LIMIT);
    if (!retry) setMessages((m) => [...m, { role: 'user', content: message }]);
    setInput('');
    setError('');
    setFailedText('');
    setPending(true);
    try {
      const data = await chatApi.send(auditId, { message, history });
      setMessages((m) => [...m, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(getErrorMessage(err));
      setFailedText(message);
    } finally {
      setPending(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    ask(input);
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      ask(input);
    }
  }

  return (
    <div className={`border border-line ${className}`}>
      <div
        className={`${bodyClass} space-y-5 overflow-y-auto px-5 py-5`}
        role="log"
        aria-live="polite"
        aria-label="Conversation about this report"
      >
        {messages.length === 0 && !pending && (
          <div>
            <p className="max-w-xl text-sm text-muted">
              Ask about this report in plain words. Answers use only the scores, issues and measurements
              from this audit.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {STARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => ask(q)}
                  className="h-9 rounded-sm border border-line px-3 text-sm transition-colors hover:bg-surface"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : ''}>
            <p
              className={`max-w-[85%] whitespace-pre-wrap break-words px-4 py-3 text-sm leading-relaxed sm:max-w-2xl ${
                m.role === 'user' ? 'bg-fg text-bg' : 'border border-line bg-surface'
              }`}
            >
              <span className="sr-only">{m.role === 'user' ? 'You: ' : 'SEOLens: '}</span>
              {m.content}
            </p>
          </div>
        ))}

        {pending && (
          <p className="inline-flex items-center gap-2 text-sm text-muted" role="status">
            <Spinner className="h-4 w-4" /> Reading the report
          </p>
        )}

        {error && (
          <div className="border border-line bg-surface px-4 py-3 text-sm" role="alert">
            <p>{error}</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => ask(failedText, { retry: true })}
              disabled={pending}
            >
              Try again
            </Button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="border-t border-line p-4">
        <label htmlFor="chat-input" className="sr-only">
          Your question
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <textarea
            id="chat-input"
            rows={2}
            maxLength={MAX_MESSAGE_LENGTH}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask a question about this audit"
            className="w-full flex-1 resize-none rounded-sm border border-line bg-bg px-3 py-2.5 text-sm placeholder:text-muted/70 focus:border-fg"
          />
          <Button type="submit" disabled={pending || !input.trim()}>
            Send
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">
          {input.length}/{MAX_MESSAGE_LENGTH}. Enter sends, Shift and Enter adds a new line.
        </p>
      </form>
    </div>
  );
}