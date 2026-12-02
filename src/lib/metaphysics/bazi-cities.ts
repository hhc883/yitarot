export interface BaziCityPreset {
  id: string;
  nameZh: string;
  nameEn: string;
  longitude: number;
  timezoneOffset: number;
}

export const BAZI_CITY_PRESETS: BaziCityPreset[] = [
  // 中国主要省会/直辖市/热门城市（34 个）
  { id: 'beijing', nameZh: '北京', nameEn: 'Beijing', longitude: 116.40, timezoneOffset: 8 },
  { id: 'shanghai', nameZh: '上海', nameEn: 'Shanghai', longitude: 121.47, timezoneOffset: 8 },
  { id: 'guangzhou', nameZh: '广州', nameEn: 'Guangzhou', longitude: 113.26, timezoneOffset: 8 },
  { id: 'shenzhen', nameZh: '深圳', nameEn: 'Shenzhen', longitude: 114.06, timezoneOffset: 8 },
  { id: 'chengdu', nameZh: '成都', nameEn: 'Chengdu', longitude: 104.07, timezoneOffset: 8 },
  { id: 'chongqing', nameZh: '重庆', nameEn: 'Chongqing', longitude: 106.55, timezoneOffset: 8 },
  { id: 'hangzhou', nameZh: '杭州', nameEn: 'Hangzhou', longitude: 120.15, timezoneOffset: 8 },
  { id: 'nanjing', nameZh: '南京', nameEn: 'Nanjing', longitude: 118.80, timezoneOffset: 8 },
  { id: 'wuhan', nameZh: '武汉', nameEn: 'Wuhan', longitude: 114.30, timezoneOffset: 8 },
  { id: 'xian', nameZh: '西安', nameEn: "Xi'an", longitude: 108.94, timezoneOffset: 8 },
  { id: 'urumqi', nameZh: '乌鲁木齐', nameEn: 'Urumqi', longitude: 87.62, timezoneOffset: 8 },
  { id: 'lhasa', nameZh: '拉萨', nameEn: 'Lhasa', longitude: 91.11, timezoneOffset: 8 },
  { id: 'harbin', nameZh: '哈尔滨', nameEn: 'Harbin', longitude: 126.64, timezoneOffset: 8 },
  { id: 'changchun', nameZh: '长春', nameEn: 'Changchun', longitude: 125.32, timezoneOffset: 8 },
  { id: 'shenyang', nameZh: '沈阳', nameEn: 'Shenyang', longitude: 123.43, timezoneOffset: 8 },
  { id: 'hohhot', nameZh: '呼和浩特', nameEn: 'Hohhot', longitude: 111.75, timezoneOffset: 8 },
  { id: 'tianjin', nameZh: '天津', nameEn: 'Tianjin', longitude: 117.20, timezoneOffset: 8 },
  { id: 'shijiazhuang', nameZh: '石家庄', nameEn: 'Shijiazhuang', longitude: 114.51, timezoneOffset: 8 },
  { id: 'taiyuan', nameZh: '太原', nameEn: 'Taiyuan', longitude: 112.55, timezoneOffset: 8 },
  { id: 'jinan', nameZh: '济南', nameEn: 'Jinan', longitude: 117.12, timezoneOffset: 8 },
  { id: 'qingdao', nameZh: '青岛', nameEn: 'Qingdao', longitude: 120.38, timezoneOffset: 8 },
  { id: 'zhengzhou', nameZh: '郑州', nameEn: 'Zhengzhou', longitude: 113.62, timezoneOffset: 8 },
  { id: 'hefei', nameZh: '合肥', nameEn: 'Hefei', longitude: 117.23, timezoneOffset: 8 },
  { id: 'nanchang', nameZh: '南昌', nameEn: 'Nanchang', longitude: 115.86, timezoneOffset: 8 },
  { id: 'changsha', nameZh: '长沙', nameEn: 'Changsha', longitude: 112.94, timezoneOffset: 8 },
  { id: 'fuzhou', nameZh: '福州', nameEn: 'Fuzhou', longitude: 119.30, timezoneOffset: 8 },
  { id: 'xiamen', nameZh: '厦门', nameEn: 'Xiamen', longitude: 118.09, timezoneOffset: 8 },
  { id: 'nanning', nameZh: '南宁', nameEn: 'Nanning', longitude: 108.37, timezoneOffset: 8 },
  { id: 'haikou', nameZh: '海口', nameEn: 'Haikou', longitude: 110.33, timezoneOffset: 8 },
  { id: 'kunming', nameZh: '昆明', nameEn: 'Kunming', longitude: 102.71, timezoneOffset: 8 },
  { id: 'guiyang', nameZh: '贵阳', nameEn: 'Guiyang', longitude: 106.63, timezoneOffset: 8 },
  { id: 'lanzhou', nameZh: '兰州', nameEn: 'Lanzhou', longitude: 103.83, timezoneOffset: 8 },
  { id: 'xining', nameZh: '西宁', nameEn: 'Xining', longitude: 101.78, timezoneOffset: 8 },
  { id: 'yinchuan', nameZh: '银川', nameEn: 'Yinchuan', longitude: 106.23, timezoneOffset: 8 },
  { id: 'taipei', nameZh: '台北', nameEn: 'Taipei', longitude: 121.56, timezoneOffset: 8 },
  { id: 'hongkong', nameZh: '香港', nameEn: 'Hong Kong', longitude: 114.17, timezoneOffset: 8 },
  // 海外热门城市（12 个）
  { id: 'singapore', nameZh: '新加坡', nameEn: 'Singapore', longitude: 103.82, timezoneOffset: 8 },
  { id: 'tokyo', nameZh: '东京', nameEn: 'Tokyo', longitude: 139.69, timezoneOffset: 9 },
  { id: 'seoul', nameZh: '首尔', nameEn: 'Seoul', longitude: 126.98, timezoneOffset: 9 },
  { id: 'bangkok', nameZh: '曼谷', nameEn: 'Bangkok', longitude: 100.50, timezoneOffset: 7 },
  { id: 'sydney', nameZh: '悉尼', nameEn: 'Sydney', longitude: 151.21, timezoneOffset: 10 },
  { id: 'melbourne', nameZh: '墨尔本', nameEn: 'Melbourne', longitude: 144.96, timezoneOffset: 10 },
  { id: 'london', nameZh: '伦敦', nameEn: 'London', longitude: -0.13, timezoneOffset: 0 },
  { id: 'paris', nameZh: '巴黎', nameEn: 'Paris', longitude: 2.35, timezoneOffset: 1 },
  { id: 'newyork', nameZh: '纽约', nameEn: 'New York', longitude: -74.01, timezoneOffset: -5 },
  { id: 'losangeles', nameZh: '洛杉矶', nameEn: 'Los Angeles', longitude: -118.24, timezoneOffset: -8 },
  { id: 'vancouver', nameZh: '温哥华', nameEn: 'Vancouver', longitude: -123.12, timezoneOffset: -8 },
  { id: 'toronto', nameZh: '多伦多', nameEn: 'Toronto', longitude: -79.38, timezoneOffset: -5 },
];
