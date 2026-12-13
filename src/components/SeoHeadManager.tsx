import { useEffect } from 'react';
import { resolveSeoForUrl } from '../edge/seoEngine';
import type { FrontendFaqItemConfig, Language, PublicSeoConfig } from '../types/ideaForm';

export type SeoActiveView =
  | 'home'
  | 'admin'
  | 'core'
  | 'demo'
  | 'preview'
  | 'client'
  | 'deal';

interface SeoHeadManagerProps {
  seoConfig?: PublicSeoConfig;
  lang: Language;
  activeView: SeoActiveView;
  demoId?: string | null;
  coreTab?: string | null;
  faqItems?: FrontendFaqItemConfig[];
  showFaq?: boolean;
}

function upsertMeta(attrName: 'name' | 'property', key: string, content: string): void {
  if (!content) {
    const existing = document.head.querySelector(`meta[${attrName}="${key}"]`);
    if (existing) existing.remove();
    return;
  }
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string | null): void {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.createElement('link');
  el.setAttribute('rel', 'canonical');
  el.setAttribute('href', href);
  if (!existing) document.head.appendChild(el);
}

function syncHreflangLinks(links: Array<{ hreflang: string; href: string }>): void {
  const existing = document.head.querySelectorAll('link[rel="alternate"][hreflang]');
  existing.forEach((node) => node.remove());
  for (const item of links) {
    const el = document.createElement('link');
    el.setAttribute('rel', 'alternate');
    el.setAttribute('hreflang', item.hreflang);
    el.setAttribute('href', item.href);
    document.head.appendChild(el);
  }
}

function syncJsonLdScript(graph: Record<string, unknown> | null): void {
  const staticNode = document.getElementById('static-seo-jsonld');
  const edgeNode = document.getElementById('edge-seo-jsonld');
  const appId = 'app-seo-jsonld';
  let appNode = document.getElementById(appId) as HTMLScriptElement | null;

  if (!graph) {
    if (appNode) appNode.remove();
    if (staticNode) staticNode.remove();
    if (edgeNode) edgeNode.remove();
    return;
  }

  // Keep a single clean authoritative JSON-LD block in <head>
  if (staticNode) staticNode.remove();
  if (edgeNode) edgeNode.remove();

  if (!appNode) {
    appNode = document.createElement('script');
    appNode.id = appId;
    appNode.type = 'application/ld+json';
    document.head.appendChild(appNode);
  }
  // Safe textContent assignment (never innerHTML)
  appNode.textContent = JSON.stringify(graph);
}

export function useSeoHead({
  seoConfig,
  lang,
  activeView,
  demoId,
  coreTab,
  faqItems,
  showFaq = true,
}: SeoHeadManagerProps): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (seoConfig && seoConfig.enabled === false) return;

    const origin = seoConfig?.canonicalOrigin || window.location.origin;
    let virtualPath = '/';
    if (activeView === 'admin') virtualPath = '/admin';
    else if (activeView === 'client') virtualPath = '/client/private';
    else if (activeView === 'deal') virtualPath = '/deal/private';
    else if (activeView === 'preview') virtualPath = '/preview/private';
    else if (activeView === 'demo' && demoId) virtualPath = `/demo/${demoId}`;
    else if (activeView === 'core') {
      virtualPath = coreTab && coreTab !== 'commerce' ? `/core/${coreTab}` : '/core';
    }

    const virtualUrl = new URL(virtualPath, origin);
    if (lang === 'en') {
      virtualUrl.searchParams.set('lang', 'en');
    }

    const resolved = resolveSeoForUrl(virtualUrl, seoConfig, lang);

    document.documentElement.lang = resolved.lang;
    document.title = resolved.title;

    upsertMeta('name', 'description', resolved.description);
    upsertMeta('name', 'keywords', resolved.keywords);
    upsertMeta('name', 'robots', resolved.robots);

    if (resolved.isPrivateRoute) {
      upsertCanonical(null);
      syncHreflangLinks([]);
      upsertMeta('property', 'og:title', '');
      upsertMeta('property', 'og:description', '');
      upsertMeta('property', 'og:url', '');
      upsertMeta('property', 'og:image', '');
      upsertMeta('name', 'twitter:title', '');
      upsertMeta('name', 'twitter:description', '');
      syncJsonLdScript(null);
      return;
    }

    upsertCanonical(resolved.canonicalUrl);
    syncHreflangLinks(resolved.hreflangLinks);

    upsertMeta('property', 'og:type', resolved.ogType);
    upsertMeta('property', 'og:site_name', resolved.ogSiteName);
    upsertMeta('property', 'og:locale', resolved.ogLocale);
    upsertMeta('property', 'og:title', resolved.ogTitle);
    upsertMeta('property', 'og:description', resolved.ogDescription);
    upsertMeta('property', 'og:url', resolved.ogUrl);
    upsertMeta('property', 'og:image', resolved.ogImage);
    upsertMeta('property', 'og:image:alt', resolved.ogImageAlt);

    upsertMeta('name', 'twitter:card', resolved.twitterCard);
    upsertMeta('name', 'twitter:title', resolved.ogTitle);
    upsertMeta('name', 'twitter:description', resolved.ogDescription);
    upsertMeta('name', 'twitter:image', resolved.ogImage);
    upsertMeta('name', 'twitter:site', resolved.twitterSite || '');

    upsertMeta('name', 'google-site-verification', resolved.googleSiteVerification || '');
    upsertMeta('name', 'msvalidate.01', resolved.bingSiteVerification || '');

    let finalJsonLd = resolved.jsonLdGraph;
    if (activeView === 'home' && showFaq !== false && Array.isArray(faqItems) && faqItems.length > 0) {
      const isEn = lang === 'en';
      const answeredFaqs = faqItems
        .map((item) => ({
          q: (isEn ? item.qEn || item.qVi : item.qVi || item.qEn).trim(),
          a: (isEn ? item.aEn : item.aVi).trim(),
        }))
        .filter((item) => item.q.length > 0 && item.a.length > 0);

      if (answeredFaqs.length > 0) {
        const faqNode = {
          '@type': 'FAQPage',
          '@id': `${resolved.canonicalUrl}#faq`,
          mainEntity: answeredFaqs.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.a,
            },
          })),
        };

        if (finalJsonLd && Array.isArray(finalJsonLd['@graph'])) {
          finalJsonLd = {
            ...finalJsonLd,
            '@graph': [...(finalJsonLd['@graph'] as unknown[]), faqNode],
          };
        } else if (finalJsonLd) {
          finalJsonLd = {
            '@context': 'https://schema.org',
            '@graph': [finalJsonLd, faqNode],
          };
        } else {
          finalJsonLd = {
            '@context': 'https://schema.org',
            '@graph': [faqNode],
          };
        }
      }
    }

    syncJsonLdScript(finalJsonLd);
  }, [seoConfig, lang, activeView, demoId, coreTab, faqItems, showFaq]);
}

export function SeoHeadManager(props: SeoHeadManagerProps) {
  useSeoHead(props);
  return null;
}
