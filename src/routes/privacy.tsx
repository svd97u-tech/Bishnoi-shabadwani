import { createFileRoute } from "@tanstack/react-router";
import { DatabaseZap, EyeOff, Lock, ShieldCheck, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/reader";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "गोपनीयता नीति (Privacy Policy) · बिश्नोई शब्दवाणी" }] }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="fade-up mx-auto w-full max-w-2xl pb-12">
      <PageHeader
        backTo="/settings"
        title="गोपनीयता नीति"
        subtitle="Privacy Policy · शून्य डेटा संग्रह"
      />

      <div className="space-y-4 px-3 pt-4 sm:px-4">
        {/* Highlight Banner */}
        <section className="rounded-3xl border border-good/30 bg-gradient-to-br from-good/10 via-surface to-surface p-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-good/15 text-good ring-1 ring-good/30">
              <ShieldCheck className="size-6" />
            </span>
            <div>
              <span className="inline-block rounded-full bg-good/15 px-2.5 py-0.5 text-[11px] font-semibold text-good">
                100% निजी एवं सुरक्षित
              </span>
              <h2 className="mt-1.5 font-serif text-xl font-semibold text-fg sm:text-2xl">
                कोई डेटा संग्रह नहीं · कोई थर्ड-पार्टी शेयरिंग नहीं
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                &ldquo;बिश्नोई शब्दवाणी&rdquo; एक पूर्णतः निःशुल्क, विज्ञापन-मुक्त आध्यात्मिक एवं
                धार्मिक साहित्य ऐप है। हम आपकी गोपनीयता का पूर्ण सम्मान करते हैं।
              </p>
            </div>
          </div>
        </section>

        {/* Core Privacy Commitments */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            {
              icon: EyeOff,
              title: "व्यक्तिगत डेटा एकत्र नहीं किया जाता",
              body: "हम आपका नाम, मोबाइल नंबर, ईमेल, लोकेशन, कॉन्टैक्ट्स, फ़ोटो या डिवाइस पहचान से जुड़ा कोई भी व्यक्तिगत डेटा एकत्र (Collect) नहीं करते।",
            },
            {
              icon: DatabaseZap,
              title: "थर्ड-पार्टी के साथ कोई साझाकरण नहीं",
              body: "हम किसी भी विज्ञापन कंपनी, एनालिटिक्स ट्रैकर या बाहरी थर्ड-पार्टी सेवा को आपका कोई भी डेटा न बेचते हैं और न ही साझा करते हैं।",
            },
            {
              icon: Smartphone,
              title: "केवल आपके डिवाइस में स्थानीय भंडारण",
              body: "आपकी जाप गिनती, ध्यान के मिनट, सहेजे गए शब्द, थीम (डार्क/लाइट) और पंचांग शहर का चयन केवल आपके फ़ोन/ब्राउज़र (Local Storage) में सुरक्षित रहता है।",
            },
            {
              icon: Lock,
              title: "विज्ञापन व ट्रैकिंग से पूर्णतः मुक्त",
              body: "इस ऐप में कोई भी विज्ञापन SDK, व्यवहारिक ट्रैकिंग कुकी या पृष्ठभूमि निगरानी कोड नहीं है। बिना लॉगिन के पूरा ऐप उपयोग किया जा सकता है।",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="card-elevated p-4">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/15 text-accent">
                  <Icon className="size-4.5" />
                </span>
                <h3 className="mt-2.5 font-serif text-base font-semibold text-fg">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
              </div>
            );
          })}
        </section>

        {/* Simple Clear Content & Copyright Notice */}
        <section className="card-elevated space-y-3 border border-gold/30 p-4 text-xs leading-relaxed text-fg/90 sm:text-sm">
          <h3 className="font-serif text-base font-semibold text-fg">
            सामग्री व कॉपीराइट सूचना
          </h3>
          <ul className="space-y-2.5">
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-fg">सार्वजनिक व पारंपरिक स्रोत:</strong> इस ऐप की शब्दवाणी, मंत्र, आरती, भजन, साखियाँ और इतिहास पारंपरिक ग्रंथों, सार्वजनिक स्रोतों व समाज के सहयोग से जुटाए गए हैं।
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-fg">पूरी तरह निःशुल्क सेवा:</strong> यह मंच केवल धर्म-साहित्य की सेवा के लिए बनाया गया है — इसमें कोई विज्ञापन या व्यावसायिक कमाई का उद्देश्य नहीं है।
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-fg">सुधार या आपत्ति पर तुरंत कार्रवाई:</strong> शुद्धता का पूरा ध्यान रखा गया है; फिर भी कहीं कोई त्रुटि दिखे या किसी लेखक/संस्था को कोई आपत्ति हो, तो कृपया हमें बताएँ — उसे तुरंत सुधारा या हटाया जाएगा।
              </span>
            </li>
          </ul>
        </section>

        {/* Additional Transparency Note */}
        <section className="card-elevated space-y-2.5 p-4 text-xs leading-relaxed text-muted sm:text-sm">
          <h3 className="font-serif text-base font-semibold text-fg">
            बाहरी लिंक एवं स्वेच्छा से संपर्क
          </h3>
          <p>
            यदि आप स्वयं &ldquo;सहयोग व सुझाव&rdquo; अनुभाग से डेवलपर को ईमेल भेजते हैं या स्वेच्छा
            से अपने UPI ऐप (जैसे PhonePe, Google Pay, Paytm, BHIM) के माध्यम से सेवा-सहयोग करते
            हैं, तो वह प्रक्रिया आपके अपने ईमेल या UPI ऐप द्वारा संचालित होती है। यह ऐप कोई भी
            भुगतान विवरण, कार्ड नंबर या बैंक जानकारी संग्रहीत नहीं करता।
          </p>
          <p className="border-t border-line/60 pt-2.5 text-[11px] text-muted">
            अंतिम अद्यतन: 2026 · बिश्नोई शब्दवाणी (निःशुल्क धर्म-साहित्य सेवा)
          </p>
        </section>
      </div>
    </main>
  );
}
