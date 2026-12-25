import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { CoursesPage } from "@/components/courses/courses-page";
import { SUBSCRIPTION_SETTING_KEYS } from "@/lib/membership/plans";
import "./courses.css";

// صفحة عامة: دورات التداول الذهبي بمحاورها وأسعارها (بدون تسجيل دخول)

export const metadata: Metadata = {
  title: "دورات التداول الذهبي | أ. منال النمري",
  description:
    "مسارات تدريبية متدرجة في التحليل الفني والأسهم والأوبشن مع أ. منال النمري: المحاور والأسعار والمتطلبات، وشرح الفرق بين الأسهم والأوبشن.",
  openGraph: {
    title: "دورات التداول الذهبي",
    description: "مسارات تدريبية متدرجة في التحليل الفني والأسهم والأوبشن مع أ. منال النمري.",
    images: ["/icon-512.png"],
  },
};

async function readWhatsapp(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", SUBSCRIPTION_SETTING_KEYS.whatsapp)
      .maybeSingle();
    const digits = String((data as { setting_value?: unknown } | null)?.setting_value ?? "").replace(/[^\d]/g, "");
    return digits.length >= 8 ? digits : null;
  } catch {
    return null;
  }
}

export default async function Page() {
  const whatsapp = await readWhatsapp();
  return <CoursesPage whatsapp={whatsapp} />;
}
