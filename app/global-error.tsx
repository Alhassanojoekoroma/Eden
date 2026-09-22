'use client';

/**
 * Last-resort boundary. Renders its own document because the root layout has
 * failed, so it uses inline styles rather than the design-system classes.
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          background: '#F7F7F8',
          color: '#101014',
          fontFamily: 'Inter, Arial, system-ui, sans-serif',
        }}
      >
        <main style={{ maxWidth: '32rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.75rem', letterSpacing: '-0.03em', margin: 0 }}>
            PastPaper Salone could not load
          </h1>
          <p style={{ marginTop: '12px', lineHeight: 1.6, color: '#6D6A72' }}>
            Something went wrong before the page could start. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: '24px',
              minHeight: '44px',
              padding: '0 20px',
              borderRadius: '8px',
              border: 0,
              background: '#5B43FF',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
