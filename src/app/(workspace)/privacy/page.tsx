import type { Metadata } from "next";
import { PrivacyWorkspace } from "@/components/privacy-workspace";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return <PrivacyWorkspace />;
}
