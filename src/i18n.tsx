import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Category } from './types';

export type Lang = 'zh' | 'en';

const STORAGE_KEY = 'huaxiao_lang';

const zh = {
  'tabs.home': '首页',
  'tabs.add': '记一笔',
  'tabs.settings': '设置',

  'app.title': '花销账单审查',

  'dash.overview': '账目概览',
  'dash.loading': '加载中…',
  'dash.netIncome': '净收入',
  'dash.income': '收入',
  'dash.incomeLabel': '{period}收入',
  'dash.expenses': '支出',
  'dash.budgetUse': '预算使用',
  'dash.budgetScope': '预算按本月全部支出计算，不受收支类型筛选影响。',
  'dash.used': '已用',
  'dash.budget': '预算',
  'dash.remaining': '剩余',
  'dash.noBudget': '尚未设置预算，去「设置」里设定总额度',
  'dash.detail': '账目明细',

  'tier.ample': '充足',
  'tier.tight': '紧张',
  'tier.critical': '告急',

  'period.thisMonth': '本月',
  'period.thisYear': '今年',
  'period.thisWeek': '本星期',
  'filter.time': '时间筛选',
  'filter.range': '日期范围',
  'filter.apply': '应用',
  'filter.rangeHint': '包含开始和结束当天。点击“应用”后更新结果，此前保持原筛选。',
  'filter.rangeError': '请填写有效的开始和结束日期，结束日期不能早于开始日期。',
  'period.all': '全部时间',
  'period.year': '{year}年',
  'period.month': '{month}月',
  'period.day': '{day}',

  'common.all': '全部',

  'kind.income': '收入',
  'kind.expense': '支出',

  'filter.year': '指定年份',
  'filter.month': '指定月份',
  'filter.day': '指定日期',

  'list.empty': '该筛选条件下没有账目',
  'list.receipt': '收据',
  'list.delete': '删除',
  'list.deleteConfirm': '确定要永久删除这笔账单吗？',
  'list.deleteErr': '删除失败，请检查浏览器存储空间后重试',
  'list.untitled': '未命名',
  'list.photoCount': '照片 {count} 张',
  'list.noPhotos': '暂无照片',
  'list.previewPhoto': '预览照片：{name}',

  'form.add': '记一笔',
  'form.amount': '金额（¥）',
  'form.date': '日期',
  'form.merchant': '商家',
  'form.category': '分类',
  'form.notes': '备注',
  'form.save': '保存',
  'form.saving': '保存中…',
  'form.saveErr': '保存失败，可能是浏览器存储空间不足，请清理空间后重试',
  'form.attached': '已附加',
  'form.optional': '可选',
  'form.merchantPh': '例如：星巴克',
  'form.amountErr': '请输入有效的金额',
  'form.categoryErr': '请选择一个分类',
  'form.dateErr': '请输入有效日期，不能留空或使用不存在的日期。',
  'receipt.reviewFields': '识别的日期或分类不适用，请重新填写日期或选择对应收支类型的分类。',
  'receipt.privacy': '配置 API Key 后，选择收据会将其内容及分类列表发送给 Anthropic。请先遮挡不必要的敏感信息；PDF 会按原文件发送，可能包含元数据。未配置 Key 时仅在本机保存。',
  'photo.privacy': '新照片会转为静态 JPEG 并移除原文件元数据；透明背景变为白色。已有照片保持不变。',
  'loc.privacy': '输入搜索词会发送给 Photon；点击定位会将坐标发送给 Nominatim 解析地址。',
  'map.privacy': '地图瓦片由 OpenStreetMap 提供，会收到 IP 和所查看区域的瓦片请求，不接收账单金额或备注。',

  'receipt.title': '收据上传',
  'receipt.desc': '上传收据照片或 PDF，自动识别支出/收入与分类。未配置 API Key 时，收据将作为附件保存并手动填写。',
  'receipt.camera': '拍照',
  'receipt.photo': '上传照片',
  'receipt.pdf': '上传 PDF',
  'receipt.analyzing': '正在分析收据…',
  'receipt.readErr': '读取文件失败',
  'receipt.analyzeErr': '分析失败，请手动填写',
  'file.tooLarge': '文件过大，请选择不超过 {size} MB 的文件',
  'photo.readErr': '部分照片读取失败，请重新选择',

  'settings.title': '设置',
  'settings.budget': '预算设置',
  'settings.amountPh': '总额度',
  'settings.save': '保存',
  'settings.aiTitle': 'AI 收据识别（可选）',
  'settings.aiDesc': '不填 API Key 也可以正常使用：上传收据将作为附件保存并手动填写。填写后会自动识别支出/收入与分类。',
  'settings.keyPh': 'Anthropic API Key',
  'settings.saveKey': '保存 Key',
  'settings.clear': '清除',
  'settings.model': '识别模型',
  'settings.saveModel': '保存模型',
  'settings.moreAccurate': '（更准）',
  'settings.faster': '（更快更省）',
  'settings.privacy': '密钥仅保存在本机浏览器，仅在上传收据时直接发送给 Anthropic API，不会上传到其他服务器。注意：任何能访问本机的人都能看到该密钥。',
  'settings.flashBudget': '预算已保存',
  'settings.flashKey': 'API Key 已保存（仅存于本机）',
  'settings.flashKeyCleared': 'API Key 已清除',
  'settings.flashModel': '识别模型已保存',

  'lang.label': '语言',

  'cat.manage': '分类管理',
  'cat.collapse': '收起',
  'cat.add': '新增分类',
  'cat.icon': '图标',
  'cat.name': '中文名',
  'cat.nameEn': '英文名（可选）',
  'cat.save': '保存分类',
  'cat.custom': '自定义',
  'cat.namePh': '例如：宠物',
  'cat.nameEnPh': '例如：Pets',

  'viewer.close': '关闭',
  'viewer.loading': '加载中…',

  'err.noKey': '未配置 API Key',
  'err.unrecognized': '无法识别这张收据，请手动输入',
  'err.invalidKey': 'API Key 无效，请在「设置」里检查并重新填写',
  'err.apiFail': '识别请求失败，请检查网络或稍后重试',

  'tabs.map': '地图',

  'list.edit': '编辑',

  'form.edit': '编辑账单',
  'form.location': '位置',
  'form.rating': '评分',
  'form.photos': '照片',

  'loc.ph': '搜索地点…',
  'loc.geolocate': '定位当前地点',
  'loc.clear': '清除位置',
  'loc.noGeo': '当前浏览器不支持定位',
  'loc.err': '定位失败，请稍后重试',
  'loc.denied': '已拒绝定位权限',

  'rating.clear': '清除',

  'map.filters': '筛选',
  'map.minRating': '最低评分',
  'map.from': '开始日期',
  'map.to': '结束日期',
  'map.minAmount': '最小金额',
  'map.maxAmount': '最大金额',
  'map.reset': '重置',
  'map.empty': '没有符合条件的账单',

  'filter.kind': '类型',
  'filter.category': '分类',
} as const;

export type MessageKey = keyof typeof zh;

const en: Record<MessageKey, string> = {
  'tabs.home': 'Home',
  'tabs.add': 'Add',
  'tabs.settings': 'Settings',

  'app.title': 'Spending Review',

  'dash.overview': 'Overview',
  'dash.loading': 'Loading…',
  'dash.netIncome': 'Net Income',
  'dash.income': 'Income',
  'dash.incomeLabel': 'Income ({period})',
  'dash.expenses': 'Expenses',
  'dash.budgetUse': 'Budget Used',
  'dash.budgetScope': 'Based on all expenses this month, regardless of the income/expense filter.',
  'dash.used': 'Used',
  'dash.budget': 'Budget',
  'dash.remaining': 'Remaining',
  'dash.noBudget': 'No budget set yet — set one in Settings.',
  'dash.detail': 'Transactions',

  'tier.ample': 'Healthy',
  'tier.tight': 'Tight',
  'tier.critical': 'Critical',

  'period.thisMonth': 'This Month',
  'period.thisYear': 'This Year',
  'period.thisWeek': 'This Week',
  'filter.time': 'Time filter',
  'filter.range': 'Date Range',
  'filter.apply': 'Apply',
  'filter.rangeHint': 'Includes both dates. Results keep the previous filter until you select Apply.',
  'filter.rangeError': 'Enter valid start and end dates. The end cannot be before the start.',
  'period.all': 'All Time',
  'period.year': '{year}',
  'period.month': '{month}',
  'period.day': '{day}',

  'common.all': 'All',

  'kind.income': 'Income',
  'kind.expense': 'Expense',

  'filter.year': 'By Year',
  'filter.month': 'By Month',
  'filter.day': 'By Date',

  'list.empty': 'No records for this filter',
  'list.receipt': 'Receipt',
  'list.delete': 'Delete',
  'list.deleteConfirm': 'Permanently delete this entry?',
  'list.deleteErr': 'Delete failed. Check browser storage and try again.',
  'list.untitled': 'Untitled',
  'list.photoCount': 'Photos ({count})',
  'list.noPhotos': 'No photos',
  'list.previewPhoto': 'Preview photo: {name}',

  'form.add': 'Add Entry',
  'form.amount': 'Amount (¥)',
  'form.date': 'Date',
  'form.merchant': 'Merchant',
  'form.category': 'Category',
  'form.notes': 'Notes',
  'form.save': 'Save',
  'form.saving': 'Saving…',
  'form.saveErr': 'Save failed. Browser storage may be full; free some space and try again.',
  'form.attached': 'Attached',
  'form.optional': 'Optional',
  'form.merchantPh': 'e.g. Starbucks',
  'form.amountErr': 'Enter a valid amount',
  'form.categoryErr': 'Choose a category',
  'form.dateErr': 'Enter a valid calendar date. Blank or impossible dates cannot be saved.',
  'receipt.reviewFields': 'Check the recognized date and choose a category matching the income/expense type.',
  'receipt.privacy': 'With an API key configured, selecting a receipt sends its content and category list to Anthropic. Redact unnecessary sensitive details first. PDFs are sent unchanged and may contain metadata. Without a key, receipts stay on this device.',
  'photo.privacy': 'New photos are converted to static JPEGs without original file metadata; transparent areas become white. Existing photos are unchanged.',
  'loc.privacy': 'Search terms are sent to Photon. Using location sends coordinates to Nominatim to look up an address.',
  'map.privacy': 'OpenStreetMap receives your IP and tile requests for the viewed area, not transaction amounts or notes.',

  'receipt.title': 'Upload Receipt',
  'receipt.desc': 'Upload a receipt photo or PDF to auto-detect expense/income and category. Without an API key, the receipt is saved as an attachment for manual entry.',
  'receipt.camera': 'Camera',
  'receipt.photo': 'Upload Photo',
  'receipt.pdf': 'Upload PDF',
  'receipt.analyzing': 'Analyzing receipt…',
  'receipt.readErr': 'Failed to read file',
  'receipt.analyzeErr': 'Analysis failed — enter manually',
  'file.tooLarge': 'File is too large. Choose a file no larger than {size} MB.',
  'photo.readErr': 'Some photos could not be read. Please select them again.',

  'settings.title': 'Settings',
  'settings.budget': 'Budget',
  'settings.amountPh': 'Total budget',
  'settings.save': 'Save',
  'settings.aiTitle': 'AI Receipt Recognition (Optional)',
  'settings.aiDesc': 'Everything works without an API key — uploaded receipts are saved as attachments for manual entry. With a key, expense/income and category are auto-detected.',
  'settings.keyPh': 'Anthropic API Key',
  'settings.saveKey': 'Save Key',
  'settings.clear': 'Clear',
  'settings.model': 'Model',
  'settings.saveModel': 'Save Model',
  'settings.moreAccurate': '(more accurate)',
  'settings.faster': '(faster, cheaper)',
  'settings.privacy': 'Stored only in this browser and sent directly to the Anthropic API only when uploading a receipt. Note: anyone with access to this device can see this key.',
  'settings.flashBudget': 'Budget saved',
  'settings.flashKey': 'API Key saved (local only)',
  'settings.flashKeyCleared': 'API Key cleared',
  'settings.flashModel': 'Model saved',

  'lang.label': 'Language',

  'cat.manage': 'Categories',
  'cat.collapse': 'Collapse',
  'cat.add': 'New Category',
  'cat.icon': 'Icon',
  'cat.name': 'Chinese Name',
  'cat.nameEn': 'English Name (optional)',
  'cat.save': 'Save Category',
  'cat.custom': 'Custom',
  'cat.namePh': 'e.g. Pets',
  'cat.nameEnPh': 'e.g. Pets',

  'viewer.close': 'Close',
  'viewer.loading': 'Loading…',

  'err.noKey': 'No API key configured',
  'err.unrecognized': "Couldn't read this receipt — enter manually",
  'err.invalidKey': 'Invalid API key. Please check it in Settings.',
  'err.apiFail': 'Recognition request failed. Check your connection and try again later.',

  'tabs.map': 'Map',

  'list.edit': 'Edit',

  'form.edit': 'Edit Entry',
  'form.location': 'Location',
  'form.rating': 'Rating',
  'form.photos': 'Photos',

  'loc.ph': 'Search place…',
  'loc.geolocate': 'Use current location',
  'loc.clear': 'Clear location',
  'loc.noGeo': 'Geolocation is not supported',
  'loc.err': 'Could not get location',
  'loc.denied': 'Location permission denied',

  'rating.clear': 'Clear',

  'map.filters': 'Filters',
  'map.minRating': 'Min rating',
  'map.from': 'From',
  'map.to': 'To',
  'map.minAmount': 'Min amount',
  'map.maxAmount': 'Max amount',
  'map.reset': 'Reset',
  'map.empty': 'No matching entries',

  'filter.kind': 'Type',
  'filter.category': 'Category',
};

export const messages: Record<Lang, Record<MessageKey, string>> = { zh, en };

export function getLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

export function writeLang(lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
}

export function translate(lang: Lang, key: MessageKey, params?: Record<string, string>): string {
  const s = messages[lang][key] ?? messages.zh[key] ?? key;
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => params[k] ?? '');
}

export function catLabel(c: Category, lang: Lang): string {
  return lang === 'en' ? c.nameEn || c.name : c.name;
}

type T = (key: MessageKey, params?: Record<string, string>) => string;

interface I18nContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: T;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getLang());

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    writeLang(l);
  }, []);

  const t = useCallback<T>((key, params) => translate(lang, key, params), [lang]);

  useEffect(() => {
    document.title = translate(lang, 'app.title');
  }, [lang]);

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
