'use client';

import React from 'react';
import Link from 'next/link';
import { YinYangFish } from '@/components/common/YinYangFish';
import { getDictionary } from '@/lib/i18n/dict';
import { PAID_READINGS_ENABLED } from '@/lib/points/constants';

export function TarotFooter({ lang = 'zh' }: { lang?: string }) {
  const d = getDictionary(lang);
  const f = d.footer;

  return (
    <footer className="w-full bg-white border-t border-[#E4E4E7] text-[#52525B] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* 品牌简介 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-white border border-[#E4E4E7] flex items-center justify-center shadow-xs">
                <YinYangFish size={20} spin={false} glow={false} />
              </div>
              <span className="font-serif font-black text-xl text-[#171717]">YiTatro</span>
            </div>
            <p className="text-xs leading-relaxed text-[#52525B]">
              {f.brandDesc}
            </p>
            <div className="text-[11px] text-[#171717] font-serif">
              {f.intuition}
            </div>
          </div>

          {/* 占卜模式 */}
          <div>
            <h4 className="font-serif font-bold text-sm text-[#171717] mb-3">{f.channels}</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href={`/${lang}/reading`} className="hover:text-[#171717] transition-colors">
                  {f.reading}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/yes-no`} className="hover:text-[#171717] transition-colors">
                  {f.yesNo}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/love`} className="hover:text-[#171717] transition-colors">
                  {f.love}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/fortune/daily`} className="hover:text-[#171717] transition-colors">
                  {f.dailyFortune}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/fortune/seasonal`} className="hover:text-[#171717] transition-colors">
                  {f.seasonalSpread}
                </Link>
              </li>
            </ul>
          </div>

          {/* 塔罗知识库 */}
          <div>
            <h4 className="font-serif font-bold text-sm text-[#171717] mb-3">{f.knowledge}</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href={`/${lang}/cards`} className="hover:text-[#171717] transition-colors">
                  {f.deck78}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/spreads`} className="hover:text-[#171717] transition-colors">
                  {f.spreads}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/draw`} className="hover:text-[#171717] transition-colors">
                  {f.freeDraw}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/blog`} className="hover:text-[#171717] transition-colors">
                  {f.handbook}
                </Link>
              </li>
            </ul>
          </div>

          {/* 会员与支持 */}
          <div>
            <h4 className="font-serif font-bold text-sm text-[#171717] mb-3">
              {PAID_READINGS_ENABLED ? f.membership : (lang === 'en' ? 'Support' : '支持与隐私')}
            </h4>
            <ul className="space-y-2 text-xs">
              {PAID_READINGS_ENABLED ? (
                <li>
                  <Link href={`/${lang}/pricing`} className="hover:text-[#171717] transition-colors">
                    {f.pricing}
                  </Link>
                </li>
              ) : null}
              <li>
                <Link href={`/${lang}/privacy`} className="hover:text-[#171717] transition-colors">
                  {lang === 'en' ? 'Privacy Policy' : '隐私政策'}
                </Link>
              </li>
              <li>
                <span className="text-[#8A8A91]">{f.terms}</span>
              </li>
              <li>
                <span className="text-[#8A8A91]">{f.contact}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* 底部版权与免责 */}
        <div className="mt-12 pt-6 border-t border-[#E4E4E7] flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#8A8A91] gap-3">
          <p>{f.copyright}</p>
          <p className="text-center sm:text-right max-w-md">
            {lang === 'en'
              ? 'Disclaimer: Tarot divination is intended for psychological reflection, emotional companionship, and intuitive insight. It does not replace professional medical, legal, or financial advice.'
              : '免责声明：塔罗牌占卜旨在提供心灵陪伴、直觉启发与自我反思，不可替代专业心理咨询、医疗或法律财务决策。'}
          </p>
        </div>
      </div>
    </footer>
  );
}
