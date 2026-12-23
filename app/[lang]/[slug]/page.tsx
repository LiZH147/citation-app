import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { getTranslations } from "@/app/lib/translations";
import { getLongform, getLongformPage, LONGFORM_SLUGS } from "@/app/lib/longform";
import { absoluteUrl, hreflangAlternates } from "@/app/lib/seo";
import Header from "@/app/components/Header";
import Footer from "@/app/components/Footer";
import LanguageSwitcher from "@/app/components/LanguageSwitcher";
import LongformArticle from "@/app/components/LongformArticle";
import Converter, { type ConverterInitialFormat } from "@/app/components/Converter";

type Params = { lang: string; slug: string };

export async function generateStaticParams(): Promise<Params[]> {
  const langs = ["zh", "en"];
  return langs.flatMap((lang) => LONGFORM_SLUGS.map((slug) => ({ lang, slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const page = getLongformPage(lang, slug);
  if (!page) return {};

  const url = absoluteUrl(`/${lang}/${slug}`);
  const isZh = lang === "zh";

  return {
    title: page.title,
    description: page.description,
    alternates: {
      canonical: url,
      languages: hreflangAlternates(`/${slug}`),
    },
    openGraph: {
      type: "article",
      title: page.title,
      description: page.description,
      url,
      siteName: "ConvertGB",
      locale: isZh ? "zh_CN" : "en_US",
      alternateLocale: isZh ? ["en_US"] : ["zh_CN"],
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: page.h1 }],
      publishedTime: page.updated,
      modifiedTime: page.updated,
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: ["/opengraph-image"],
    },
    other: { "article:modified_time": page.updated },
  };
}

export default async function LongformPageRoute({
  params,
}: {
  params: Promise<Params>;
}) {
  "use cache";
  cacheLife("max");

  const { lang, slug } = await params;
  const page = getLongformPage(lang, slug);
  if (!page) notFound();

  const t = getTranslations(lang);
  const set = getLongform(lang);

  const navLinks = LONGFORM_SLUGS.map((s) => ({
    href: `/${lang}/${s}`,
    label: set[s].h1,
  }));

  const related = page.relatedSlugs
    .filter((s) => s !== page.slug)
    .slice(0, 3)
    .map((s) => ({ href: `/${lang}/${s}`, label: set[s].h1 }));

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        t={t}
        langSwitcher={<LanguageSwitcher currentLang={lang} />}
        navLinks={navLinks}
        showHero={false}
      />
      <main className="flex-1">
        <LongformArticle page={page} lang={lang} related={related}>
          <Converter t={t} lang={lang} initialFormat={initialFormatForSlug(slug)} embedded />
        </LongformArticle>
      </main>
      <Footer t={t} />
    </div>
  );
}

/**
 * 按 slug 预设内嵌转换器的初始输出格式，让用户落地即可粘贴转换（首屏即工具）。
 * batch-convert-bibtex 不预设：批量粘贴 .bib 的目标通常是排好格式的参考文献，
 * 用语言默认格式（en=APA、zh=GB/T 7714）比 BibTeX 对照视图更顺手。
 */
function initialFormatForSlug(slug: string): ConverterInitialFormat | undefined {
  if (slug.endsWith("to-apa")) return "apa";
  if (slug.endsWith("to-mla")) return "mla";
  if (slug.endsWith("to-chicago")) return "chicago-author-date";
  if (slug.endsWith("to-harvard")) return "harvard";
  if (slug.endsWith("to-ieee")) return "ieee";
  if (slug.endsWith("to-gb7714")) return "gb7714";
  if (slug.endsWith("to-bibtex")) return "bibtex";
  if (slug === "gb7714-format" || slug === "zotero-gb7714") return "gb7714";
  return undefined;
}
