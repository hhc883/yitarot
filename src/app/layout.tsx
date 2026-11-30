import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { PointsGateProvider } from '@/components/site/PointsGateProvider';
import { JsonLd } from '@/components/seo/JsonLd';
import { getSiteUrl } from '@/lib/seo/site-url';

const GTM_ID = 'GTM-K5W4WBMT';
const isProduction = process.env.NODE_ENV === 'production';
const gtmBootstrapScript = `
  (function () {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      'gtm.start': Date.now(),
      event: 'gtm.js'
    });

    const gtmScript = document.createElement('script');
    gtmScript.async = true;
    gtmScript.src = 'https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';
    document.head.appendChild(gtmScript);
  })();
`.trim();

const siteUrl = getSiteUrl();

const globalStructuredData = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'YiTatro',
    url: siteUrl,
    description:
      'YiTatro 汇聚东方周易（八字排盘、六爻铜钱神谕、生肖纳音）与西方经典韦特塔罗，提供即时命理解读与自我认知镜像。'
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'YiTatro',
    url: siteUrl,
    inLanguage: ['zh-CN', 'en-US'],
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/zh/cards?q={search_term_string}`,
      'query-input': 'required name=search_term_string'
    }
  }
];

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'YiTatro｜周易·八字·塔罗 AI 命理 - 在线占卜与自我认知镜像',
    template: '%s | YiTatro'
  },
  description:
    'YiTatro 汇聚东方周易（八字排盘、六爻铜钱神谕、生肖纳音）与西方经典韦特塔罗，结合现代深度心理学，为你提供清澈、深邃的即时命理解读与自我认知镜像。',
  keywords: [
    'YiTatro',
    '周易起卦',
    '八字排盘',
    '六爻占卜',
    'AI塔罗',
    'AI塔罗占卜',
    '在线塔罗牌',
    '爱情塔罗',
    '是否塔罗',
    '每日运势塔罗',
    '78张牌义',
    '塔罗牌阵',
    '凯尔特十字',
    '荣格心理学塔罗',
    'Tarot reading',
    'Free tarot'
  ],
  authors: [{ name: 'YiTatro 团队' }],
  creator: 'YiTatro',
  alternates: {
    canonical: '/',
    languages: {
      'zh-CN': '/zh',
      'en-US': '/en',
      'x-default': '/zh'
    }
  },
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    alternateLocale: ['en_US'],
    url: `${siteUrl}/zh`,
    siteName: 'YiTatro',
    title: 'YiTatro｜周易·八字·塔罗 AI 命理 - 在线占卜与自我认知镜像',
    description:
      'YiTatro 汇聚东方周易与西方经典韦特塔罗，为你提供温润治愈的心灵指引与决策参考。'
  },
  twitter: {
    card: 'summary_large_image',
    title: 'YiTatro｜东方周易与西方塔罗 AI 命理',
    description: '心里有件事，问问卦或牌吧。你的全天候 AI 命理与潜意识导师。'
  }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <head>
        {isProduction ? (
          <Script id="google-tag-manager" strategy="beforeInteractive">
            {gtmBootstrapScript}
          </Script>
        ) : null}
      </head>
      <body className="min-h-full flex flex-col bg-white text-ink selection:bg-ink selection:text-white">
        {isProduction ? (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height="0"
              width="0"
              title="Google Tag Manager"
              style={{ display: 'none', visibility: 'hidden' }}
            />
          </noscript>
        ) : null}
        <JsonLd data={globalStructuredData} />
        <PointsGateProvider>{children}</PointsGateProvider>
      </body>
    </html>
  );
}
