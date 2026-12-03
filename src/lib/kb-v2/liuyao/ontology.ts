import type { SixBeastName, SixRelativeName } from '@/lib/metaphysics/najia';
import type { ModernTopicKey, TimeScale } from './types';

export interface TopicOntologyConfig {
  key: ModernTopicKey;
  labelZh: string;
  labelEn: string;
  keywords: string[];
  primaryYongShen: SixRelativeName[];
  secondaryYongShen: SixRelativeName[];
  defaultTimeScale: TimeScale;
  routeReasonZh: string;
  analyticalFocusZh: string;
}

/** 现代 8 大高频场景 + 综合场景配置字典 */
export const TOPIC_CONFIGS: Record<ModernTopicKey, TopicOntologyConfig> = {
  career: {
    key: 'career',
    labelZh: '职场与事业',
    labelEn: 'Career & Work',
    keywords: [
      '工作', '职场', '跳槽', '离职', '辞职', '裁员', '升职', '晋升', '加薪',
      'offer', 'Offer', '入职', '求职', '找工作', '转行', '转岗', '创业',
      '公司', '领导', '上司', '老板', '团队', '绩效', '考核', '仕途', '体制', '编制'
    ],
    primaryYongShen: ['官鬼'],
    secondaryYongShen: ['父母'],
    defaultTimeScale: 'medium_term',
    routeReasonZh: '测职场事业，以官鬼为职位、权责与晋升机会，以父母为公司平台、劳动合同与 Offer 文书。',
    analyticalFocusZh: '重点看官鬼是否旺相得生、父母文书是否完好；最忌子孙发动克官（主离职、落选或岗位变动），亦忌妻财动克父母（主合同/资质受阻）。',
  },
  exam: {
    key: 'exam',
    labelZh: '考试与证照',
    labelEn: 'Exams & Certifications',
    keywords: [
      '考试', '考研', '考公', '国考', '省考', '事业编', '笔试', '面试', '复试',
      '二面', '终面', '录取', '上岸', '证书', '资格证', '法考', '注会', 'cpa',
      '雅思', '托福', '论文', '答辩', '升学', '成绩', '过线'
    ],
    primaryYongShen: ['父母'],
    secondaryYongShen: ['官鬼'],
    defaultTimeScale: 'short_term',
    routeReasonZh: '测考试升学，以父母为考卷、成绩与录取通知书，以官鬼为考官、排名与录取权。',
    analyticalFocusZh: '官旺父兴必主金榜题名；最忌妻财发动克父母（主发挥失常、审题失误或分心），兄弟发动则主竞争者众多、分数线水涨船高。',
  },
  finance: {
    key: 'finance',
    labelZh: '求财与投资',
    labelEn: 'Wealth & Investment',
    keywords: [
      '求财', '财运', '赚钱', '副业', '生意', '买卖', '投资', '理财', '股票',
      '基金', '币', '加密', '黄金', '期货', '亏损', '套牢', '回本', '盈利',
      '利润', '营收', '回款', '尾款', '欠款', '讨债', '借款', '合伙', '分红', '项目款'
    ],
    primaryYongShen: ['妻财'],
    secondaryYongShen: ['子孙'],
    defaultTimeScale: 'medium_term',
    routeReasonZh: '测求财投资，以妻财为本金、利润与现金流，以子孙为财源、客源与生财策略。',
    analyticalFocusZh: '财旺得子孙生扶主财源绵长；最忌兄弟发动劫财（主同行竞争、合伙分润、额外破耗或被套）；财来生世、克世或持世易得，世克动财则费力难追。',
  },
  love: {
    key: 'love',
    labelZh: '婚恋与感情',
    labelEn: 'Love & Relationships',
    keywords: [
      '感情', '恋爱', '婚姻', '结婚', '离婚', '分手', '复合', '前任', '暧昧',
      '脱单', '桃花', '相亲', '暗恋', '表白', '男友', '女友', '老公', '老婆',
      '伴侣', '对象', '出轨', '冷战', '正缘', '姻缘', '喜欢', '追'
    ],
    primaryYongShen: ['妻财', '官鬼'],
    secondaryYongShen: ['子孙', '父母'],
    defaultTimeScale: 'medium_term',
    routeReasonZh: '测婚恋感情，男占以妻财为女方、女占以官鬼为男方（未明言性别时财官并参），结合世应互动判双向态度。',
    analyticalFocusZh: '世应相生相合主双向奔赴，世应相冲主分歧疏离；男占忌兄弟动克财（竞争者或朋友阻挠），女占忌子孙动伤官（挑剔冷淡或感情生变）；财官两现须防多角关系或旧情纠葛。',
  },
  health: {
    key: 'health',
    labelZh: '健康与就医',
    labelEn: 'Health & Medical',
    keywords: [
      '健康', '生病', '疾病', '体检', '异常', '指标', '医院', '就医', '手术',
      '开刀', '治疗', '康复', '痊愈', '吃药', '医生', '失眠', '焦虑', '疼痛',
      '发烧', '炎症', '慢性病', '旧病', '复发'
    ],
    primaryYongShen: ['官鬼', '子孙'],
    secondaryYongShen: ['父母'],
    defaultTimeScale: 'short_term',
    routeReasonZh: '测健康就医，以世爻（自占）或对应六亲（代占）为病人，以官鬼为病灶病因，以子孙为良医与药效。',
    analyticalFocusZh: '官鬼宜衰弱受制、不宜旺相生扶；子孙旺相发动主药到病除；父母发动克子孙主药不对症或治疗走弯路；近病逢冲易愈，久病逢冲及随鬼入墓须高度警惕。',
  },
  lawsuit: {
    key: 'lawsuit',
    labelZh: '诉讼与维权',
    labelEn: 'Lawsuits & Disputes',
    keywords: [
      '官司', '诉讼', '起诉', '被告', '原告', '法院', '开庭', '判决', '仲裁',
      '劳动仲裁', '纠纷', '维权', '赔偿', '违约', '律师', '报警', '立案', '合规', '处罚'
    ],
    primaryYongShen: ['官鬼'],
    secondaryYongShen: ['父母'],
    defaultTimeScale: 'medium_term',
    routeReasonZh: '测诉讼仲裁，以世爻为我方、应爻为对方，以官鬼为裁判机构与公权力，以父母为证据材料与诉状。',
    analyticalFocusZh: '世克应我方占理，应克世对方占优；官鬼生合世爻得裁判偏向，官鬼克世防败诉受罚；妻财动克父母主证据链不足；子孙旺动主和解撤诉或化干戈为玉帛。',
  },
  lost_found: {
    key: 'lost_found',
    labelZh: '寻物与寻人',
    labelEn: 'Lost & Found',
    keywords: [
      '丢了', '丢失', '遗失', '找不到', '寻找', '寻物', '手机', '钱包', '身份证',
      '护照', '钥匙', '快递', '宠物', '猫', '狗', '走失', '失联', '联系不上', '失踪'
    ],
    primaryYongShen: ['妻财'],
    secondaryYongShen: ['子孙', '父母'],
    defaultTimeScale: 'short_term',
    routeReasonZh: '测寻物寻人，常规物品以妻财为用神（证件文书兼看父母，宠物走失兼看子孙），以官鬼判是否被盗或去向。',
    analyticalFocusZh: '财爻在内卦安静不空主物未出屋、就在近处；在外卦发动则已去远；卦无官鬼或官静多为自己遗忘放错；用神入墓主被遮盖或藏于柜盒夹层之中，待冲墓之期可寻。',
  },
  property: {
    key: 'property',
    labelZh: '房产与迁移',
    labelEn: 'Property & Relocation',
    keywords: [
      '买房', '卖房', '租房', '房子', '房产', '楼盘', '户型', '装修', '搬家',
      '迁居', '动迁', '拆迁', '物业', '房东', '中介', '过户', '按揭', '贷款', '换城市'
    ],
    primaryYongShen: ['父母'],
    secondaryYongShen: ['妻财'],
    defaultTimeScale: 'long_term',
    routeReasonZh: '测房产迁移，以父母为房屋本体、产权契约与居住环境，以妻财为购房资金、租金成本与装修预算。',
    analyticalFocusZh: '父母旺相生合世爻主居之安稳兴旺；二爻为宅位宜静不宜鬼动；父母逢空主租房、期房或产权尚有变数；买卖房产须兼看财爻是否旺相得利。',
  },
  general: {
    key: 'general',
    labelZh: '综合决策与态势',
    labelEn: 'General Decision',
    keywords: [],
    primaryYongShen: ['官鬼', '妻财'],
    secondaryYongShen: ['父母', '子孙'],
    defaultTimeScale: 'medium_term',
    routeReasonZh: '未指定单一垂直事项，综合审视世爻处境与盘面核心动变之爻（财官父子）判整体得失。',
    analyticalFocusZh: '紧扣世爻旺衰、动爻生克方向及变卦结局定吉凶，先明整体顺逆，再拆解关键助力与阻力来源。',
  },
};

/** 六亲现代语义映射字典（供按需切片注入 Prompt） */
export const SIX_RELATIVES_MODERN_ONTOLOGY: Record<
  SixRelativeName,
  {
    coreArchetype: string;
    modernGeneral: string;
    byTopic: Partial<Record<ModernTopicKey, string>>;
  }
> = {
  父母: {
    coreArchetype: '庇护、承载、文书、规则、操劳',
    modernGeneral: '合同协议、证明文件、公司平台、房产车辆、长辈导师、奔波操心',
    byTopic: {
      career: '公司平台、Offer 录用函、劳动合同、资质背书、直属上级或导师',
      exam: '考卷试题、复习资料、成绩单、录取通知书、学历学位证书',
      finance: '商业合同、发票单据、固定资产、抵押物；注意父动克子孙（断财源）',
      lawsuit: '证据材料、起诉状、律师函、法院文书与案卷',
      property: '房屋本体、房产证、租赁合同、居住地与物业环境',
    },
  },
  官鬼: {
    coreArchetype: '约束、权责、压力、官方、隐患',
    modernGeneral: '职位头衔、上司考官、甲方客户、法务监管、压力焦虑、风险隐患',
    byTopic: {
      career: '目标岗位、职级晋升、管理权责、大厂/体制内名额',
      exam: '录取名次、阅卷标准、面试官评价与官方筛选门槛',
      finance: '政策监管、税务合规、市场系统性风险；空手求财时亦代表客户与渠道',
      love: '女占为男友/丈夫/心仪男性；男占或通用中代表感情中的压力、顾虑或第三方阻力',
      health: '病灶所在、症状表现、病因根源（宜衰弱受制，忌旺相生扶）',
      lawsuit: '法官、仲裁员、公检法与官方裁决倾向',
    },
  },
  妻财: {
    coreArchetype: '资源、价值、控制、现金流、务实',
    modernGeneral: '薪资收入、现金流、投资利润、预算资金、可支配资源、物质回报',
    byTopic: {
      career: '薪资待遇、绩效奖金、预算经费；注意财动克父母（文书/Offer易生波折）',
      exam: '考前分心杂念、贪图安逸或现实利益干扰（财动克父主成绩受损）',
      finance: '本金、投资标的、营业额、净利润、应收账款与现金流',
      love: '男占为女友/妻子/心仪女性；女占或通用中代表现实物质条件与情感付出',
      lost_found: '遗失的贵重物品、钱包、数码产品或实体财物',
      property: '购房预算、首付资金、租金价格与房屋估值',
    },
  },
  子孙: {
    coreArchetype: '创造、源头、解脱、自由、医药',
    modernGeneral: '创意方案、流量客源、变现渠道、解忧转机、自由度、医药健康',
    byTopic: {
      career: '自主创业、自由职业、创新点子；但在职求升迁遇子孙发动主辞职、离岗或落选',
      exam: '临场发挥的灵气，但子孙克官主与官方录取无缘，不利体制/名次竞争',
      finance: '财源本身、产品竞争力、客户流量、研发创意与生财路径',
      love: '感情中的轻松愉快、子女之事；女占遇子孙发动克官主对男方挑剔或感情疏离',
      health: '良医、对症药物、手术治疗方案与身体自愈免疫力',
      lawsuit: '调解人、和解方案、撤诉息事与摆脱官非缠绕',
    },
  },
  兄弟: {
    coreArchetype: '平辈、竞争、分流、阻隔、口舌',
    modernGeneral: '同事同行、竞争对手、合伙人、朋友人脉、资金分流、内耗口舌',
    byTopic: {
      career: '同级同事、竞聘对手、内部派系竞争与人际协作阻力',
      exam: '同场竞争的考生（兄弟多或发动主竞争白热化、内卷严重）',
      finance: '同行抢单、合伙人分钱、资金被分流/破财、投资被套或额外开销',
      love: '情敌干扰、朋友挑唆或双方各自固执己见引发的冷战口舌',
      lawsuit: '涉案人员众多、多方扯皮、诉讼成本高昂与口舌争辩',
      lost_found: '被熟人借走、多人经手或物品被分散转移',
    },
  },
};

/** 六神现代体感修饰字典（仅作细节补充，不独断吉凶） */
export const SIX_BEASTS_MODERN_ONTOLOGY: Record<
  SixBeastName,
  {
    natureZh: string;
    positiveModern: string;
    negativeModern: string;
  }
> = {
  青龙: {
    natureZh: '吉庆、正规、生发、体面',
    positiveModern: '正规渠道机会、好消息传出、加薪分红、贵人相助、体面顺遂',
    negativeModern: '表面光鲜但缺乏实质支撑（若临空破休囚则为虚喜一场）',
  },
  朱雀: {
    natureZh: '信息、沟通、文书、口舌',
    positiveModern: '面试表达流畅、谈判沟通顺畅、通知消息快速送达、文字方案出彩',
    negativeModern: '口舌争执、沟通误会、舆情投诉、文书合同条款扯皮',
  },
  勾陈: {
    natureZh: '拖延、固执、旧事、田土',
    positiveModern: '稳扎稳打、传统行业/房地产/基建领域、长期积累见效',
    negativeModern: '流程审批卡顿、进度严重拖延、旧账/历史遗留问题牵连、固执难变通',
  },
  螣蛇: {
    natureZh: '焦虑、疑虑、虚惊、隐秘变化',
    positiveModern: '直觉敏锐、灵活应变、出奇制胜的暗线操作',
    negativeModern: '精神内耗、反复纠结、疑神疑鬼、信息不透明、突发虚惊一场',
  },
  白虎: {
    natureZh: '强压、果断、突发、损折',
    positiveModern: '雷厉风行、魄力决断、军警/法务/外科手术等硬核领域得力',
    negativeModern: '突发硬性截止压力、裁员/扣款/违约惩罚、外伤手术或剧烈冲突',
  },
  玄武: {
    natureZh: '隐瞒、信息差、暧昧、暗箱',
    positiveModern: '低调筹备、幕后运作、科研/心理/玄学等深度隐秘领域',
    negativeModern: '信息不对称、对方有所隐瞒、画饼欺诈、暧昧不清、防骗防坑',
  },
};
