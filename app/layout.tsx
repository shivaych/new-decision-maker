export const metadata = {
  title: "Mylynk — New Decision Maker Alert",
  description: "Detects new senior HR hires at Universe Accounts and alerts Slack.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: 24 }}>
        {children}
      </body>
    </html>
  );
}
