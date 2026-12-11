import type { Metadata } from "next";
import { Atelier } from "@/components/atelier/Atelier";

export const metadata: Metadata = { title: "Atelier de création" };

export default function AtelierPage() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <Atelier />
    </>
  );
}
