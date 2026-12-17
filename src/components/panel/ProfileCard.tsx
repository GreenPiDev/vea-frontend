import type { ReactNode } from 'react';

interface ProfileCardProps {
  title: string;
  children: ReactNode;
  className?: string;
}

// One group of the artist profile page (account details, bio, payout account).
// Square corners on purpose (user request) — dark translucent surface so the
// page's white/brand-100 text stays readable over the panel background image.
export default function ProfileCard({ title, children, className = '' }: ProfileCardProps) {
  return (
    <section className={`flex flex-col gap-3 rounded-none border border-white/15 bg-brand-950/60 p-5 backdrop-blur-sm ${className}`}>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {children}
    </section>
  );
}
