import type {
  ConsumptionOrder,
  DateBehavior,
  EventType,
  SupportedLang,
  Verification,
} from '../../data/schema';

export const LANG_OPTIONS: Array<{ id: SupportedLang; label: string }> = [
  { id: 'zh-CN', label: '简体中文' },
  { id: 'zh-TW', label: '繁體中文' },
  { id: 'en', label: 'English' },
  { id: 'ja', label: '日本語' },
];

export interface UITranslations {
  brandSub: string;
  hourlyBadge: (hours: number) => string;
  lastSyncedLabel: string;
  all: string;
  weekdays: string[];
  today: string;
  jumpToday: string;
  viewCalendar: string;
  viewList: string;
  tzLocalPrefix: string;
  tzHint: string;
  sameDayCount: (n: number) => string;
  noEventsMonth: string;
  trackingSince: (month: string) => string;
  stats: {
    total: string;
    quotaReset: string;
    resetCard: string;
    perks: string;
  };
  eventTypes: Record<EventType, string>;
  shiftShort: Record<DateBehavior, string>;
  shiftFull: Record<DateBehavior, string>;
  trigger: { auto: string; manual: string };
  verify: Record<Verification, string>;
  status: { confirmed: string; upcoming: string };
  timeTbdLabel: string;
  upcomingAutoUpdateHint: string;
  consumption: Record<ConsumptionOrder, string>;
  labels: {
    legendMode: string;
    legendShift: string;
    localTime: string;
    utcTime: string;
    activation: string;
    consumptionOrder: string;
    expires: string;
    recurrence: string;
    plans: string;
    sources: string;
    noExpire: string;
    subscribeIcs: string;
    submitIntel: string;
    rulesAndCalc: string;
    dayMode: string;
    nightMode: string;
    providerEvents: (n: number) => string;
    legendToggle: string;
    regularPrefix: string;
    eventShare: string;
  };
  drawer: {
    title: string;
    tabRules: string;
    tabCalc: string;
    close: string;
    calcProvider: string;
    calcMode: string;
    calcRolling: string;
    calcMonthly: string;
    calcLastTrigger: string;
    calcCycleHours: string;
    calcBillingDay: string;
    calcNextReset: string;
    calcCountdown: string;
    calcReady: string;
    calcNote: string;
    icsTitle: string;
    icsDesc: string;
    icsAll: string;
  };
}

export const TRANSLATIONS: Record<SupportedLang, UITranslations> = {
  'zh-CN': {
    brandSub: 'AI 御三家重置与福利日历',
    hourlyBadge: (h) => `每 ${h}h 云端自动巡检`,
    lastSyncedLabel: '最近同步',
    all: '全部',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    today: '今',
    jumpToday: '回到本月',
    viewCalendar: '月历',
    viewList: '列表',
    tzLocalPrefix: '本地默认',
    tzHint: '点击极简图标卡查看右侧详细规则 · 切换时区实时重算跨日落点',
    sameDayCount: (n) => `当天共 ${n} 条记录`,
    noEventsMonth: '当前筛选条件下本月暂无记录',
    trackingSince: (m) => `统计始于 ${m}`,
    stats: {
      total: '累计收录',
      quotaReset: '额度重置',
      resetCard: '重置卡',
      perks: '多倍 / 赠金 / 解锁',
    },
    eventTypes: {
      quota_reset: '额度重置',
      reset_card: '重置卡',
      multiplier_boost: '多倍福利',
      bonus_credit: '赠金额度',
      promo_unlock: '限时解锁',
      policy_change: '规则变更',
    },
    shiftShort: {
      fixed: '不顺延',
      shifted: '顺延重置日',
      rolling: '滚动顺延',
      recurring: '定期循环',
      one_time: '独立不改周期',
    },
    shiftFull: {
      fixed: '锁定原重置日 · 不顺延',
      shifted: '重置后顺延重置日 · 重新起算',
      rolling: '滑动窗口 · 下次使用重新计时',
      recurring: '定期循环生效 · 不改常规锚点',
      one_time: '独立福利池 · 不影响原有周期',
    },
    trigger: { auto: '自动生效', manual: '需手动领取 / 激活' },
    verify: { official: '官方公告', community: '社区实测', baseline: '26.12 初始基准' },
    status: { confirmed: '已落地', upcoming: '预告待定' },
    timeTbdLabel: '具体时间待定 (TBD)',
    upcomingAutoUpdateHint: '未来预告：云端每小时巡检会在官方落地具体时间后自动修正并刷新日历。',
    consumption: {
      prioritize_bonus: '优先消耗福利池',
      after_base: '基础额度用完后扣减',
      replaces_current: '直接清零当前已用计数',
      not_applicable: '政策规则项 / 不涉及扣减顺序',
    },
    labels: {
      legendMode: '形式',
      legendShift: '重置日',
      localTime: '所选时区时间',
      utcTime: '原始 UTC 时间',
      activation: '触发方式',
      consumptionOrder: '消耗顺序',
      expires: '截止 / 过期',
      recurrence: '循环规律',
      plans: '适用套餐',
      sources: '信息来源',
      noExpire: '当期生效 · 无过期限制',
      subscribeIcs: '订阅 .ics 日历',
      submitIntel: '提交新情报',
      rulesAndCalc: '常规周期 & 倒计时助手',
      dayMode: '日间',
      nightMode: '夜间',
      providerEvents: (n) => `${n} 条`,
      legendToggle: '图例',
      regularPrefix: '常规周期',
      eventShare: '事件占比',
    },
    drawer: {
      title: '御三家常规重置周期 & 个人倒计时',
      tabRules: '常规周期速查',
      tabCalc: '个人重置倒计时',
      close: '关闭',
      calcProvider: '选择厂商',
      calcMode: '周期模式',
      calcRolling: '滚动窗口（如 3h / 5h / 7d）',
      calcMonthly: '固定月度账单日',
      calcLastTrigger: '上次首次使用 / 激活时间（本地）',
      calcCycleHours: '窗口时长（小时）',
      calcBillingDay: '每月重置日（1–28日）',
      calcNextReset: '预计下次重置时间',
      calcCountdown: '剩余倒计时',
      calcReady: '当前周期已可重置！',
      calcNote: '数据仅保存在你的浏览器本地（localStorage），不会上传服务器。',
      icsTitle: '日历订阅（.ics）',
      icsDesc: '构建时自动生成，可直接添加到 Apple 日历 / Google 日历。',
      icsAll: '下载 / 订阅全量 .ics',
    },
  },
  'zh-TW': {
    brandSub: 'AI 御三家重置與福利日曆',
    hourlyBadge: (h) => `每 ${h}h 雲端自動巡檢`,
    lastSyncedLabel: '最近同步',
    all: '全部',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    today: '今',
    jumpToday: '回到本月',
    viewCalendar: '月曆',
    viewList: '列表',
    tzLocalPrefix: '本地預設',
    tzHint: '點擊極簡圖示卡查看右側詳細規則 · 切換時區即時重算跨日落點',
    sameDayCount: (n) => `當天共 ${n} 筆記錄`,
    noEventsMonth: '目前篩選條件下本月暫無記錄',
    trackingSince: (m) => `統計始於 ${m}`,
    stats: {
      total: '累計收錄',
      quotaReset: '額度重置',
      resetCard: '重置卡',
      perks: '多倍 / 贈金 / 解鎖',
    },
    eventTypes: {
      quota_reset: '額度重置',
      reset_card: '重置卡',
      multiplier_boost: '多倍福利',
      bonus_credit: '贈金額度',
      promo_unlock: '限時解鎖',
      policy_change: '規則變更',
    },
    shiftShort: {
      fixed: '不順延',
      shifted: '順延重置日',
      rolling: '滾動順延',
      recurring: '定期循環',
      one_time: '獨立不改週期',
    },
    shiftFull: {
      fixed: '鎖定原重置日 · 不順延',
      shifted: '重置後順延重置日 · 重新起算',
      rolling: '滑動視窗 · 下次使用重新計時',
      recurring: '定期循環生效 · 不改常規錨點',
      one_time: '獨立福利池 · 不影響原有週期',
    },
    trigger: { auto: '自動生效', manual: '需手動領取 / 啟用' },
    verify: { official: '官方公告', community: '社群實測', baseline: '26.12 初始基準' },
    status: { confirmed: '已落地', upcoming: '預告待定' },
    timeTbdLabel: '具體時間待定 (TBD)',
    upcomingAutoUpdateHint: '未來預告：雲端每小時巡檢會在官方落地具體時間後自動修正並更新日曆。',
    consumption: {
      prioritize_bonus: '優先消耗福利池',
      after_base: '基礎額度用完後扣減',
      replaces_current: '直接清零目前計數',
      not_applicable: '政策規則項 / 不涉及扣減順序',
    },
    labels: {
      legendMode: '形式',
      legendShift: '重置日',
      localTime: '所選時區時間',
      utcTime: '原始 UTC 時間',
      activation: '觸發方式',
      consumptionOrder: '消耗順序',
      expires: '截止 / 過期',
      recurrence: '循環規律',
      plans: '適用方案',
      sources: '資訊來源',
      noExpire: '當期生效 · 無過期限制',
      subscribeIcs: '訂閱 .ics 日曆',
      submitIntel: '提交新情報',
      rulesAndCalc: '常規週期 & 倒數助手',
      dayMode: '日間',
      nightMode: '夜間',
      providerEvents: (n) => `${n} 筆`,
      legendToggle: '圖例',
      regularPrefix: '常規週期',
      eventShare: '事件佔比',
    },
    drawer: {
      title: '御三家常規重置週期 & 個人倒數',
      tabRules: '常規週期速查',
      tabCalc: '個人重置倒數',
      close: '關閉',
      calcProvider: '選擇廠商',
      calcMode: '週期模式',
      calcRolling: '滾動視窗（如 3h / 5h / 7d）',
      calcMonthly: '固定月度帳單日',
      calcLastTrigger: '上次首次使用 / 啟用時間（本地）',
      calcCycleHours: '視窗時長（小時）',
      calcBillingDay: '每月重置日（1–28日）',
      calcNextReset: '預計下次重置時間',
      calcCountdown: '剩餘倒數',
      calcReady: '目前週期已可重置！',
      calcNote: '資料僅儲存在你的瀏覽器本地（localStorage），不會上傳伺服器。',
      icsTitle: '日曆訂閱（.ics）',
      icsDesc: '建置時自動產生，可直接加入 Apple 日曆 / Google 日曆。',
      icsAll: '下載 / 訂閱全量 .ics',
    },
  },
  en: {
    brandSub: 'AI Big-3 Reset & Perk Calendar',
    hourlyBadge: (h) => `Cloud Sync Every ${h}h`,
    lastSyncedLabel: 'Last Synced',
    all: 'All',
    weekdays: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    today: 'NOW',
    jumpToday: 'This Month',
    viewCalendar: 'Month',
    viewList: 'Timeline',
    tzLocalPrefix: 'Local',
    tzHint: 'Click any compact icon pill for full details · Timezone switch recalculates dates live',
    sameDayCount: (n) => `${n} events on this day`,
    noEventsMonth: 'No tracked events for this month under current filters',
    trackingSince: (m) => `Tracking since ${m}`,
    stats: {
      total: 'Tracked Events',
      quotaReset: 'Quota Resets',
      resetCard: 'Reset Cards',
      perks: 'Boosts / Credits / Unlocks',
    },
    eventTypes: {
      quota_reset: 'Quota Reset',
      reset_card: 'Reset Card',
      multiplier_boost: 'Multiplier',
      bonus_credit: 'Bonus Credit',
      promo_unlock: 'Promo Unlock',
      policy_change: 'Rule Update',
    },
    shiftShort: {
      fixed: 'Fixed',
      shifted: 'Shifts',
      rolling: 'Rolling',
      recurring: 'Recurring',
      one_time: 'One-Time',
    },
    shiftFull: {
      fixed: 'Fixed Reset Date · No Shift',
      shifted: 'Shifts Reset Date · Restarts Cycle',
      rolling: 'Rolling Window · Restarts on Next Use',
      recurring: 'Recurring Perk · Base Anchor Unchanged',
      one_time: 'Standalone Pool · Cycle Unchanged',
    },
    trigger: { auto: 'Auto Applied', manual: 'Manual Claim / Activate' },
    verify: { official: 'Official', community: 'Community Verified', baseline: '2026-12 Baseline' },
    status: { confirmed: 'Confirmed', upcoming: 'Upcoming' },
    timeTbdLabel: 'Exact time TBD',
    upcomingAutoUpdateHint: 'Upcoming announcement: Hourly cloud sync will automatically update the exact time once it lands.',
    consumption: {
      prioritize_bonus: 'Consumes bonus pool first',
      after_base: 'Applies after base quota runs out',
      replaces_current: 'Wipes current usage counter',
      not_applicable: 'Policy update / N/A',
    },
    labels: {
      legendMode: 'Type',
      legendShift: 'Date',
      localTime: 'Selected Timezone',
      utcTime: 'Original UTC',
      activation: 'Activation',
      consumptionOrder: 'Consumption Order',
      expires: 'Expires',
      recurrence: 'Recurrence',
      plans: 'Eligible Plans',
      sources: 'Sources',
      noExpire: 'Immediate · No Expiry',
      subscribeIcs: 'Subscribe .ics',
      submitIntel: 'Submit Intel',
      rulesAndCalc: 'Cycle Rules & Countdown',
      dayMode: 'Light',
      nightMode: 'Dark',
      providerEvents: (n) => `${n}`,
      legendToggle: 'Legend',
      regularPrefix: 'Regular',
      eventShare: 'Share',
    },
    drawer: {
      title: 'Big-3 Baseline Rules & Personal Countdown',
      tabRules: 'Baseline Rules',
      tabCalc: 'Personal Countdown',
      close: 'Close',
      calcProvider: 'Provider',
      calcMode: 'Cycle Mode',
      calcRolling: 'Rolling Window (3h / 5h / 7d)',
      calcMonthly: 'Fixed Monthly Billing Day',
      calcLastTrigger: 'Last First-Use / Activation (Local)',
      calcCycleHours: 'Window Length (Hours)',
      calcBillingDay: 'Monthly Reset Day (1–28)',
      calcNextReset: 'Next Estimated Reset',
      calcCountdown: 'Time Remaining',
      calcReady: 'Window ready for reset!',
      calcNote: 'Stored locally in your browser (localStorage) only.',
      icsTitle: 'Calendar Feeds (.ics)',
      icsDesc: 'Generated automatically on every build for Apple / Google Calendar.',
      icsAll: 'Download / Subscribe Full .ics',
    },
  },
  ja: {
    brandSub: 'AI 御三家リセット＆特典カレンダー',
    hourlyBadge: (h) => `${h}時間ごとにクラウド同期`,
    lastSyncedLabel: '最終同期',
    all: 'すべて',
    weekdays: ['日', '月', '火', '水', '木', '金', '土'],
    today: '今日',
    jumpToday: '今月へ',
    viewCalendar: '月表示',
    viewList: '一覧',
    tzLocalPrefix: 'ローカル',
    tzHint: 'アイコンをクリックすると右側に詳細表示 · タイムゾーン切替で日付も自動再計算',
    sameDayCount: (n) => `同日 ${n} 件のイベント`,
    noEventsMonth: '現在のフィルター条件に該当するイベントはありません',
    trackingSince: (m) => `${m} より集計開始`,
    stats: {
      total: '累計件数',
      quotaReset: '枠リセット',
      resetCard: 'リセットカード',
      perks: '倍率・クレジット・開放',
    },
    eventTypes: {
      quota_reset: '枠リセット',
      reset_card: 'リセットカード',
      multiplier_boost: '倍率特典',
      bonus_credit: '追加クレジット',
      promo_unlock: '期間限定開放',
      policy_change: 'ルール変更',
    },
    shiftShort: {
      fixed: '固定',
      shifted: '順延',
      rolling: 'ローリング',
      recurring: '定期サイクル',
      one_time: '単発',
    },
    shiftFull: {
      fixed: 'リセット日固定 · 延長なし',
      shifted: 'リセット日順延 · 周期を再計算',
      rolling: 'ローリング枠 · 次回利用から計測',
      recurring: '定期特典 · 基本周期は不変',
      one_time: '独立ボーナス · 周期への影響なし',
    },
    trigger: { auto: '自動適用', manual: '手動受取 / アクティベート' },
    verify: { official: '公式発表', community: 'コミュニティ確認', baseline: '2026-12 初期基準' },
    status: { confirmed: '実施済み', upcoming: '予告・予定' },
    timeTbdLabel: '時刻未定 (TBD)',
    upcomingAutoUpdateHint: '事前予告：実施時刻が確定次第、1時間ごとの自動同期で正確な時刻へ自動更新されます。',
    consumption: {
      prioritize_bonus: '特典枠を優先消費',
      after_base: '基本枠の消化後に適用',
      replaces_current: '現在の使用量カウントをリセット',
      not_applicable: 'ポリシー変更 / 該当なし',
    },
    labels: {
      legendMode: '種別',
      legendShift: '周期',
      localTime: '選択タイムゾーン',
      utcTime: '元の UTC 時刻',
      activation: '適用方式',
      consumptionOrder: '消費順序',
      expires: '有効期限',
      recurrence: '定期ルール',
      plans: '対象プラン',
      sources: '情報ソース',
      noExpire: '即時適用 · 期限なし',
      subscribeIcs: '.ics 購読',
      submitIntel: '情報提供',
      rulesAndCalc: '通常周期＆カウントダウン',
      dayMode: 'ライト',
      nightMode: 'ダーク',
      providerEvents: (n) => `${n}件`,
      legendToggle: '凡例',
      regularPrefix: '通常周期',
      eventShare: '割合',
    },
    drawer: {
      title: '御三家の通常リセット周期＆個人タイマー',
      tabRules: '通常周期一覧',
      tabCalc: '個人カウントダウン',
      close: '閉じる',
      calcProvider: 'プロバイダー',
      calcMode: '周期タイプ',
      calcRolling: 'ローリング枠（3h / 5h / 7日）',
      calcMonthly: '月次固定リセット日',
      calcLastTrigger: '前回の初回利用 / 起動時刻（ローカル）',
      calcCycleHours: 'ウィンドウ時間（時間）',
      calcBillingDay: '毎月のリセット日（1〜28日）',
      calcNextReset: '次回リセット予定',
      calcCountdown: '残り時間',
      calcReady: 'リセット可能です！',
      calcNote: '設定はブラウザのローカル（localStorage）にのみ保存されます。',
      icsTitle: 'カレンダー購読 (.ics)',
      icsDesc: 'ビルド時に自動生成され、Apple / Google カレンダーに登録できます。',
      icsAll: '全件 .ics をダウンロード',
    },
  },
};

export function detectDefaultLang(): SupportedLang {
  try {
    const saved = localStorage.getItem('resetpulse-lang') as SupportedLang | null;
    if (saved && saved in TRANSLATIONS) return saved;
    const nav = (navigator.language || 'en').toLowerCase();
    if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-hant')) return 'zh-TW';
    if (nav.startsWith('zh')) return 'zh-CN';
    if (nav.startsWith('ja')) return 'ja';
    return 'en';
  } catch {
    return 'zh-CN';
  }
}
