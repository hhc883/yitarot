import type { BaziElement, BaziTenGod, PillarPosition } from './types';

export interface TenGodOntology {
  name: BaziTenGod;
  enName: string;
  coreArchetypeZh: string;
  asFavorableZh: string;   // 为喜用时的现代正面象意
  asUnfavorableZh: string; // 为忌神时的现代负面象意
  careerTracksZh: string;  // 现代职业赛道
  relationshipZh: string;  // 亲密关系与六亲表现
}

export const TEN_GOD_ONTOLOGY: Record<BaziTenGod, TenGodOntology> = {
  比肩: {
    name: '比肩',
    enName: 'Friend',
    coreArchetypeZh: '独立自我、同辈协作、边界感与定力',
    asFavorableZh: '意志坚定、扛事不内耗、易得平级伙伴/兄弟姐妹/校友助力、适合合伙共创',
    asUnfavorableZh: '固执己见、不服管教、竞争分流、易因熟人/合伙导致资金被分摊',
    careerTracksZh: '独立顾问、自由职业、合伙创业、体育竞技、专业技术骨干',
    relationshipZh: '崇尚平等尊重的伴侣关系；过旺为忌时易因自我中心或同辈竞争影响感情',
  },
  劫财: {
    name: '劫财',
    enName: 'Rob Wealth',
    coreArchetypeZh: '行动力、爆发力、社交破冰与资源争夺',
    asFavorableZh: '极强执行力与胆魄、擅长拓客与资源整合、逆境翻盘能力强',
    asUnfavorableZh: '冲动消费、盲目跟风投资、现金流大进大出、防合作分利纠纷或借贷踩坑',
    careerTracksZh: '销售拓展、商务 BD、投行/交易、直播电商、高竞争市场攻坚',
    relationshipZh: '热情直接、占有欲偏强；男命劫财重为忌时须防因情绪急躁或财务问题伤及伴侣',
  },
  食神: {
    name: '食神',
    enName: 'Eating God',
    coreArchetypeZh: '温和创造、专业输出、审美享受与长期复利',
    asFavorableZh: '心态松弛有福气、擅长把专业技能/好品味做成稳定现金流、表达温和有说服力',
    asUnfavorableZh: '容易安于现状、拖延佛系、思虑偏多或因贪图舒适错失进攻窗口',
    careerTracksZh: '产品设计、内容创作、教育培训、餐饮美学、研发工程、心理咨询',
    relationshipZh: '重情绪价值与生活质感、相处舒适；女命食神过旺克官时对伴侣细节挑剔',
  },
  伤官: {
    name: '伤官',
    enName: 'Hurting Officer',
    coreArchetypeZh: '破局创新、锋芒表达、反常规洞察与强表现欲',
    asFavorableZh: '思维敏捷、极具原创力与个人 IP 魅力、擅长在混乱或新兴赛道弯道超车',
    asUnfavorableZh: '言辞犀利易得罪权威、看不惯低效规则、情绪起伏大、易因冲动辞职或口舌惹麻烦',
    careerTracksZh: '自媒体/IP、AI 与前沿科技、创意策划、律师辩护、艺术演艺、独立创业',
    relationshipZh: '追求灵魂共振与崇拜感；女命伤官旺为忌须防嘴硬心软、言语压制伴侣',
  },
  偏财: {
    name: '偏财',
    enName: 'Indirect Wealth',
    coreArchetypeZh: '商业嗅觉、杠杆资源、流动大财与大方社交',
    asFavorableZh: '懂商业逻辑、擅长撮合资源与抓风口、人脉变现快、格局大不拘小节',
    asUnfavorableZh: '花钱大手大脚、容易高风险投机或战线拉太长导致资金链紧张',
    careerTracksZh: '商业投资、跨境贸易、企业经营、渠道代理、金融资本、大客户商业化',
    relationshipZh: '懂浪漫、异性缘佳；男命偏财多为忌时须防感情边界模糊、精力分散',
  },
  正财: {
    name: '正财',
    enName: 'Direct Wealth',
    coreArchetypeZh: '务实积累、稳健现金流、契约精神与精细管理',
    asFavorableZh: '脚踏实地、极强成本与风险意识、擅长把主业或长期资产越滚越厚',
    asUnfavorableZh: '过度保守求稳、精打细算易显局促、面对大变局转型偏慢',
    careerTracksZh: '财务审计、企业运营、供应链管理、银行金融、实体实业、高薪专业职级',
    relationshipZh: '重承诺与家庭责任感、务实顾家；男命正财为喜主得贤内助与稳定婚姻',
  },
  七杀: {
    name: '七杀',
    enName: 'Seven Killings',
    coreArchetypeZh: '高压攻坚、危机魄力、野心与结果导向',
    asFavorableZh: '抗压天花板、果断敢担责、擅长带兵打硬仗与危机公关、有掌权潜质',
    asUnfavorableZh: '长期紧绷焦虑、易遇强势上司/恶性竞争/突发压力、须防小人暗算与过劳',
    careerTracksZh: '高管/创始人、军警司法、外科医疗、危机公关、硬科技攻坚、项目总负责',
    relationshipZh: '女命七杀主慕强或易遇气场强势/带挑战性的伴侣；为忌时须防控制欲与关系内耗',
  },
  正官: {
    name: '正官',
    enName: 'Direct Officer',
    coreArchetypeZh: '规则秩序、社会信誉、体制晋升与自律担当',
    asFavorableZh: '靠谱守信、自带公信力与管理秩序感、易获上级提拔与大平台背书',
    asUnfavorableZh: '过度在意他人评价、自我设限不敢越雷池、精神内耗或受制于繁琐流程',
    careerTracksZh: '大厂管理、公务员/央国企、法务合规、高校科研、品牌公关、标准制定',
    relationshipZh: '女命正官为喜主伴侣稳重有担当、婚姻体面；为忌时易感婚姻压力与约束感',
  },
  偏印: {
    name: '偏印',
    enName: 'Indirect Resource',
    coreArchetypeZh: '深度直觉、冷门专精、独立思考与防备心',
    asFavorableZh: '洞察力极深、能啃下别人看不懂的硬核/冷门领域、自带研究型与神秘学直觉',
    asUnfavorableZh: '多疑孤僻、想得太多做得太少、易钻牛角尖或对既有方案半途而废',
    careerTracksZh: '底层算法/科研、战略分析、医疗/中医、设计/策划、玄学心理、小众高壁垒赛道',
    relationshipZh: '慢热且重精神安全感、不喜被过度打扰；为忌时易冷战疏离、难敞开心扉',
  },
  正印: {
    name: '正印',
    enName: 'Direct Resource',
    coreArchetypeZh: '学习吸收、贵人托举、学历平台与仁厚包容',
    asFavorableZh: '学习力强、自带贵人与长辈缘、遇难呈祥、擅长借大平台/学历/资质稳步上升',
    asUnfavorableZh: '依赖心偏重、行动力不足、容易听从他人安排或因顾虑太多错失先机',
    careerTracksZh: '教育学术、文化出版、医疗健康、人力资源、咨询顾问、央国企及大型机构',
    relationshipZh: '温和包容、重视家庭温暖与长辈意见；过旺为忌时须防过度听从原生家庭意见',
  },
};

export interface ElementOntology {
  element: BaziElement;
  enName: string;
  modernIndustriesZh: string;
  bodySystemZh: string;
  lifestyleTipsZh: string;
}

export const ELEMENT_ONTOLOGY: Record<BaziElement, ElementOntology> = {
  木: {
    element: '木',
    enName: 'Wood',
    modernIndustriesZh: '教育培训、内容出版、医疗医药、环保新能源、设计创意、农林消费品',
    bodySystemZh: '肝胆、神经系统、颈椎筋骨、视力与睡眠节律',
    lifestyleTipsZh: '多接触自然绿植、规律早睡养肝、以阅读学习与长期主义规划蓄能',
  },
  火: {
    element: '火',
    enName: 'Fire',
    modernIndustriesZh: 'AI 与互联网、传媒流量、能源电力、光电半导体、餐饮文旅、品牌营销',
    bodySystemZh: '心血管、血液循环、眼睛、小肠与情绪亢奋/焦虑',
    lifestyleTipsZh: '多晒太阳、保持有氧运动出汗、通过表达分享与正向社交点燃状态',
  },
  土: {
    element: '土',
    enName: 'Earth',
    modernIndustriesZh: '房地产与基建、供应链物流、企业服务、基础制造、农业食品、资产托管',
    bodySystemZh: '脾胃消化系统、皮肤、肌肉代谢与免疫力',
    lifestyleTipsZh: '规律清淡饮食、建立稳定作息与资产储备、避免长期久坐与思虑过度',
  },
  金: {
    element: '金',
    enName: 'Metal',
    modernIndustriesZh: '金融证券、法律合规、精密制造、汽车硬件、芯片器械、企业风控',
    bodySystemZh: '呼吸系统（肺/鼻咽）、大肠、骨骼牙齿与皮肤敏感',
    lifestyleTipsZh: '做减法聚焦核心目标、保持居家办公整洁利落、适当力量训练提升决断力',
  },
  水: {
    element: '水',
    enName: 'Water',
    modernIndustriesZh: '跨境贸易、航运物流、算法数据、旅游流动性行业、酒饮水产、咨询中介',
    bodySystemZh: '肾脏泌尿、生殖内分泌、耳部、寒湿体质与精力续航',
    lifestyleTipsZh: '多跨城交流或保持信息流动、注意防寒保暖、善用复盘与灵活应变策略',
  },
};

export const PILLAR_PALACE_ONTOLOGY: Record<
  PillarPosition,
  { labelZh: string; ageRangeZh: string; domainZh: string }
> = {
  year: { labelZh: '年柱（祖辈/根基宫）', ageRangeZh: '0–16岁', domainZh: '原生家庭背景、祖辈、童年环境、对外第一印象' },
  month: { labelZh: '月柱（提纲/事业宫）', ageRangeZh: '17–32岁', domainZh: '父母手足、青年奋斗、职场平台、社会格局与核心赛道' },
  day: { labelZh: '日柱（自身/夫妻宫）', ageRangeZh: '33–48岁', domainZh: '日干为自身、日支为配偶宫与亲密关系、中年根基与居住环境' },
  hour: { labelZh: '时柱（子女/归宿宫）', ageRangeZh: '49岁及以后', domainZh: '子女下属、副业/作品产出、晚年归宿与隐藏内心追求' },
};
