/**
 * The ambient light behind every glass surface. Three very soft, very slow
 * colour fields plus a fine grain overlay. Pure CSS transforms, so it stays on
 * the compositor and costs nothing during scrolling.
 */
export function AmbientBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[var(--canvas)]" />
      <div
        className="absolute -top-[22vh] -left-[18vw] size-[70vw] max-w-[820px] rounded-full opacity-[0.85] blur-[90px] sm:blur-[130px]"
        style={{ background: 'var(--ambient-1)', animation: 'var(--animate-float-slow)' }}
      />
      <div
        className="absolute top-[28vh] -right-[20vw] size-[62vw] max-w-[720px] rounded-full opacity-70 blur-[100px] sm:blur-[140px]"
        style={{
          background: 'var(--ambient-2)',
          animation: 'var(--animate-float-slow)',
          animationDelay: '-6s',
        }}
      />
      <div
        className="absolute -bottom-[24vh] left-[18vw] size-[66vw] max-w-[760px] rounded-full opacity-60 blur-[100px] sm:blur-[140px]"
        style={{
          background: 'var(--ambient-3)',
          animation: 'var(--animate-float-slow)',
          animationDelay: '-12s',
        }}
      />
      {/* Grain keeps large gradients from banding on OLED panels. */}
      <div className="absolute inset-0 opacity-[0.035] mix-blend-overlay dark:opacity-[0.06] [background-image:url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%22160%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.85%22 numOctaves=%223%22/></filter><rect width=%22160%22 height=%22160%22 filter=%22url(%23n)%22 opacity=%220.55%22/></svg>')]" />
    </div>
  );
}
