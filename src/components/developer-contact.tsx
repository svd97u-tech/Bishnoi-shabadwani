import { Check, Copy, Mail, Send, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

const MAIL_TOPICS = [
  {
    id: "शब्द / मंत्र सुधार",
    label: "शब्द / मंत्र सुधार",
    defaultHeadline: "शब्दवाणी, मंत्र या आरती में सुधार सुझाव",
    placeholder: "कृपया शब्द संख्या या भजन का नाम और सही पाठ लिखें…",
  },
  {
    id: "नया भजन / साखी",
    label: "नया भजन / साखी",
    defaultHeadline: "ऐप में नया भजन, साखी या प्रसंग जोड़ने हेतु",
    placeholder: "भजन/साखी का शीर्षक व पूरा पाठ यहाँ लिखें…",
  },
  {
    id: "ऐप सुझाव / मदद",
    label: "ऐप सुझाव / मदद",
    defaultHeadline: "बिश्नोई शब्दवाणी ऐप प्रतिक्रिया व सुझाव",
    placeholder: "ऐप के बारे में अपना सुझाव, समस्या या अनुभव लिखें…",
  },
  {
    id: "संपर्क / सेवा",
    label: "अन्य संपर्क",
    defaultHeadline: "डेवलपर से सीधा संपर्क संदेश",
    placeholder: "अपना संदेश विस्तार से लिखें…",
  },
] as const;

export type MailTopicId = (typeof MAIL_TOPICS)[number]["id"];

export function isValidEmailAddress(value: string): boolean {
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * In-app automated developer contact composer.
 * Collects sender name, optional city/contact, topic, auto-generated headline, and message body,
 * then opens the device's default Mail app via `mailto:` with subject & body pre-filled.
 */
export function DeveloperMailComposer({
  developerEmail,
  appVersion,
  defaultTopic = "ऐप सुझाव / मदद",
  compact = false,
}: {
  developerEmail: string;
  appVersion: string;
  defaultTopic?: MailTopicId;
  compact?: boolean;
}) {
  const initialTopic =
    MAIL_TOPICS.find((t) => t.id === defaultTopic) ?? MAIL_TOPICS[2];

  const [topic, setTopic] = useState<MailTopicId>(initialTopic.id);
  const [senderName, setSenderName] = useState("");
  const [senderContact, setSenderContact] = useState("");
  const [headline, setHeadline] = useState<string>(initialTopic.defaultHeadline);
  const [headlineEdited, setHeadlineEdited] = useState(false);
  const [details, setDetails] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const activeTopic =
    MAIL_TOPICS.find((t) => t.id === topic) ?? MAIL_TOPICS[0];

  const validRecipient = useMemo(
    () => (isValidEmailAddress(developerEmail) ? developerEmail.trim() : ""),
    [developerEmail],
  );

  const builtMail = useMemo(() => {
    const cleanHeadline = (headline.trim() || activeTopic.defaultHeadline).trim();
    const subject = `[बिश्नोई शब्दवाणी] ${activeTopic.label}: ${cleanHeadline}`;
    const bodyLines = [
      "॥ निवण प्रणाम ॥",
      "",
      `नाम: ${senderName.trim() || "श्रद्धालु पाठक"}`,
      senderContact.trim() ? `मोबाइल नंबर: ${senderContact.trim()}` : null,
      `विषय श्रेणी: ${activeTopic.label}`,
      `हेडलाइन: ${cleanHeadline}`,
      "",
      "विवरण:",
      details.trim() || "(यहाँ अपना विवरण लिखें)",
      "",
      "---",
      `ऐप वर्ज़न: ${appVersion}`,
      "वेबसाइट: https://bishnoi-shabadwani.vercel.app",
    ].filter((line): line is string => line !== null);

    const body = bodyLines.join("\n");
    const mailto = `mailto:${encodeURIComponent(validRecipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { subject, body, mailto };
  }, [
    activeTopic.defaultHeadline,
    activeTopic.label,
    appVersion,
    details,
    headline,
    senderContact,
    senderName,
    validRecipient,
  ]);

  const handleTopicPick = (next: (typeof MAIL_TOPICS)[number]) => {
    setTopic(next.id);
    if (!headlineEdited || !headline.trim()) {
      setHeadline(next.defaultHeadline);
    }
    setErrorMsg("");
    setStatusMsg("");
  };

  const handleOpenMail = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (!senderName.trim() && !details.trim()) {
      setErrorMsg("कृपया कम से कम अपना नाम या संदेश विवरण लिखें।");
      return;
    }

    setStatusMsg("मेल बॉक्स खुल रहा है — विषय व विवरण अपने आप भर गए हैं ✓");
    window.location.href = builtMail.mailto;
  };

  const handleCopyMessage = () => {
    const full = `विषय: ${builtMail.subject}\n\n${builtMail.body}`;
    void navigator.clipboard
      ?.writeText(full)
      .then(() => {
        setCopied(true);
        setStatusMsg("पूरा विषय व संदेश कॉपी हो गया ✓");
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => undefined);
  };

  return (
    <form
      onSubmit={handleOpenMail}
      className={`rounded-2xl border border-gold/25 bg-surface-2/65 ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      } space-y-3`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
            <Mail className="size-4" />
          </span>
          <div>
            <h3 className="font-serif text-base font-medium text-fg sm:text-lg">
              डेवलपर को सीधा संदेश / सुझाव भेजें
            </h3>
            <p className="text-[11px] text-muted">
              विवरण भरकर सेंड दबाएँ — विषय व हेडलाइन अपने आप मेल बॉक्स में भर जाएँगे
            </p>
          </div>
        </div>
        {validRecipient ? (
          <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line">
            ईमेल: {validRecipient}
          </span>
        ) : null}
      </div>

      {/* Topic Selector */}
      <div>
        <span className="mb-1.5 block text-[11px] font-medium text-muted">
          1. विषय चुनें (ऑटो हेडलाइन के लिए)
        </span>
        <div className="flex flex-wrap gap-1.5">
          {MAIL_TOPICS.map((item) => {
            const on = topic === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTopicPick(item)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                  on
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "bg-surface text-fg ring-1 ring-line hover:bg-surface-2"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Name + City/Phone */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-muted">2. आपका नाम</span>
          <input
            type="text"
            value={senderName}
            onChange={(e) => {
              setSenderName(e.target.value);
              setErrorMsg("");
            }}
            placeholder="अपना नाम लिखें..."
            className="w-full rounded-xl bg-surface px-3 py-2.5 text-sm text-fg ring-1 ring-line outline-none transition-shadow placeholder:text-muted/70 focus:ring-2 focus:ring-accent"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-muted">
            मोबाइल नंबर (ऐच्छिक)
          </span>
          <input
            type="tel"
            inputMode="tel"
            value={senderContact}
            onChange={(e) => setSenderContact(e.target.value)}
            placeholder="मोबाइल नंबर लिखें..."
            className="w-full rounded-xl bg-surface px-3 py-2.5 text-sm text-fg ring-1 ring-line outline-none transition-shadow placeholder:text-muted/70 focus:ring-2 focus:ring-accent"
          />
        </label>
      </div>

      {/* Auto Headline / Subject */}
      <label className="block">
        <span className="mb-1 flex items-center justify-between gap-2 text-[11px] font-medium text-muted">
          <span>3. मुख्य हेडलाइन (Subject · स्वतः निर्मित)</span>
          <span className="inline-flex items-center gap-1 text-[10px] text-gold">
            <Sparkles className="size-2.5" />
            ऑटो-फिल
          </span>
        </span>
        <input
          type="text"
          value={headline}
          onChange={(e) => {
            setHeadline(e.target.value);
            setHeadlineEdited(true);
          }}
          placeholder={activeTopic.defaultHeadline}
          className="w-full rounded-xl bg-surface px-3 py-2.5 text-sm font-medium text-fg ring-1 ring-line outline-none transition-shadow placeholder:text-muted/70 focus:ring-2 focus:ring-accent"
        />
      </label>

      {/* Details */}
      <label className="block">
        <span className="mb-1 block text-[11px] font-medium text-muted">4. पूरा विवरण / संदेश</span>
        <textarea
          rows={compact ? 3 : 4}
          value={details}
          onChange={(e) => {
            setDetails(e.target.value);
            setErrorMsg("");
          }}
          placeholder={activeTopic.placeholder}
          className="w-full rounded-xl bg-surface px-3 py-2.5 text-sm text-fg ring-1 ring-line outline-none transition-shadow placeholder:text-muted/70 focus:ring-2 focus:ring-accent"
        />
      </label>

      {/* Auto Subject Preview */}
      <div className="rounded-xl bg-surface/80 px-3 py-2 text-[11px] text-muted ring-1 ring-line/70">
        <span className="font-semibold text-gold">मेल विषय (Subject): </span>
        <span className="text-fg">{builtMail.subject}</span>
      </div>

      {errorMsg ? <p className="text-xs font-medium text-bad">{errorMsg}</p> : null}
      {statusMsg ? <p className="text-xs font-medium text-good">{statusMsg}</p> : null}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="submit"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#e57235] to-[#b83f16] px-4 py-2.5 text-sm font-semibold text-white shadow-sm ring-1 ring-gold/40 transition-transform active:scale-[0.98]"
        >
          <Send className="size-4" />
          <span>मेल बॉक्स में सेंड करें</span>
        </button>

        <button
          type="button"
          onClick={handleCopyMessage}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-surface px-3.5 py-2.5 text-xs font-medium text-fg ring-1 ring-line transition-colors hover:bg-surface-2"
        >
          {copied ? <Check className="size-3.5 text-good" /> : <Copy className="size-3.5 text-accent" />}
          <span>{copied ? "कॉपी हुआ" : "कॉपी"}</span>
        </button>
      </div>
    </form>
  );
}
