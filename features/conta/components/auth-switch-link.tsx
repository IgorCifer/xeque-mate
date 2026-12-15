import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function AuthSwitchLink({
  href,
  icon,
  question,
  action,
}: {
  href: string;
  icon: ReactNode;
  question: string;
  action: string;
}) {
  return (
    <div className="border-t border-white/15 pt-6">
      <Link
        href={href}
        className="group flex items-center gap-4 rounded-md border border-white/10 bg-white/5 p-4 text-white backdrop-blur-sm transition hover:bg-white/10"
      >
        <span className="text-brand-400 [&_svg]:size-5">{icon}</span>
        <span className="flex-1 text-sm">
          <span className="block text-white/80">{question}</span>
          <span className="block font-semibold text-brand-400">{action}</span>
        </span>
        <ChevronRight className="size-4 text-white/50 transition group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}
