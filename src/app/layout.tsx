import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dar Sorpresa — Sorpresas mensuales",
  description: "Inscripción de miembros, lectura de comprobantes, 12 sorpresas el día 1 e informe el día 2.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-[#FFFBF2] text-stone-900 antialiased">{children}</body>
    </html>
  );
}
