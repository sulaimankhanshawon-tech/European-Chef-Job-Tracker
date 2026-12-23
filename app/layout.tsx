import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "European Chef Job Tracker",
  description: "Track verified European chef vacancies, sponsorship evidence and applications."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}