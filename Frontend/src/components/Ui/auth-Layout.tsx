import React from 'react';
import {
  CalendarDays,
  BadgeCheck,
  FolderKanban,
  LayoutGrid,
  ListChecks,
  NotebookPen,
  Sparkles,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import halftoneBackground from '../../assets/auth-mountain-halftone.webp';
import getstarted from '../../assets/28-get-started.svg?raw';
import { ThemedSvg } from '../../lib/svg-theme';
import { PixelDivider } from './pixel-divider';


interface AuthLayoutProps {
  /* Left panel */
  eyebrow: string;
  headline: string;
  points?: string[];
  /** Optional wordmarks rendered as a 3-col logo wall at the bottom of the left panel */
  brands?: string[];

  /* Card */
  title: string;
  footer?: React.ReactNode;

  children: React.ReactNode;
}



/* Shared class names so every auth screen has identical buttons */
export const authPrimaryButton = 'auth-button auth-button--primary font-outfit';
export const authOutlineButton = 'auth-button auth-button--outline';
export const authLinkClass = 'auth-link';

export const GoogleIcon: React.FC = () => (
  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);



export const AuthDivider: React.FC = () => (
  <div className="auth-divider">
    <PixelDivider />
    <span>OR</span>
    <PixelDivider />
  </div>
);

/* Small white square with a dark border — the "selection handle" marker
   shown at frame/card corners in the reference design */
const Handle: React.FC<{ position: string }> = ({ position }) => (
  <span
    aria-hidden="true"
    className={`auth-handle pointer-events-none absolute size-[7px] ${position}`}
  />
);

const CornerHandles: React.FC = () => (
  <>
    <Handle position="-left-[4px] -top-[4px]" />
    <Handle position="-right-[4px] -top-[4px]" />
    <Handle position="-left-[4px] -bottom-[4px]" />
    <Handle position="-right-[4px] -bottom-[4px]" />
  </>
);

/* Halftone artwork behind the form */
const backgroundStyle: React.CSSProperties = {
  backgroundImage: `url(${halftoneBackground})`,
};

const featureIcons: Record<string, LucideIcon> = {
  Tasks: ListChecks,
  Calendar: CalendarDays,
  Notes: NotebookPen,
  Projects: FolderKanban,
  Focus: Timer,
  Workspaces: LayoutGrid,
};
const workspaceFeatures = ['Tasks', 'Calendar', 'Notes', 'Focus', 'Workspaces'];

const AuthLayout: React.FC<AuthLayoutProps> = ({
  eyebrow,
  headline,
  points = [],
  brands = [],
  title,
  footer,
  children,
}) => {
  const wordmarks = brands.length ? brands : workspaceFeatures;

  return (
    <main className="auth-layout">
      <section className="auth-editorial" aria-label="Your workspace">
        <div aria-hidden="true" className="auth-editorial-frame">
          <Handle position="-left-[4px] -top-[4px]" />
          <Handle position="-left-[4px] -bottom-[4px]" />
        </div>

        <div className="auth-editorial-content">
          <div className="auth-eyebrow">
            <span aria-hidden="true" className="auth-eyebrow-x auth-eyebrow-x-tl">×</span>
            <span aria-hidden="true" className="auth-eyebrow-x auth-eyebrow-x-tr">×</span>
            {eyebrow}
            <span aria-hidden="true" className="auth-eyebrow-x auth-eyebrow-x-bl">×</span>
            <span aria-hidden="true" className="auth-eyebrow-x auth-eyebrow-x-br">×</span>
          </div>
          <h2 className="auth-headline">{headline}</h2>

          <div className="auth-editorial-overview">
            {points.length > 0 && (
              <ul className="auth-benefits">
                {points.map((point) => (
                  <li key={point}>
                    <span className="auth-check">
                      <BadgeCheck size={13} strokeWidth={1} aria-hidden="true" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}
            <ThemedSvg raw={getstarted} className="auth-editorial-art" />
          </div>

          <ul
            className="auth-icon-row"
            aria-label={brands.length ? "Partners" : "Workspace features"}
          >
            {wordmarks.map((label, i) => {
              const Icon = featureIcons[label] ?? Sparkles;
              return (
                <li
                  key={label}
                  className="auth-icon-item"
                  style={{ '--i': i } as React.CSSProperties}
                >
                  <span className="auth-icon-tile" tabIndex={0} aria-label={label}>
                    <span className="auth-icon-core">
                      <Icon size={18} strokeWidth={2.25} aria-hidden="true" />
                    </span>
                  </span>
                  <span className="auth-icon-label" aria-hidden="true">{label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* =====================================================
          Right: halftone gradient + card with handles
      ====================================================== */}
      <section className="auth-form-panel" aria-labelledby="auth-form-title">
        <div className="auth-background" style={backgroundStyle} aria-hidden="true" />
        {/* Card */}
        <div className="auth-card">
          <div className="mb-6 flex w-full items-center justify-center gap-2">
            <span className="orbito-mark size-8" aria-hidden="true" />
            <span className="text-heading-1 text-black text-pretty tracking-wider">Orbito</span>
          </div>
          {/* Inner bordered box with handles wrapping the form */}
          <div className="auth-form-frame">
            <CornerHandles />
            <h1 id="auth-form-title" className="sr-only">{title}</h1>
            {children}
            {footer && (
              <footer className="auth-footer">
                <PixelDivider />
                <div>{footer}</div>
              </footer>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};

export default AuthLayout;
