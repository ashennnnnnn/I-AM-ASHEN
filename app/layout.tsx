import "./globals.css";
export const metadata = {
  title: "ASHEN — Bhavya Bhardwaj",
  description: "Videos, collaborations, projects and gaming setup from ASHEN.",
  icons: { icon: "/mascot.webp" },
};
export const viewport = {
  colorScheme: "dark",
  themeColor: "#10091c",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
