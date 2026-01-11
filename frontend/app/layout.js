import "./globals.css";

export const metadata = {
  title: "AI Debugging Assistant",
  description: "Paste an error/stack trace/logs → get ranked root causes, verification commands, and minimal fixes."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
