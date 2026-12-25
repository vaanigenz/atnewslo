import { LegalShell } from "@/components/LegalShell";
import { SupportForm } from "@/components/SupportForm";

export default function Page() {
  return (
    <LegalShell title="సహాయం · Reader support">
      <p>
        వార్తలో పొరపాటు ఉంటే లింక్ లేదా వార్త కోడ్ పంపండి. For corrections, include the article link or code
        and explain what should change.
      </p>
      <SupportForm />
    </LegalShell>
  );
}
