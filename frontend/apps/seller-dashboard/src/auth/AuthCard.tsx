import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Form column of the authentication layout: heading, optional lead text and content. */
export function AuthCard({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="tc-auth__form">
      <div className="tc-auth__heading">
        {Icon ? (
          <span className="auth-icon" aria-hidden="true">
            <Icon size={24} />
          </span>
        ) : null}
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}
