import type { FoodCategory, FoodItem, RoleId } from '../types';

export const FOOD_SUB_TAGS = [
  '正餐盖饭',
  '面粉米线',
  '火锅烤肉',
  '炸鸡汉堡',
  '家常炒菜',
  '烧烤夜宵',
  '校内食堂',
  '日韩料理',
  '轻食小吃',
];

export const DRINK_SUB_TAGS = [
  '鲜奶茶',
  '果茶',
  '咖啡',
  '甜品冰品',
];

interface RawFoodSeed {
  name: string;
  category: FoodCategory;
  place: string;
  tags: string[];
  note: string;
}

/**
 * 精选 110 个常用美食与奶茶饮品库（80 道精选美食 + 30 款人气奶茶饮品）
 */
export const PRESET_FOOD_CATALOG_100: RawFoodSeed[] = [
  // ======================== 一、美食（80道） ========================
  // 正餐盖饭 / 简餐 (14)
  { name: '黄焖鸡米饭', category: 'food', place: '外卖 / 校门小馆', tags: ['正餐盖饭', '校内食堂'], note: '加金针菇和土豆，汤汁拌饭绝配' },
  { name: '隆江猪脚饭', category: 'food', place: '街边烧腊店', tags: ['正餐盖饭'], note: '肥而不腻配酸菜卤蛋' },
  { name: '台湾卤肉饭', category: 'food', place: '外卖 / 简餐店', tags: ['正餐盖饭'], note: '香喷喷肉燥加溏心蛋' },
  { name: '广式腊味煲仔饭', category: 'food', place: '商业街小馆', tags: ['正餐盖饭'], note: '锅巴脆脆的淋甜酱油' },
  { name: '滑蛋牛肉饭', category: 'food', place: '校内食堂 / 茶餐厅', tags: ['正餐盖饭', '校内食堂'], note: '嫩滑出餐快，赶课首选' },
  { name: '照烧鸡腿饭', category: 'food', place: '日系简餐 / 外卖', tags: ['正餐盖饭', '日韩料理'], note: '鸡皮微焦淋照烧汁' },
  { name: '咖喱猪排饭', category: 'food', place: '日式咖喱屋', tags: ['正餐盖饭', '日韩料理'], note: '酥脆炸猪排配浓厚咖喱' },
  { name: '黑椒牛柳炒饭', category: 'food', place: '铁板小店 / 食堂', tags: ['正餐盖饭', '校内食堂'], note: '锅气十足颗颗分明' },
  { name: '扬州蛋炒饭', category: 'food', place: '校内食堂', tags: ['正餐盖饭', '校内食堂'], note: '简单又百吃不腻' },
  { name: '肥牛寿喜盖饭', category: 'food', place: '吉野家 / 日料外卖', tags: ['正餐盖饭', '日韩料理'], note: '洋葱肥牛配温泉蛋' },
  { name: '叉烧双拼饭', category: 'food', place: '港式烧腊', tags: ['正餐盖饭'], note: '蜜汁叉烧拼脆皮烧鸭' },
  { name: '韩式石锅拌饭', category: 'food', place: '韩餐店 / 食堂', tags: ['正餐盖饭', '日韩料理'], note: '多挤韩式辣酱拌出锅巴' },
  { name: '木桶饭小炒肉', category: 'food', place: '湘菜快餐', tags: ['正餐盖饭', '家常炒菜'], note: '超级下饭能吃两碗' },
  { name: '鳗鱼玉子饭', category: 'food', place: '日料小馆', tags: ['正餐盖饭', '日韩料理'], note: '偶尔犒劳自己一顿' },

  // 面粉米线 / 粉面 (14)
  { name: '柳州螺蛳粉', category: 'food', place: '粉店 / 外卖', tags: ['面粉米线'], note: '加炸蛋、鸭掌和腐竹！' },
  { name: '兰州牛肉拉面', category: 'food', place: '清真拉面馆', tags: ['面粉米线'], note: '毛细加辣多放香菜蒜苗' },
  { name: '重庆小面', category: 'food', place: '面馆 / 外卖', tags: ['面粉米线'], note: '麻辣鲜香加豌杂绝了' },
  { name: '云南过桥米线', category: 'food', place: '商业街米线店', tags: ['面粉米线'], note: '热汤鲜甜配菜丰富' },
  { name: '贵州酸汤肥牛粉', category: 'food', place: '粉面馆 / 外卖', tags: ['面粉米线'], note: '酸酸辣辣开胃神器' },
  { name: '新疆爆辣炒米粉', category: 'food', place: '网红炒米粉外卖', tags: ['面粉米线'], note: '微辣加年糕和馕超满足' },
  { name: '武汉热干面', category: 'food', place: '早点铺 / 食堂', tags: ['面粉米线', '校内食堂'], note: '浓厚芝麻酱配酸豆角' },
  { name: '老北京炸酱面', category: 'food', place: '面馆', tags: ['面粉米线'], note: '黄瓜丝豆芽菜码满满' },
  { name: '日式豚骨拉面', category: 'food', place: '拉面屋', tags: ['面粉米线', '日韩料理'], note: '浓白猪骨汤配溏心蛋叉烧' },
  { name: '暖灯柚子盐拉面', category: 'food', place: '街角拉面店', tags: ['面粉米线', '日韩料理'], note: '汤底清爽带着柚子香气' },
  { name: '酸辣红薯粉', category: 'food', place: '小吃街 / 食堂', tags: ['面粉米线', '轻食小吃'], note: 'Q弹爽滑花生米脆脆的' },
  { name: '花甲米线', category: 'food', place: '夜市 / 外卖', tags: ['面粉米线', '烧烤夜宵'], note: '锡纸蒜蓉花甲鲜掉眉毛' },
  { name: '番茄鸡蛋捞面', category: 'food', place: '校内食堂', tags: ['面粉米线', '校内食堂'], note: '清淡暖胃像家里的味道' },
  { name: '火鸡面加芝士烤肠', category: 'food', place: '宿舍自煮 / 夜宵', tags: ['面粉米线', '烧烤夜宵'], note: '半夜解馋顶配组合' },

  // 火锅 / 烤肉 / 聚餐大菜 (14)
  { name: '重庆九宫格火锅', category: 'food', place: '商业街火锅店', tags: ['火锅烤肉'], note: '毛肚鸭肠黄喉嫩牛肉必点' },
  { name: '海底捞火锅', category: 'food', place: '商场门店', tags: ['火锅烤肉'], note: '番茄锅加牛肉粒，服务拉满' },
  { name: '潮汕鲜切牛肉火锅', category: 'food', place: '潮汕牛肉店', tags: ['火锅烤肉'], note: '吊龙匙柄嫩肉配沙茶酱' },
  { name: '海南椰子鸡火锅', category: 'food', place: '商场聚餐', tags: ['火锅烤肉'], note: '三个椰青煮文昌鸡超清甜' },
  { name: '日式番茄寿喜烧', category: 'food', place: '寿喜烧自助', tags: ['火锅烤肉', '日韩料理'], note: '蘸无菌蛋液滑嫩鲜甜' },
  { name: '胡椒猪肚鸡', category: 'food', place: '粤菜馆', tags: ['火锅烤肉'], note: '天冷喝一碗暖身白汤' },
  { name: '东北泥炉炭火烤肉', category: 'food', place: '烤肉店', tags: ['火锅烤肉'], note: '烤肥牛五花肉配麻酱干碟' },
  { name: '韩式厚切五花肉烤肉', category: 'food', place: '韩料烤肉', tags: ['火锅烤肉', '日韩料理'], note: '生菜包肉加蒜片泡菜' },
  { name: '麻辣香锅', category: 'food', place: '校内二食堂 / 外卖', tags: ['火锅烤肉', '校内食堂'], note: '必加莲藕年糕午餐肉油条' },
  { name: '张亮 / 杨国福麻辣烫', category: 'food', place: '街口门店 / 外卖', tags: ['火锅烤肉'], note: '多放麻酱和蒜泥葱花' },
  { name: '成都冒菜', category: 'food', place: '冒菜外卖', tags: ['火锅烤肉'], note: '一个人的火锅两个人抢着吃' },
  { name: '老坛酸菜鱼', category: 'food', place: '商场酸菜鱼店', tags: ['家常炒菜', '火锅烤肉'], note: '鱼片嫩滑无刺汤也能泡饭' },
  { name: '炭火青花椒烤鱼', category: 'food', place: '商业街烤鱼店', tags: ['火锅烤肉'], note: '加魔芋豆腐宽粉越煮越香' },
  { name: '铜锅涮羊肉', category: 'food', place: '老北京涮肉', tags: ['火锅烤肉'], note: '清汤涮手切鲜羊配糖蒜' },

  // 炸鸡汉堡 / 西式快餐 (10)
  { name: '麦当劳板烧鸡腿堡套餐', category: 'food', place: '麦当劳', tags: ['炸鸡汉堡'], note: '麦辣鸡翅+大薯+可乐快乐套餐' },
  { name: '肯德基疯狂星期四', category: 'food', place: '肯德基', tags: ['炸鸡汉堡'], note: '原味鸡黄金鸡块配蛋挞' },
  { name: '塔斯汀中国汉堡', category: 'food', place: '塔斯汀门店', tags: ['炸鸡汉堡'], note: '现烤堡胚香辣鸡腿堡' },
  { name: '韩式蜂蜜芥末炸鸡', category: 'food', place: '韩式炸鸡店', tags: ['炸鸡汉堡', '日韩料理'], note: '一半甜辣一半蜂蜜芥末' },
  { name: '必胜客榴莲披萨', category: 'food', place: '必胜客', tags: ['炸鸡汉堡'], note: '芝心卷边拉丝超级满足' },
  { name: '萨莉亚意面焗饭', category: 'food', place: '萨莉亚', tags: ['炸鸡汉堡'], note: '性价比之王，烤蜗牛+鸡翅+意面' },
  { name: '芝士牛肉汉堡', category: 'food', place: '美式汉堡店', tags: ['炸鸡汉堡'], note: '现煎爆汁牛肉饼配粗薯' },
  { name: '奶油培根意大利面', category: 'food', place: '西餐简餐', tags: ['炸鸡汉堡'], note: '奶香浓郁撒现磨黑胡椒' },
  { name: '蒜香黄油烤鸡', category: 'food', place: '西餐 / 外卖', tags: ['炸鸡汉堡'], note: '外焦里嫩手套撕着吃' },
  { name: '赛百味金枪鱼三明治', category: 'food', place: '赛百味', tags: ['轻食小吃', '炸鸡汉堡'], note: '清爽少负担，蜂蜜芥末酱' },

  // 家常炒菜 / 地方风味 (9)
  { name: '东北锅包肉', category: 'food', place: '东北菜馆', tags: ['家常炒菜'], note: '金黄酥脆酸甜可口' },
  { name: '川味水煮肉片', category: 'food', place: '川菜馆', tags: ['家常炒菜'], note: '铺满豆芽滑嫩麻辣' },
  { name: '宫保鸡丁配米饭', category: 'food', place: '家常菜 / 食堂', tags: ['家常炒菜', '校内食堂'], note: '经典永不过时' },
  { name: '辣椒炒肉', category: 'food', place: '湘菜馆', tags: ['家常炒菜'], note: '现炒锅气超下饭' },
  { name: '糖醋里脊', category: 'food', place: '家常菜馆', tags: ['家常炒菜'], note: '酸酸甜甜两人都爱吃' },
  { name: '麻婆豆腐', category: 'food', place: '川菜馆 / 食堂', tags: ['家常炒菜', '校内食堂'], note: '勺子舀着拌米饭一绝' },
  { name: '大盘鸡配皮带面', category: 'food', place: '新疆菜馆', tags: ['家常炒菜'], note: '土豆炖得沙沙的裹满酱汁' },
  { name: '蒜蓉粉丝蒸扇贝', category: 'food', place: '海鲜排档', tags: ['家常炒菜', '烧烤夜宵'], note: '粉丝吸满蒜香汤汁' },
  { name: '北京烤鸭卷饼', category: 'food', place: '烤鸭店', tags: ['家常炒菜'], note: '鸭皮蘸白糖入口即化' },

  // 烧烤夜宵 / 小吃轻食 (9)
  { name: '夜市炭火烧烤串串', category: 'food', place: '夜市烧烤摊', tags: ['烧烤夜宵'], note: '羊肉串烤茄子烤年糕烤馒头片' },
  { name: '蒜蓉十三香小龙虾', category: 'food', place: '夜宵龙虾馆', tags: ['烧烤夜宵'], note: '剥好互相投喂，再拌份清水面' },
  { name: '东北烤冷面加肠加蛋', category: 'food', place: '校门口夜市', tags: ['烧烤夜宵', '轻食小吃'], note: '多刷番茄甜辣酱加洋葱香菜' },
  { name: '鲜虾干贝砂锅粥', category: 'food', place: '潮汕夜宵档', tags: ['烧烤夜宵'], note: '清淡暖胃夜宵首选' },
  { name: '广式鸡蛋瘦肉肠粉', category: 'food', place: '广式早茶 / 宵夜', tags: ['轻食小吃'], note: '淋上秘制豉油爽滑嫩口' },
  { name: '上海爆汁生煎包', category: 'food', place: '生煎小馆', tags: ['轻食小吃'], note: '先咬一小口吸汤小心烫嘴' },
  { name: '日式三文鱼寿司拼盘', category: 'food', place: '回转寿司 / 外卖', tags: ['日韩料理', '轻食小吃'], note: '厚切三文鱼加鹅肝手握' },
  { name: '便利店关东煮', category: 'food', place: '7-11 / 罗森 / 全家', tags: ['轻食小吃', '烧烤夜宵'], note: '白萝卜魔芋丝福袋配热汤' },
  { name: '牛油果鸡胸轻食沙拉', category: 'food', place: '轻食外卖', tags: ['轻食小吃'], note: '偶尔清清肠胃配焙煎芝麻酱' },

  // 第三版精选扩充人气美食 (10)
  { name: '贵州特色洋芋烙锅', category: 'food', place: '网红烙锅店', tags: ['火锅烤肉', '烧烤夜宵'], note: '五花肉包浆豆腐小土豆蘸折耳根辣椒面' },
  { name: '东北铁锅炖大鹅贴饼子', category: 'food', place: '东北菜馆', tags: ['家常炒菜', '火锅烤肉'], note: '锅边玉米饼吸满汤汁，冬天幸福感拉满' },
  { name: '砂锅宽粉土豆粉', category: 'food', place: '街角砂锅店 / 外卖', tags: ['面粉米线'], note: '浓汤三鲜或麻辣味加响铃卷鱼豆腐' },
  { name: '江西现炒小炒黄牛肉', category: 'food', place: '江西小炒馆', tags: ['家常炒菜', '正餐盖饭'], note: '小米辣芹菜大火爆炒，香辣干饭王' },
  { name: '衢州卤味鸭头拌粉', category: 'food', place: '衢州小馆 / 夜宵', tags: ['烧烤夜宵', '面粉米线'], note: '越啃越香的鲜辣卤味配清爽拌粉' },
  { name: '泰式冬阴功海鲜粉', category: 'food', place: '东南亚简餐', tags: ['面粉米线', '日韩料理'], note: '酸辣椰香大虾配青柠，换换口味超开胃' },
  { name: '芝士年糕部队火锅', category: 'food', place: '韩料店', tags: ['火锅烤肉', '日韩料理'], note: '拉丝芝士辛拉面午餐肉芝士年糕' },
  { name: '脆皮五花肉生菜卷饼', category: 'food', place: '夜市 / 烧腊铺', tags: ['烧烤夜宵', '轻食小吃'], note: '咔嚓咔嚓咬着脆皮蘸白糖辣粉超香' },
  { name: '新疆现烤羊肉烤包子', category: 'food', place: '新疆餐厅 / 烤馕铺', tags: ['轻食小吃', '烧烤夜宵'], note: '馕坑现烤皮薄肉嫩洋葱爆汁' },
  { name: '鸡公煲加方便面年糕', category: 'food', place: '校门口小店', tags: ['火锅烤肉', '校内食堂'], note: '吃完鸡肉加汤涮娃娃菜方便面绝了' },

  // ======================== 二、奶茶饮品（30款） ========================
  // 鲜奶茶 / 经典奶茶 (12)
  { name: '霸王茶姬 · 伯牙绝弦', category: 'drink', place: '霸王茶姬', tags: ['鲜奶茶'], note: '茉莉雪芽原叶鲜奶茶，少冰不另外加糖' },
  { name: '霸王茶姬 · 桂馥兰香', category: 'drink', place: '霸王茶姬', tags: ['鲜奶茶'], note: '清雅桂花乌龙茶底超香' },
  { name: '茶颜悦色 · 幽兰拿铁', category: 'drink', place: '茶颜悦色', tags: ['鲜奶茶'], note: '顶层奶油碧根果碎搅拌喝' },
  { name: '一点点 · 四季奶青加波霸', category: 'drink', place: '一点点', tags: ['鲜奶茶'], note: '三分糖去冰加免费波霸' },
  { name: '一点点 · 冰淇淋红茶', category: 'drink', place: '一点点', tags: ['鲜奶茶'], note: '三分糖少冰加奶霜' },
  { name: '茶百道 · 豆乳玉麒麟', category: 'drink', place: '茶百道', tags: ['鲜奶茶'], note: '厚厚豆乳奶盖配黄豆粉' },
  { name: '沪上阿姨 · 厚芋泥波波奶茶', category: 'drink', place: '沪上阿姨', tags: ['鲜奶茶'], note: '绵密芋泥配软糯麻薯' },
  { name: '古茗 · 布蕾脆脆奶芙', category: 'drink', place: '古茗', tags: ['鲜奶茶'], note: '烤布蕾风味香甜治愈' },
  { name: '喜茶 · 烤黑糖波波牛乳', category: 'drink', place: '喜茶', tags: ['鲜奶茶'], note: '温热喝黑糖珍珠软糯香浓' },
  { name: 'CoCo · 奶茶三兄弟', category: 'drink', place: 'CoCo都可', tags: ['鲜奶茶'], note: '布丁珍珠仙草经典满料' },
  { name: '阿嬷手作 · 打米麻薯', category: 'drink', place: '阿嬷手作 / 同款', tags: ['鲜奶茶'], note: '手打糯米麻薯拉丝超绝' },
  { name: '宇治抹茶红豆拿铁', category: 'drink', place: '奶茶铺', tags: ['鲜奶茶'], note: '微苦抹茶配绵软蜜豆' },

  // 果茶 / 清爽饮品 (8)
  { name: '喜茶 · 多肉葡萄', category: 'drink', place: '喜茶', tags: ['果茶'], note: '少甜去冰，芝士奶盖分装' },
  { name: '奈雪的茶 · 霸气芝士草莓', category: 'drink', place: '奈雪的茶', tags: ['果茶'], note: '满满新鲜草莓果肉' },
  { name: '茶百道 · 杨枝甘露', category: 'drink', place: '茶百道', tags: ['果茶'], note: '芒果西柚西米露小料超足' },
  { name: '古茗 · 超A芝士葡萄', category: 'drink', place: '古茗', tags: ['果茶'], note: '清爽解腻果肉超多' },
  { name: '蜜雪冰城 · 冰鲜柠檬水', category: 'drink', place: '蜜雪冰城', tags: ['果茶'], note: '4块钱的极致快乐，去冰微糖' },
  { name: '蜜雪冰城 · 满杯百香果', category: 'drink', place: '蜜雪冰城', tags: ['果茶'], note: '酸甜开胃加椰果珍珠' },
  { name: '手打鸭屎香柠檬茶', category: 'drink', place: '柠季 / 林里', tags: ['果茶'], note: '暴打香水柠檬超级解腻' },
  { name: '生打椰椰芒芒', category: 'drink', place: '果茶店', tags: ['果茶'], note: '浓郁生椰乳配大块芒果' },

  // 咖啡 (5)
  { name: '瑞幸 · 生椰拿铁', category: 'drink', place: '瑞幸咖啡', tags: ['咖啡'], note: '冰的不另外加糖，永远滴神' },
  { name: '瑞幸 · 丝绒拿铁', category: 'drink', place: '瑞幸咖啡', tags: ['咖啡'], note: '顺滑浓郁早八续命神器' },
  { name: '库迪 · 潘帕斯蓝生酪拿铁', category: 'drink', place: '库迪咖啡', tags: ['咖啡'], note: '颜值高奶香微咸' },
  { name: '星巴克 · 焦糖玛奇朵', category: 'drink', place: '星巴克', tags: ['咖啡'], note: '热饮焦糖淋酱冬天暖手' },
  { name: '冰椰青美式', category: 'drink', place: '咖啡馆 / 外卖', tags: ['咖啡'], note: '清爽消肿不发胖' },

  // 甜品 / 冰品 (5)
  { name: '顺德双皮奶加红豆', category: 'drink', place: '广式糖水铺', tags: ['甜品冰品'], note: '冷热都好吃，奶皮厚实' },
  { name: '鲜芋仙招牌芋圆冰', category: 'drink', place: '甜品店', tags: ['甜品冰品'], note: '两人分吃一碗刚好' },
  { name: '焦糖布丁舒芙蕾松饼', category: 'drink', place: '日式甜品店', tags: ['甜品冰品'], note: 'duangduang 入口即化' },
  { name: '蜜雪冰城 · 草莓摇摇奶昔', category: 'drink', place: '蜜雪冰城', tags: ['甜品冰品'], note: '性价比超高的冰爽甜品' },
  { name: '热可可配烤棉花糖', category: 'drink', place: '咖啡甜品铺', tags: ['甜品冰品'], note: '晚风吹完喝一杯幸福感爆棚' },
];

export function buildPresetFoodItems(slot: RoleId): FoodItem[] {
  return PRESET_FOOD_CATALOG_100.map((item, idx) => ({
    id: `food-preset-${idx + 1}`,
    name: item.name,
    category: item.category,
    place: item.place,
    tags: item.tags,
    note: item.note,
    addedBy: slot,
  }));
}

/**
 * 40 道高质感「每日一问」情侣双盲默契问答库
 */
export const DAILY_QUESTIONS: string[] = [
  '如果现在给你一张不限地点的双人机票，你最想带我去哪里？',
  '最近我做过哪件小事，让你突然觉得特别安心或心动？',
  '回忆一下，你对我的第一印象和现在的反差有多大？',
  '如果明天我们可以彻底放空一整天，你理想中的约会行程是什么？',
  '在你心里，我们一起吃过最难忘的一顿饭是哪一顿？',
  '当你累了一天的时候，我用什么方式安慰你最有效？',
  '有什么小习惯是你跟我在一起之后才慢慢养成的？',
  '如果我们以后养一只小宠物，你想养什么品种，叫什么名字？',
  '有没有一首歌，每次听见就会立刻想起我？',
  '在我们的恋爱里，哪个瞬间你最想按下暂停键永远定格？',
  '如果可以给我贴三个专属形容词标签，你会贴哪三个？',
  '你觉得我们俩最有默契的一次经历是什么？',
  '以后住进属于我们的小家，你最想在客厅放一件什么东西？',
  '如果我心情低落不想说话，你希望怎么陪在我身边？',
  '今年剩下的时间里，你最期待和我一起完成哪一件小事？',
  '你最喜欢听我叫你什么称呼？',
  '如果能穿越回我们刚认识的那一天，你想对当时的我说什么？',
  '你觉得我身上最可爱的一个小缺点是什么？',
  '周末下雨不能出门，在屋里做哪件事会让你觉得最幸福？',
  '如果拍一部关于我们的短片，你会给它起什么片名？',
  '你悄悄珍藏了我哪一张照片，或者哪一句聊天记录？',
  '当我们意见不一致时，你最希望我们用什么语气沟通？',
  '如果今晚去夜市只能买三样小吃，你会选哪三样和我分着吃？',
  '你觉得哪一个季节最适合我们俩一起去散步？',
  '如果我要给你准备一份不贵但走心的小礼物，你悄悄给个提示吧～',
  '你什么时候会突然特别想抱抱我？',
  '说出三件我们一起去过、还想再二刷的地方！',
  '在别人面前提起我的时候，你通常怎么介绍我？',
  '如果可以拥有一个双人超能力，你最想要哪一种？',
  '今天过得怎么样？有没有哪一秒想立刻分享给我听？',
  '你觉得我们在一起之后，自己变得更好的地方是什么？',
  '如果以后一起做饭，你擅长拿手菜还是负责洗碗打下手？',
  '你最喜欢我们一起看过的哪部电影或综艺？',
  '如果十年后的我们打开这本小窝，你最想给未来的我们留一句话是什么？',
  '有没有一个地方，你每次路过都会想起和我在一起的画面？',
  '凌晨一点突然饿了，你最想拉我出门吃什么夜宵？',
  '你觉得我笑起来最好看的时候是什么时候？',
  '如果明天醒来我们互换身体一天，你最想替我体验什么？',
  '最近有没有什么小小压力，想靠在我肩膀上吐槽一下？',
  '用一句话总结此时此刻你对我的心情吧！',
];

export function getTodayQuestion(dateStr: string): string {
  // 根据日期字符串稳定哈希选出当天唯一题目，两台手机永远一致
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return DAILY_QUESTIONS[hash % DAILY_QUESTIONS.length];
}
