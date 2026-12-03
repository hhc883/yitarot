import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { DailyTarotWidget } from '@/components/tarot/DailyTarotWidget';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildBreadcrumbJsonLd,
  buildLocalizedMetadata,
  buildWebAppJsonLd
} from '@/lib/seo/metadata';

export const instant = false;

export async function generateStaticParams() {
  return [{ lang: 'zh' }, { lang: 'en' }];
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = rawLang === 'en' ? 'en' : 'zh';
  const isEn = lang === 'en';

  return buildLocalizedMetadata({
    lang,
    routePath: '/fortune/daily',
    title: isEn
      ? 'Daily Tarot Card - Today’s Free Tarot Reading'
      : '每日一牌｜今日塔罗运势·晨间心境指引与行动觉察',
    description: isEn
      ? 'Reveal your daily tarot card for today with upright or reversed meaning, practical guidance, and a mindful reflection prompt.'
      : '每日晨起抽取一张专属今日塔罗牌，洞察今日核心能量原型、潜在提醒与清醒行动建议。',
    keywords: isEn
      ? ['Daily tarot card', 'Free daily tarot', 'Today tarot reading', 'Card of the day', 'Morning tarot']
      : ['每日一牌', '今日塔罗运势', '每日塔罗占卜', '免费抽塔罗']
  });
}

export default async function DailyFortunePage({
  params
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = rawLang === 'en' ? 'en' : 'zh';
  const isEn = lang === 'en';
  const structuredData = [
    buildBreadcrumbJsonLd(lang, [
      { name: isEn ? 'Tarot' : '塔罗专厅', path: '/west' },
      { name: isEn ? 'Daily Card' : '每日一牌', path: '/fortune/daily' }
    ]),
    buildWebAppJsonLd({
      lang,
      routePath: '/fortune/daily',
      name: isEn ? 'Daily Tarot Card' : 'YiTatro 每日一牌',
      description: isEn
        ? 'Free daily single-card tarot draw for mindfulness.'
        : '免费每日一牌塔罗晨间能量指引工具。'
    })
  ];

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-8 sm:py-12">
      <JsonLd data={structuredData} />
      <Suspense
        fallback={
          <div className="w-full max-w-3xl mx-auto px-2 sm:px-0">
            <header className="text-center mb-8">
              <span className="text-[11px] font-mono tracking-widest text-neutral-500 uppercase block mb-1">
                {isEn ? 'DAILY TAROT' : '今日灵感'}
              </span>
              <h1 className="font-serif font-black text-2xl sm:text-3xl text-black tracking-tight">
                {isEn ? 'Daily Tarot Card' : '每日塔罗运势'}
              </h1>
              <p className="text-xs sm:text-sm font-serif text-neutral-600 mt-2 max-w-md mx-auto">
                {isEn
                  ? 'Draw your morning archetype card to attune to the energetic flow of today.'
                  : '清晨抽取专属原型卡牌，倾听当下心智的能量流动与行动指引。'}
              </p>
            </header>
            <div className="py-12 text-center text-xs font-serif text-neutral-500">
              {isEn ? 'Loading daily draw...' : '加载今日牌阵...'}
            </div>
          </div>
        }
      >
        <DailyTarotWidget lang={lang} />
      </Suspense>
    </div>
  );
}
