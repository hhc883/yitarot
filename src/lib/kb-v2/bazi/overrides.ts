import type { BaziOverrideRule } from './types';

/**
 * Priority 100：八字最高优特例覆写库
 * 命中时强制覆盖常规扶抑/十神套路，严禁大模型无视特例按普通身强身弱乱断。
 */
export const BAZI_OVERRIDES: BaziOverrideRule[] = [
  {
    id: 'bz.ov.01',
    titleZh: '真从格反转律（弃命从势，切忌逆扶）',
    titleEn: 'True Following Pattern Override (Follow Dominant Force, Do Not Support Day Master)',
    priority: 100,
    requiredFlags: ['true-cong'],
    verdictZh:
      '日主失令且地支无强根、天干无有效印比帮扶，已成真从格。必须顺从局中最旺之势（财/官杀/食伤）取用，反以印星、比劫帮身为大忌。',
    verdictEn:
      'Day Master lacks seasonal support and roots, forming a True Following Pattern. Follow the dominant element as favorable; supporting elements (Resource/Companion) become unfavorable.',
    antiMistakeZh: '严禁把真从格当成普通身弱去补印比，否则喜忌全反、流年吉凶全部断错。',
  },
  {
    id: 'bz.ov.02',
    titleZh: '假从格波动律（顺势为佳，岁运见根防破局）',
    titleEn: 'Pseudo-Following Pattern Override',
    priority: 100,
    requiredFlags: ['fake-cong'],
    verdictZh:
      '日主极弱仅余微根或虚浮印比被合克，属假从格。行顺势大运（财官食伤）可骤发高成，最怕行印比助身运“破从”，反主反复折腾与破耗。',
    verdictEn:
      'Pseudo-following structure prospers when luck cycles reinforce the dominant flow, but faces setbacks if luck cycles strengthen the Day Master and break the following flow.',
    antiMistakeZh: '不可一概断死“终生贫弱”，须重点对比大运是否顺从旺势。',
  },
  {
    id: 'bz.ov.03',
    titleZh: '专旺格顺泄律（旺极宜泄，不可硬克）',
    titleEn: 'Dominant Single-Element Pattern Override (Channel, Do Not Clash)',
    priority: 100,
    requiredFlags: ['zhuan-wang'],
    verdictZh:
      '全局一气专旺（比劫印星成势），切忌用孤弱官杀逆势硬克（犯旺激怒必生大灾）。取用须顺其旺势，以比劫/印星护势、食伤秀气吐泄为上。',
    verdictEn:
      'Extreme dominance must be channeled via Output rather than opposed by weak Officer/Seven Killings, which triggers severe backlash.',
    antiMistakeZh: '严禁机械套用“身旺喜官杀克制”，专旺见弱官杀反主官非、冲突或意外。',
  },
  {
    id: 'bz.ov.04',
    titleZh: '金水伤官喜见官与通关反转律',
    titleEn: 'Metal-Water Hurting Officer / Resolved Clash Override',
    priority: 100,
    requiredFlags: ['shang-guan-jian-guan-resolved'],
    verdictZh:
      '局中虽见伤官与正官同现，但或属“金水伤官喜见官（冬金寒极喜火暖局）”，或有财星通关（伤官生财→财生官）、印星制伤护官，已化破为成，反主才华变现与高位突破。',
    verdictEn:
      'Although Hurting Officer and Direct Officer co-exist, climate warming or mediation via Wealth/Resource resolves the clash into high-achieving talent.',
    antiMistakeZh: '严禁一见伤官和正官就背诵“伤官见官为祸百端”，必须按解救成格论。',
  },
  {
    id: 'bz.ov.05',
    titleZh: '伤官见官无救破格律',
    titleEn: 'Unresolved Hurting Officer Clashing Direct Officer',
    priority: 100,
    requiredFlags: ['shang-guan-jian-guan'],
    excludedFlags: ['shang-guan-jian-guan-resolved', 'jin-shui-shang-guan'],
    verdictZh:
      '伤官直接克破正官且无财通关、无印制伤，主锋芒太露、易与上级/规则/体制正面冲突，职场忌硬刚权威，女命尤须防婚恋言语刺伤。',
    verdictEn:
      'Unmediated Hurting Officer directly undermines Direct Officer: watch for friction with authority, rigid systems, or sharp speech in relationships.',
    antiMistakeZh: '须明确指出病在伤官克官，药在取财通关或取印收束。',
  },
  {
    id: 'bz.ov.06',
    titleZh: '枭神夺食遇财解救律',
    titleEn: 'Owl Seizing Eating God Rescued by Wealth',
    priority: 100,
    requiredFlags: ['xiao-shen-duo-shi-resolved'],
    verdictZh:
      '局见偏印克食神，但有旺财制枭（财星损印护食），转危为安。主先经历方案受阻、情绪内耗或外部压制，后凭务实商业手段/资源投入破局获利。',
    verdictEn:
      'Indirect Resource threatening Eating God is checked by Wealth, turning initial suppression into pragmatic breakthroughs.',
    antiMistakeZh: '有财制枭不可直接断大凶或健康重疾，应断“先阻后通、以实破虚”。',
  },
  {
    id: 'bz.ov.07',
    titleZh: '枭神夺食无救警报律',
    titleEn: 'Unchecked Indirect Resource Seizing Eating God',
    priority: 100,
    requiredFlags: ['xiao-shen-duo-shi'],
    excludedFlags: ['xiao-shen-duo-shi-resolved'],
    verdictZh:
      '偏印贴克食神且无财星解救，主想法压抑、好机会临门生变、付出难变现，亦须留意消化系统、情绪抑郁与饮食作息规律。',
    verdictEn:
      'Unchecked Indirect Resource suppresses Eating God: watch for stalled opportunities, overthinking, and digestive/stress issues.',
    antiMistakeZh: '不可忽略食神被夺对现金流变现与情绪健康的实际压制。',
  },
  {
    id: 'bz.ov.08',
    titleZh: '比劫夺财见食伤通关律',
    titleEn: 'Rob Wealth Mediated by Output',
    priority: 100,
    requiredFlags: ['bi-jie-duo-cai-resolved'],
    verdictZh:
      '比劫虽旺欲夺财，但局中透出食伤通关（比劫生食伤→食伤生财），竞争对手与人脉反化为团队产能与流量杠杆，适合靠技术、内容、渠道分润做大蛋糕。',
    verdictEn:
      'Output channels Rob Wealth energy into Wealth creation, turning peers/competition into team leverage and scalable monetization.',
    antiMistakeZh: '有食伤通关不可一味断破财，应断“合作分润、先投入后回报”。',
  },
  {
    id: 'bz.ov.09',
    titleZh: '财多身弱富屋贫人律',
    titleEn: 'Excessive Wealth with Weak Day Master',
    priority: 100,
    requiredFlags: ['cai-duo-shen-ruo'],
    excludedFlags: ['true-cong', 'fake-cong'],
    verdictZh:
      '日主有根不从但财星过重，属“财多身弱”。现实中常见经手大资金、身边机会多但自己扛不住压力，容易为钱/感情透支健康；唯行比劫、印星大运助身方能真正留住大财。',
    verdictEn:
      'Weak Day Master carrying heavy Wealth without forming a Following Pattern: handles big opportunities but risks burnout until Resource/Companion luck cycles arrive.',
    antiMistakeZh: '切忌见财多就断“天生富豪”，必须点明“担财力不足、需借平台与合伙分担”。',
  },
  {
    id: 'bz.ov.10',
    titleZh: '贪合忘冲减力律',
    titleEn: 'Combination Mitigating Clash',
    priority: 100,
    requiredFlags: ['tan-he-wang-chong'],
    verdictZh:
      '原局或岁运虽见地支相冲，但冲支同时被邻支六合/三合牵制，属“贪合忘冲”。冲击力大幅减弱，多主表面震荡、虚惊一场或有中间人/新合作缓冲落地。',
    verdictEn:
      'A branch clash is mitigated by an adjacent combination, softening potential disruption into manageable negotiation or buffered change.',
    antiMistakeZh: '严禁无视合局解冲，把被缓冲的六冲夸大为剧烈灾变。',
  },
  {
    id: 'bz.ov.11',
    titleZh: '寒暖调候优先律（气候压过常规扶抑）',
    titleEn: 'Extreme Climate TiaoHou Priority',
    priority: 100,
    requiredFlags: ['cold-chart-needs-fire', 'tiaohou-missing'],
    verdictZh:
      '生于寒冬（亥子丑月）且原局缺火暖局，即便按常规身强身弱可取他行，仍须将「火（太阳/暖气）」列为最高级调候药神；原局无火者早年多感怀才不遇、行动力受冻，见火运方能真正舒展发迹。',
    verdictEn:
      'Born in deep winter without Fire warmth: Fire acts as the essential climate medicine. Until Fire luck cycles arrive, potential feels frozen or under-recognized.',
    antiMistakeZh: '冬生缺火绝不可漏提火的调候价值，即便身旺亦需丙丁火照暖。',
  },
  {
    id: 'bz.ov.12',
    titleZh: '羊刃架杀权威突破律',
    titleEn: 'Goat Blade Controlling Seven Killings',
    priority: 100,
    requiredFlags: ['yang-ren-jia-sha'],
    verdictZh:
      '阳干见羊刃且局中七杀透出制刃，成“羊刃架杀”贵格。主抗压能力极强、关键时刻敢决断、越在硬仗与竞争激烈的赛道越能脱颖而出，切忌当成普通凶煞论。',
    verdictEn:
      'Goat Blade paired with Seven Killings forms a high-resilience leadership structure thriving under intense competition and high-stakes decisions.',
    antiMistakeZh: '严禁把羊刃简单当成“血光凶煞”恐吓用户，有杀制刃反主掌权与攻坚实力。',
  },
];
