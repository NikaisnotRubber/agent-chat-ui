import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Simple LangGraph Backend",
    description: "Simplified LangGraph backend with embedding-based context agent",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    );
}
