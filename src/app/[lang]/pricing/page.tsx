import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTAINER } from '@/components/site/constants';
import { PricingCards } from '@/components/site/PricingCards';
import { JsonLd } from '@/components/seo/JsonLd';
import { PAID_READINGS_ENABLED } from '@/lib/points/constants';
import { buildBreadcrumbJsonLd, buildLocalizedMetadata } from '@/lib/seo/metadata';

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

  if (!PAID_READINGS_ENABLED) {
    return buildLocalizedMetadata({
      lang,
      routePath: '/pricing',
      title: isEn ? 'Free AI Readings — YiTatro' : '免费 AI 测算开放中｜YiTatro',
      description: isEn
        ? 'All AI I Ching, BaZi, and Tarot readings on YiTatro are currently free to use.'
        : 'YiTatro 现已开放免费 AI 易经八字与塔罗测算体验。',
      noIndex: true
    });
  }

  return buildLocalizedMetadata({
    lang,
    routePath: '/pricing',
    title: isEn
      ? 'Points & Membership Plans - Deep AI Readings'
      : '积分与会员方案｜AI 深度占卜与多轮追问权益',
    description: isEn
      ? 'Purchase YiTatro points or redeem an official code for deep AI hexagram, BaZi, and tarot readings with multi-turn follow-up.'
      : '查看 YiTatro 积分套餐与兑换方式，解锁 AI 深度六爻解卦、八字详批、塔罗牌阵追问与视觉识卦权益。',
    keywords: isEn
      ? ['YiTatro pricing', 'Tarot points', 'AI divination membership']
      : ['YiTatro 价格', '积分购买', '会员方案', 'AI占卜积分']
  });
}

export default async function PricingPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: rawLang } = await params;
  const lang = rawLang === 'en' ? 'en' : 'zh';
  const isEn = lang === 'en';

  if (!PAID_READINGS_ENABLED) {
    return (
      <div className="w-full">
        <section className={`${CONTAINER} pb-20 pt-16 sm:pt-24 lg:pb-[120px] lg:pt-[136px]`}>
          <div className="mkt-rise max-w-[60ch]">
            <h1 className="font-serif text-[clamp(30px,4vw,52px)] font-normal leading-[1.1] tracking-[-0.01em] text-ink">
              {isEn ? 'AI readings are currently free' : 'AI 测算现已免费开放'}
            </h1>
            <p className="mt-6 text-[15px] leading-[1.7] text-soft">
              {isEn
                ? 'Sign in to get a reading or ask a follow-up.'
                : '登录后即可免费解读和追问。'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/${lang}/east`}
                className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-[13.5px] font-medium text-white transition-opacity hover:opacity-85"
              >
                {isEn ? 'Explore I Ching & BaZi' : '前往易经与八字'}
              </Link>
              <Link
                href={`/${lang}/west`}
                className="inline-flex h-11 items-center justify-center rounded-full border border-ink bg-white px-6 text-[13.5px] font-medium text-ink transition-colors hover:bg-mist"
              >
                {isEn ? 'Explore Tarot' : '前往塔罗占卜'}
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const breadcrumb = buildBreadcrumbJsonLd(lang, [
    { name: isEn ? 'Pricing' : '会员与积分', path: '/pricing' }
  ]);

  return (
    <div className="w-full">
      <JsonLd data={breadcrumb} />
      <section className={`${CONTAINER} pb-16 pt-16 sm:pt-24 lg:pb-24 lg:pt-[136px]`}>
        <div className="mkt-rise">
          <p className="font-display text-[11px] tracking-[0.32em] text-whisper sm:text-[12px]">
            POINTS
          </p>
          <h1 className="mt-4 font-serif text-[clamp(30px,4vw,52px)] font-normal leading-[1.1] tracking-[-0.01em] text-ink">
            {isEn ? 'Buy points' : '购买积分'}
          </h1>
          <p className="mt-6 max-w-[56ch] text-[15px] leading-[1.7] text-soft">
            {isEn
              ? 'Choose a payment region to see its currency and checkout options. You can also redeem an official code.'
              : '选择支付地区，查看对应币种与结算方式。已有官方兑换码也可直接兑换。'}
          </p>
        </div>
      </section>

      <section className="w-full">
        <div className={`${CONTAINER} pb-20 lg:pb-[120px]`}>
          <PricingCards lang={lang} />
        </div>
      </section>
    </div>
  );
}
