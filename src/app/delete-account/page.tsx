import { LegalShell } from "@/components/LegalShell";
import { SupportForm } from "@/components/SupportForm";

export default function Page() {
  return (
    <LegalShell title="ఖాతా తొలగింపు · Delete account">
      <p>
        మీ ఖాతా ఈమెయిల్ నమోదు చేయండి. Request deletion of your AT@NewsLo account, profile and associated
        private data. We must verify ownership before deletion. Published journalism and records required by
        law may remain. Clear app storage separately to erase local bookmarks and settings.
      </p>
      <SupportForm deletion />
    </LegalShell>
  );
}
