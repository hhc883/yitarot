'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PAID_READINGS_ENABLED } from '@/lib/points/constants';

interface SubNavItem {
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  href: string;
}

interface NavSection {
  key: string;
  titleZh: string;
  titleEn: string;
  href: string;
  subItems: SubNavItem[];
}

export function TarotNavbar({ lang = 'zh' }: { lang?: string }) {
  const pathname = usePathname();
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileExpandedSection, setMobileExpandedSection] = useState<string | null>(null);
  const leaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 极简线性导航结构 (去标语、去次要标签、内容直达)
  const navSections: NavSection[] = [
    {
      key: 'home',
      titleZh: '首页',
      titleEn: 'Home',
      href: `/${lang}`,
      subItems: []
    },
    {
      key: 'eastern',
      titleZh: '八字命理',
      titleEn: 'BaZi',
      href: `/${lang}/east`,
      subItems: [
        {
          titleZh: '四柱八字排盘',
          titleEn: 'BaZi Chart',
          descZh: '节气换柱与五行十神推演',
          descEn: 'Four pillars & ten gods',
          href: `/${lang}/east/bazi`
        },
        {
          titleZh: '八字每日运势',
          titleEn: 'Daily Fortune',
          descZh: '流日十神、时辰吉凶与天时调候',
          descEn: 'Daily ten god & hourly luck',
          href: `/${lang}/east/bazi-daily`
        },
        {
          titleZh: '关系合盘中心',
          titleEn: 'Synastry Hub',
          descZh: '合婚、恋爱、事业、婆媳等九大合盘',
          descEn: '9 relationship synastry types',
          href: `/${lang}/east/relationship`
        },
        {
          titleZh: '八字关系图谱',
          titleEn: 'Relationship Network',
          descZh: '六亲与社会关系多维拓扑图',
          descEn: 'Visual relationship network',
          href: `/${lang}/east/relationship-network`
        },
        {
          titleZh: '生肖配对',
          titleEn: 'Zodiac Match',
          descZh: '144 组生肖六合三合六冲',
          descEn: 'Zodiac pairwise harmony',
          href: `/${lang}/east/compatibility`
        }
      ]
    },
    {
      key: 'ziwei',
      titleZh: '紫微斗数',
      titleEn: 'ZiWei',
      href: `/${lang}/east/ziwei`,
      subItems: [
        {
          titleZh: 'AI 紫微斗数',
          titleEn: 'Ziwei Chart',
          descZh: '十二宫位、十四主星与生年四化',
          descEn: '12 palaces & 14 major stars',
          href: `/${lang}/east/ziwei`
        },
        {
          titleZh: '紫微合婚',
          titleEn: 'Ziwei Marriage',
          descZh: '命宫与夫妻宫星耀共振合盘',
          descEn: 'Star resonance & marriage synastry',
          href: `/${lang}/east/ziwei-marriage`
        }
      ]
    },
    {
      key: 'divination',
      titleZh: '易道占卜',
      titleEn: 'Oracle',
      href: `/${lang}/east/liuyao`,
      subItems: [
        {
          titleZh: '梅花易数 · 决策',
          titleEn: 'Plum Blossom Divination',
          descZh: '心易神数、体用生克与具体决断',
          descEn: 'Meihua daily decision',
          href: `/${lang}/east/meihua`
        },
        {
          titleZh: '周易六爻神谕',
          titleEn: 'Six Lines Coin Toss',
          descZh: '3D 铜钱古法起卦与变爻破局',
          descEn: '3D coin toss & hexagram lines',
          href: `/${lang}/east/liuyao`
        },
        {
          titleZh: 'AI 奇门遁甲',
          titleEn: 'Qimen Dunjia',
          descZh: '九宫八门九星八神运筹决断',
          descEn: 'Nine palaces & strategic gates',
          href: `/${lang}/east/qimen`
        }
      ]
    },
    {
      key: 'tarot',
      titleZh: '西方塔罗',
      titleEn: 'Tarot',
      href: `/${lang}/reading`,
      subItems: [
        {
          titleZh: 'AI 塔罗占卜',
          titleEn: 'AI Tarot Reading',
          descZh: '潜意识投射与多牌阵深度推演',
          descEn: 'In-depth spreads & inquiry',
          href: `/${lang}/reading`
        },
        {
          titleZh: '是否塔罗',
          titleEn: 'Yes / No Tarot',
          descZh: '单张神谕与清晰决断倾向',
          descEn: 'Single card direct decision',
          href: `/${lang}/yes-no`
        },
        {
          titleZh: '爱情塔罗',
          titleEn: 'Love Tarot',
          descZh: '三维爱意镜像与关系融通之道',
          descEn: 'Heart resonance & future path',
          href: `/${lang}/love`
        },
        {
          titleZh: '自由抽牌',
          titleEn: 'Free Draw',
          descZh: '1 至 6 张无拘束自选翻牌',
          descEn: 'Custom 1-6 card draw',
          href: `/${lang}/draw`
        }
      ]
    },
    {
      key: 'fortune',
      titleZh: '塔罗运势',
      titleEn: 'Fortune',
      href: `/${lang}/fortune/daily`,
      subItems: [
        {
          titleZh: '每日运势',
          titleEn: 'Daily Fortune',
          descZh: '今日能量原型与行动指南',
          descEn: 'Daily card & reflection',
          href: `/${lang}/fortune/daily`
        },
        {
          titleZh: '周运塔罗',
          titleEn: 'Weekly Forecast',
          descZh: '五维全景扫描未来七日态势',
          descEn: '5-dimension weekly radar',
          href: `/${lang}/fortune/weekly`
        },
        {
          titleZh: '月运塔罗',
          titleEn: 'Monthly Projection',
          descZh: '全月宏观主轴与四周递进节律',
          descEn: 'Monthly lesson & 4-week cycle',
          href: `/${lang}/fortune/monthly`
        },
        {
          titleZh: '塔罗年运',
          titleEn: 'Yearly Outlook',
          descZh: '年度灵魂课题与四季流转推演',
          descEn: 'Annual archetype & 4 quarters',
          href: `/${lang}/fortune/yearly`
        },
        {
          titleZh: '四季牌阵',
          titleEn: 'Seasonal Spread',
          descZh: '春分夏至秋分冬至五元阵法',
          descEn: 'Solstice & equinox 5-element spread',
          href: `/${lang}/fortune/seasonal`
        }
      ]
    },
    {
      key: 'codex',
      titleZh: '典藏知识',
      titleEn: 'Codex',
      href: `/${lang}/cards`,
      subItems: [
        {
          titleZh: '78 牌义大全',
          titleEn: '78 Card Codex',
          descZh: '大阿卡纳与小阿卡纳正逆位全解',
          descEn: 'Complete Rider-Waite cards',
          href: `/${lang}/cards`
        },
        {
          titleZh: '塔罗牌阵库',
          titleEn: 'Spread Library',
          descZh: '圣三角、二选一与凯尔特十字',
          descEn: 'Classic spread geometry',
          href: `/${lang}/spreads`
        },
        {
          titleZh: '新手指南',
          titleEn: 'Beginner Handbook',
          descZh: '提问艺术、共时性与研习心法',
          descEn: 'Practical guidance & insights',
          href: `/${lang}/blog`
        },
        ...(PAID_READINGS_ENABLED
          ? [
              {
                titleZh: '会员订阅',
                titleEn: 'Membership Plans',
                descZh: '透明订阅体系与高阶权益',
                descEn: 'Subscription plans & benefits',
                href: `/${lang}/pricing`
              }
            ]
          : [])
      ]
    }
  ];

  const handleMouseEnter = (key: string) => {
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }
    setActiveDropdown(key);
  };

  const handleMouseLeave = () => {
    leaveTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
    }, 120);
  };

  const isCurrentActive = (section: NavSection) => {
    if (section.key === 'home') {
      return pathname === `/${lang}` || pathname === `/${lang}/` || pathname === '/';
    }
    return pathname.startsWith(section.href);
  };

  const getLanguageSwitchUrl = (targetLang: 'zh' | 'en') => {
    if (!pathname) return `/${targetLang}`;
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length === 0) return `/${targetLang}`;
    if (segments[0] === 'zh' || segments[0] === 'en') {
      segments[0] = targetLang;
    } else {
      segments.unshift(targetLang);
    }
    return '/' + segments.join('/');
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-[#F7F3EF]/95 backdrop-blur-md border-b border-[#111111]/8 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* 左侧品牌区：纯净自然字标，无图标、无标语 */}
        <Link href={`/${lang}`} className="flex items-center gap-2 group shrink-0">
          <span className="font-serif font-black text-xl tracking-tight text-[#111111] group-hover:opacity-80 transition-opacity">
            YiTatro
          </span>
        </Link>

        {/* 中间桌面导航：极简文人排版，纯文字律动 */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-7">
          {navSections.map(section => {
            const isActive = isCurrentActive(section);
            const hasSubItems = section.subItems && section.subItems.length > 0;
            const isOpen = hasSubItems && activeDropdown === section.key;

            return (
              <div
                key={section.key}
                className="relative py-4"
                onMouseEnter={hasSubItems ? () => handleMouseEnter(section.key) : undefined}
                onMouseLeave={hasSubItems ? handleMouseLeave : undefined}
              >
                <Link
                  href={section.href}
                  className={`relative py-1 text-xs lg:text-sm font-serif tracking-wider transition-all duration-200 select-none ${
                    isActive
                      ? 'text-[#171717] font-bold after:content-[""] after:absolute after:-bottom-2.5 after:left-1/2 after:-translate-x-1/2 after:w-3.5 after:h-[1.5px] after:bg-[#171717]'
                      : 'text-[#52525B] hover:text-[#171717]'
                  }`}
                >
                  {lang === 'en' ? section.titleEn : section.titleZh}
                </Link>

                {/* 悬停自动弹出极简子菜单 */}
                {isOpen && (
                  <div className="absolute top-[48px] left-1/2 -translate-x-1/2 w-[250px] pt-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="rounded-xl bg-white border border-[#E4E4E7] shadow-lg shadow-[#171717]/4 p-2 backdrop-blur-md">
                      <div className="flex flex-col gap-0.5">
                        {section.subItems.map((subItem, idx) => (
                          <Link
                            key={idx}
                            href={subItem.href}
                            onClick={() => setActiveDropdown(null)}
                            className="group/item flex flex-col px-3 py-2 rounded-lg hover:bg-[#F5F5F6] transition-colors duration-150 text-left"
                          >
                            <span className="font-serif font-semibold text-xs text-[#171717] group-hover/item:text-[#171717] transition-colors">
                              {lang === 'en' ? subItem.titleEn : subItem.titleZh}
                            </span>
                            <span className="text-[11px] text-[#52525B] leading-snug mt-0.5">
                              {lang === 'en' ? subItem.descEn : subItem.descZh}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* 右侧操作区：极简双语与纯文字起卦按钮 */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <Link
            href={getLanguageSwitchUrl(lang === 'zh' ? 'en' : 'zh')}
            className="text-[11px] font-serif tracking-widest text-[#52525B] hover:text-[#171717] transition-colors uppercase px-1.5 py-1"
          >
            {lang === 'zh' ? 'EN' : '中文'}
          </Link>

          <Link
            href={`/${lang}/reading`}
            className="px-3.5 py-1.5 rounded-full border border-[#171717] text-[#171717] hover:bg-[#171717] hover:text-white text-xs font-serif tracking-wider transition-all duration-200"
          >
            {lang === 'en' ? 'Oracle' : '起卦'}
          </Link>
        </div>

        {/* 移动端菜单按钮 */}
        <div className="md:hidden flex items-center gap-3">
          <Link
            href={`/${lang}/reading`}
            className="px-3 py-1 rounded-full border border-[#171717] text-[11px] font-serif text-[#171717]"
          >
            {lang === 'en' ? 'Oracle' : '起卦'}
          </Link>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1 text-xs font-serif tracking-widest text-[#171717] select-none cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? 'CLOSE' : 'MENU'}
          </button>
        </div>
      </div>

      {/* 移动端菜单抽屉 */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#E4E4E7] px-6 pt-3 pb-6 space-y-2 shadow-lg animate-in slide-in-from-top-2 max-h-[80vh] overflow-y-auto">
          {navSections.map(section => {
            const isExpanded = mobileExpandedSection === section.key;

            return (
              <div key={section.key} className="border-b border-[#E4E4E7]/60 pb-2">
                <div className="flex items-center justify-between py-2">
                  <Link
                    href={section.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-serif font-bold text-[#171717]"
                  >
                    {lang === 'en' ? section.titleEn : section.titleZh}
                  </Link>
                  {section.subItems && section.subItems.length > 0 && (
                    <button
                      onClick={() => setMobileExpandedSection(isExpanded ? null : section.key)}
                      className="text-xs text-[#171717] px-2 py-1 font-serif cursor-pointer"
                      aria-label="Toggle submenu"
                    >
                      {isExpanded ? '收起' : '展开'}
                    </button>
                  )}
                </div>

                {isExpanded && section.subItems && section.subItems.length > 0 && (
                  <div className="pl-3 pr-1 py-1 space-y-2 bg-[#F5F5F6] rounded-lg my-1 border-l border-[#171717]">
                    {section.subItems.map((sub, sIdx) => (
                      <Link
                        key={sIdx}
                        href={sub.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block py-1 text-xs font-serif text-[#52525B] hover:text-[#171717]"
                      >
                        <span className="font-semibold block text-[#171717]">
                          {lang === 'en' ? sub.titleEn : sub.titleZh}
                        </span>
                        <span className="text-[10px] text-[#52525B]">
                          {lang === 'en' ? sub.descEn : sub.descZh}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-3 flex justify-between items-center text-xs font-serif text-[#52525B]">
            <span>{lang === 'en' ? 'Language' : '语言'}</span>
            <Link
              href={getLanguageSwitchUrl(lang === 'zh' ? 'en' : 'zh')}
              className="text-[#171717] font-semibold underline underline-offset-4"
            >
              {lang === 'zh' ? 'English' : '中文'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
