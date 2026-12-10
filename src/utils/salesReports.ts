import { Order } from '../types/saas';

export type ReportPeriodType = 'diario' | 'semanal' | 'mensual' | 'trimestral';

export interface ReportSubperiodRow {
  key: string;
  label: string;
  ordersCount: number;
  deliveredCount: number;
  canceledCount: number;
  unitsSold: number;
  revenue: number;
  deliveredRevenue: number;
}

export interface ReportChannelRow {
  channel: Order['channel'];
  ordersCount: number;
  unitsSold: number;
  revenue: number;
  sharePercent: number;
}

export interface ReportTopProductRow {
  productName: string;
  variantName: string;
  unitsSold: number;
  ordersCount: number;
  revenue: number;
}

export interface ReportOrderRow {
  id: string;
  orderNumber: string;
  dateKey: string;
  dateTimeLabel: string;
  customerName: string;
  customerPhone: string;
  channel: Order['channel'];
  status: Order['status'];
  itemsCount: number;
  itemsSummary: string;
  total: number;
}

export interface SalesReportData {
  periodType: ReportPeriodType;
  periodTitle: string;
  periodSubtitle: string;
  rangeStartKey: string;
  rangeEndKey: string;
  tenantName: string;
  generatedAt: string;
  channelFilter: string;
  summary: {
    totalOrdersValid: number;
    deliveredOrders: number;
    pendingOrConfirmedOrders: number;
    canceledOrders: number;
    totalUnitsSold: number;
    grossRevenue: number;
    deliveredRevenue: number;
    pendingRevenue: number;
    canceledAmount: number;
    averageTicket: number;
  };
  subperiods: ReportSubperiodRow[];
  channels: ReportChannelRow[];
  topProducts: ReportTopProductRow[];
  orderRows: ReportOrderRow[];
}

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const SHORT_MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function getLimaDateKey(input?: string | Date): string {
  const date = input instanceof Date ? input : input ? new Date(input) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // Fallback if timezone database unavailable
  }
  return date.toISOString().slice(0, 10);
}

export function getLimaHour(input?: string | Date): number {
  const date = input instanceof Date ? input : input ? new Date(input) : new Date();
  if (Number.isNaN(date.getTime())) return 12;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hr = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    return Number.isFinite(hr) ? hr % 24 : 12;
  } catch {
    return date.getHours();
  }
}

export function formatLimaDateTime(input: string): string {
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return input;
  try {
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString('es-PE');
  }
}

function parseDateKeyToUtcNoon(dateKey: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) {
    const today = getLimaDateKey();
    return parseDateKeyToUtcNoon(today);
  }
  const [, y, m, d] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0));
}

function formatUtcDateKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKeyToUtcNoon(dateKey);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatUtcDateKey(d);
}

function formatHumanDateKey(dateKey: string): string {
  const d = parseDateKeyToUtcNoon(dateKey);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = SHORT_MONTHS_ES[d.getUTCMonth()] || '';
  const year = d.getUTCFullYear();
  return `${day} ${mon} ${year}`;
}

function computePeriodBounds(params: {
  periodType: ReportPeriodType;
  dateValue: string;
  monthValue: string;
  quarterYear: number;
  quarterNumber: 1 | 2 | 3 | 4;
}): {
  startKey: string;
  endKey: string;
  title: string;
  subtitle: string;
  buckets: { key: string; label: string; match: (dateKey: string, hour: number) => boolean }[];
} {
  const { periodType, dateValue, monthValue, quarterYear, quarterNumber } = params;

  if (periodType === 'diario') {
    const targetKey = /^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? dateValue : getLimaDateKey();
    const d = parseDateKeyToUtcNoon(targetKey);
    const weekday = WEEKDAYS_ES[d.getUTCDay()];
    const buckets = [
      { key: 'madrugada', label: '00:00 – 05:59', match: (_dk: string, hr: number) => hr >= 0 && hr < 6 },
      { key: 'manana', label: '06:00 – 11:59', match: (_dk: string, hr: number) => hr >= 6 && hr < 12 },
      { key: 'tarde', label: '12:00 – 17:59', match: (_dk: string, hr: number) => hr >= 12 && hr < 18 },
      { key: 'noche', label: '18:00 – 23:59', match: (_dk: string, hr: number) => hr >= 18 && hr <= 23 },
    ];
    return {
      startKey: targetKey,
      endKey: targetKey,
      title: `Informe Diario de Ventas`,
      subtitle: `${weekday} ${formatHumanDateKey(targetKey)}`,
      buckets,
    };
  }

  if (periodType === 'semanal') {
    const refKey = /^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? dateValue : getLimaDateKey();
    const refDate = parseDateKeyToUtcNoon(refKey);
    // Monday = 1 .. Sunday = 0 (treat Sunday as 7)
    const dow = refDate.getUTCDay() === 0 ? 7 : refDate.getUTCDay();
    const mondayKey = addDaysToDateKey(refKey, -(dow - 1));
    const sundayKey = addDaysToDateKey(mondayKey, 6);

    const buckets = Array.from({ length: 7 }, (_, i) => {
      const dayKey = addDaysToDateKey(mondayKey, i);
      const dayObj = parseDateKeyToUtcNoon(dayKey);
      const wd = WEEKDAYS_ES[dayObj.getUTCDay()];
      const num = String(dayObj.getUTCDate()).padStart(2, '0');
      return {
        key: dayKey,
        label: `${wd} ${num} ${SHORT_MONTHS_ES[dayObj.getUTCMonth()]}`,
        match: (dk: string) => dk === dayKey,
      };
    });

    return {
      startKey: mondayKey,
      endKey: sundayKey,
      title: `Informe Semanal de Ventas`,
      subtitle: `Del ${formatHumanDateKey(mondayKey)} al ${formatHumanDateKey(sundayKey)}`,
      buckets,
    };
  }

  if (periodType === 'mensual') {
    const matchMonth = /^(\d{4})-(\d{2})$/.exec(monthValue);
    const nowKey = getLimaDateKey();
    const year = matchMonth ? Number(matchMonth[1]) : Number(nowKey.slice(0, 4));
    const monthIdx = matchMonth ? Number(matchMonth[2]) - 1 : Number(nowKey.slice(5, 7)) - 1;
    const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
    const mm = String(monthIdx + 1).padStart(2, '0');
    const startKey = `${year}-${mm}-01`;
    const endKey = `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`;

    const weekRanges = [
      { label: `Sem 1 (01–07 ${SHORT_MONTHS_ES[monthIdx]})`, min: 1, max: 7 },
      { label: `Sem 2 (08–14 ${SHORT_MONTHS_ES[monthIdx]})`, min: 8, max: 14 },
      { label: `Sem 3 (15–21 ${SHORT_MONTHS_ES[monthIdx]})`, min: 15, max: 21 },
      { label: `Sem 4 (22–28 ${SHORT_MONTHS_ES[monthIdx]})`, min: 22, max: 28 },
    ];
    if (daysInMonth > 28) {
      weekRanges.push({
        label: `Cierre (29–${daysInMonth} ${SHORT_MONTHS_ES[monthIdx]})`,
        min: 29,
        max: daysInMonth,
      });
    }

    const buckets = weekRanges.map((wr, idx) => ({
      key: `sem-${idx + 1}`,
      label: wr.label,
      match: (dk: string) => {
        const dayNum = Number(dk.slice(8, 10));
        return dayNum >= wr.min && dayNum <= wr.max;
      },
    }));

    return {
      startKey,
      endKey,
      title: `Informe Mensual de Ventas`,
      subtitle: `${MONTH_NAMES_ES[monthIdx]} ${year}`,
      buckets,
    };
  }

  // Trimestral
  const startMonthIdx = (quarterNumber - 1) * 3;
  const endMonthIdx = startMonthIdx + 2;
  const endDays = new Date(Date.UTC(quarterYear, endMonthIdx + 1, 0)).getUTCDate();
  const startKey = `${quarterYear}-${String(startMonthIdx + 1).padStart(2, '0')}-01`;
  const endKey = `${quarterYear}-${String(endMonthIdx + 1).padStart(2, '0')}-${String(endDays).padStart(2, '0')}`;

  const buckets = [0, 1, 2].map((offset) => {
    const mIdx = startMonthIdx + offset;
    const prefix = `${quarterYear}-${String(mIdx + 1).padStart(2, '0')}`;
    return {
      key: prefix,
      label: `${MONTH_NAMES_ES[mIdx]} ${quarterYear}`,
      match: (dk: string) => dk.startsWith(prefix),
    };
  });

  return {
    startKey,
    endKey,
    title: `Informe Trimestral de Ventas`,
    subtitle: `T${quarterNumber} ${quarterYear} (${SHORT_MONTHS_ES[startMonthIdx]} – ${SHORT_MONTHS_ES[endMonthIdx]})`,
    buckets,
  };
}

export function buildSalesReport(params: {
  orders: Order[];
  tenantName: string;
  periodType: ReportPeriodType;
  dateValue: string;
  monthValue: string;
  quarterYear: number;
  quarterNumber: 1 | 2 | 3 | 4;
  channelFilter?: string;
}): SalesReportData {
  const channelFilter = params.channelFilter || 'todos';
  const bounds = computePeriodBounds(params);

  const enrichedOrders = params.orders
    .map((order) => ({
      order,
      dateKey: getLimaDateKey(order.createdAt),
      hour: getLimaHour(order.createdAt),
    }))
    .filter(({ order, dateKey }) => {
      if (dateKey < bounds.startKey || dateKey > bounds.endKey) return false;
      if (channelFilter !== 'todos' && order.channel !== channelFilter) return false;
      return true;
    })
    .sort((a, b) => (b.order.createdAt || '').localeCompare(a.order.createdAt || ''));

  const validEntries = enrichedOrders.filter(({ order }) => order.status !== 'cancelado');
  const deliveredEntries = validEntries.filter(({ order }) => order.status === 'entregado');
  const pendingOrConfirmedEntries = validEntries.filter(
    ({ order }) => order.status === 'creado' || order.status === 'confirmado'
  );
  const canceledEntries = enrichedOrders.filter(({ order }) => order.status === 'cancelado');

  const grossRevenue = validEntries.reduce((s, { order }) => s + (Number(order.total) || 0), 0);
  const deliveredRevenue = deliveredEntries.reduce((s, { order }) => s + (Number(order.total) || 0), 0);
  const pendingRevenue = pendingOrConfirmedEntries.reduce((s, { order }) => s + (Number(order.total) || 0), 0);
  const canceledAmount = canceledEntries.reduce((s, { order }) => s + (Number(order.total) || 0), 0);

  const totalUnitsSold = validEntries.reduce(
    (s, { order }) => s + (order.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0),
    0
  );

  const subperiods: ReportSubperiodRow[] = bounds.buckets.map((bucket) => {
    const matched = enrichedOrders.filter((entry) => bucket.match(entry.dateKey, entry.hour));
    const valid = matched.filter(({ order }) => order.status !== 'cancelado');
    const delivered = valid.filter(({ order }) => order.status === 'entregado');
    const canceled = matched.filter(({ order }) => order.status === 'cancelado');

    return {
      key: bucket.key,
      label: bucket.label,
      ordersCount: valid.length,
      deliveredCount: delivered.length,
      canceledCount: canceled.length,
      unitsSold: valid.reduce(
        (s, { order }) => s + (order.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0),
        0
      ),
      revenue: valid.reduce((s, { order }) => s + (Number(order.total) || 0), 0),
      deliveredRevenue: delivered.reduce((s, { order }) => s + (Number(order.total) || 0), 0),
    };
  });

  const channelNames: Order['channel'][] = ['WhatsApp', 'CatalogoWeb', 'TiendaFisica'];
  const channels: ReportChannelRow[] = channelNames
    .map((ch) => {
      const chOrders = validEntries.filter(({ order }) => order.channel === ch);
      const rev = chOrders.reduce((s, { order }) => s + (Number(order.total) || 0), 0);
      const units = chOrders.reduce(
        (s, { order }) => s + (order.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0),
        0
      );
      return {
        channel: ch,
        ordersCount: chOrders.length,
        unitsSold: units,
        revenue: rev,
        sharePercent: grossRevenue > 0 ? (rev / grossRevenue) * 100 : 0,
      };
    })
    .filter((c) => c.ordersCount > 0 || channelFilter === 'todos' || channelFilter === c.channel);

  const productMap = new Map<
    string,
    { productName: string; variantName: string; unitsSold: number; orderIds: Set<string>; revenue: number }
  >();

  for (const { order } of validEntries) {
    for (const item of order.items || []) {
      const key = `${item.productName}__${item.variantName}`;
      const existing = productMap.get(key) || {
        productName: item.productName,
        variantName: item.variantName,
        unitsSold: 0,
        orderIds: new Set<string>(),
        revenue: 0,
      };
      existing.unitsSold += Number(item.quantity) || 0;
      existing.revenue += Number(item.subtotal) || 0;
      existing.orderIds.add(order.id);
      productMap.set(key, existing);
    }
  }

  const topProducts: ReportTopProductRow[] = Array.from(productMap.values())
    .map((p) => ({
      productName: p.productName,
      variantName: p.variantName,
      unitsSold: p.unitsSold,
      ordersCount: p.orderIds.size,
      revenue: p.revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);

  const orderRows: ReportOrderRow[] = enrichedOrders.map(({ order, dateKey }) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    dateKey,
    dateTimeLabel: formatLimaDateTime(order.createdAt),
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    channel: order.channel,
    status: order.status,
    itemsCount: (order.items || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0),
    itemsSummary: (order.items || [])
      .map((it) => `${it.quantity}x ${it.productName} (${it.variantName})`)
      .join(' | '),
    total: Number(order.total) || 0,
  }));

  return {
    periodType: params.periodType,
    periodTitle: bounds.title,
    periodSubtitle: bounds.subtitle,
    rangeStartKey: bounds.startKey,
    rangeEndKey: bounds.endKey,
    tenantName: params.tenantName || 'Creativa Comercios',
    generatedAt: formatLimaDateTime(new Date().toISOString()),
    channelFilter,
    summary: {
      totalOrdersValid: validEntries.length,
      deliveredOrders: deliveredEntries.length,
      pendingOrConfirmedOrders: pendingOrConfirmedEntries.length,
      canceledOrders: canceledEntries.length,
      totalUnitsSold,
      grossRevenue,
      deliveredRevenue,
      pendingRevenue,
      canceledAmount,
      averageTicket: validEntries.length > 0 ? grossRevenue / validEntries.length : 0,
    },
    subperiods,
    channels,
    topProducts,
    orderRows,
  };
}

function csvCell(value: string | number): string {
  const s = String(value ?? '');
  if (/[",\n\r;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateSalesReportCsv(report: SalesReportData): string {
  const lines: string[] = [];
  const pushRow = (cols: (string | number)[]) => lines.push(cols.map(csvCell).join(','));

  pushRow(['INFORME DE VENTAS - CREATIVA COMERCIOS']);
  pushRow(['Comercio', report.tenantName]);
  pushRow(['Tipo de Informe', report.periodTitle]);
  pushRow(['Período', report.periodSubtitle]);
  pushRow(['Rango', `${report.rangeStartKey} al ${report.rangeEndKey}`]);
  pushRow(['Canal Filtrado', report.channelFilter === 'todos' ? 'Todos' : report.channelFilter]);
  pushRow(['Fecha de Emisión', report.generatedAt]);
  pushRow([]);

  pushRow(['RESUMEN EJECUTIVO']);
  pushRow(['Indicador', 'Valor']);
  pushRow(['Ventas Brutas Válidas (PEN)', report.summary.grossRevenue.toFixed(2)]);
  pushRow(['Ventas Entregadas / Cobradas (PEN)', report.summary.deliveredRevenue.toFixed(2)]);
  pushRow(['Ventas Pendientes / Confirmadas (PEN)', report.summary.pendingRevenue.toFixed(2)]);
  pushRow(['Pedidos Válidos', report.summary.totalOrdersValid]);
  pushRow(['Pedidos Entregados', report.summary.deliveredOrders]);
  pushRow(['Pedidos Pendientes o Confirmados', report.summary.pendingOrConfirmedOrders]);
  pushRow(['Pedidos Cancelados', report.summary.canceledOrders]);
  pushRow(['Monto Cancelado (PEN)', report.summary.canceledAmount.toFixed(2)]);
  pushRow(['Unidades Vendidas', report.summary.totalUnitsSold]);
  pushRow(['Ticket Promedio (PEN)', report.summary.averageTicket.toFixed(2)]);
  pushRow([]);

  pushRow(['DESGLOSE POR SUBPERÍODO']);
  pushRow(['Tramo', 'Pedidos Válidos', 'Entregados', 'Cancelados', 'Unidades', 'Ventas Válidas (PEN)', 'Ventas Entregadas (PEN)']);
  for (const sp of report.subperiods) {
    pushRow([
      sp.label,
      sp.ordersCount,
      sp.deliveredCount,
      sp.canceledCount,
      sp.unitsSold,
      sp.revenue.toFixed(2),
      sp.deliveredRevenue.toFixed(2),
    ]);
  }
  pushRow([]);

  pushRow(['DESGLOSE POR CANAL']);
  pushRow(['Canal', 'Pedidos', 'Unidades', 'Ventas (PEN)', 'Participación (%)']);
  for (const ch of report.channels) {
    pushRow([ch.channel, ch.ordersCount, ch.unitsSold, ch.revenue.toFixed(2), `${ch.sharePercent.toFixed(1)}%`]);
  }
  pushRow([]);

  pushRow(['PRODUCTOS VENDIDOS']);
  pushRow(['Producto', 'Variante', 'Unidades', 'Pedidos', 'Total (PEN)']);
  if (report.topProducts.length === 0) {
    pushRow(['Sin productos vendidos en este período']);
  } else {
    for (const prod of report.topProducts) {
      pushRow([prod.productName, prod.variantName, prod.unitsSold, prod.ordersCount, prod.revenue.toFixed(2)]);
    }
  }
  pushRow([]);

  pushRow(['DETALLE DE PEDIDOS']);
  pushRow(['N° Pedido', 'Fecha y Hora', 'Cliente', 'Teléfono', 'Canal', 'Estado', 'Artículos', 'Cantidad Total', 'Total (PEN)']);
  if (report.orderRows.length === 0) {
    pushRow(['Sin pedidos registrados en este período']);
  } else {
    for (const row of report.orderRows) {
      pushRow([
        row.orderNumber,
        row.dateTimeLabel,
        row.customerName,
        row.customerPhone,
        row.channel,
        row.status,
        row.itemsSummary,
        row.itemsCount,
        row.total.toFixed(2),
      ]);
    }
  }

  // UTF-8 BOM for proper Excel accent rendering
  return `\uFEFF${lines.join('\r\n')}`;
}

function escapeHtml(raw: string | number): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateSalesReportHtml(report: SalesReportData): string {
  const statusLabel = (s: Order['status']) => {
    if (s === 'entregado') return 'Entregado';
    if (s === 'confirmado') return 'Confirmado';
    if (s === 'cancelado') return 'Cancelado';
    return 'Creado';
  };

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(report.periodTitle)} - ${escapeHtml(report.periodSubtitle)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 32px; line-height: 1.45; }
    .container { max-width: 980px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; gap: 16px; }
    .brand { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #4f46e5; }
    h1 { font-size: 24px; margin: 4px 0; }
    .meta { font-size: 13px; color: #475569; }
    .meta-right { text-align: right; font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 28px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-val { font-size: 20px; font-weight: 800; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    h2 { font-size: 15px; margin: 24px 0 10px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="brand">Creativa Comercios · ${escapeHtml(report.tenantName)}</div>
        <h1>${escapeHtml(report.periodTitle)}</h1>
        <div class="meta">${escapeHtml(report.periodSubtitle)} (${escapeHtml(report.rangeStartKey)} al ${escapeHtml(report.rangeEndKey)})</div>
      </div>
      <div class="meta-right">
        <div><strong>Canal:</strong> ${escapeHtml(report.channelFilter === 'todos' ? 'Todos los canales' : report.channelFilter)}</div>
        <div><strong>Emitido:</strong> ${escapeHtml(report.generatedAt)}</div>
        <div><strong>Moneda:</strong> Soles (PEN)</div>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi">
        <div class="kpi-label">Ventas Válidas</div>
        <div class="kpi-val">S/ ${report.summary.grossRevenue.toFixed(2)}</div>
        <div class="kpi-sub">Entregado: S/ ${report.summary.deliveredRevenue.toFixed(2)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Pedidos Válidos</div>
        <div class="kpi-val">${report.summary.totalOrdersValid}</div>
        <div class="kpi-sub">${report.summary.deliveredOrders} entregados · ${report.summary.canceledOrders} cancelados</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Ticket Promedio</div>
        <div class="kpi-val">S/ ${report.summary.averageTicket.toFixed(2)}</div>
        <div class="kpi-sub">Por pedido válido</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Unidades Vendidas</div>
        <div class="kpi-val">${report.summary.totalUnitsSold}</div>
        <div class="kpi-sub">Pendiente: S/ ${report.summary.pendingRevenue.toFixed(2)}</div>
      </div>
    </div>

    <h2>Desglose por Subperíodo</h2>
    <table>
      <thead>
        <tr>
          <th>Tramo</th>
          <th class="num">Pedidos</th>
          <th class="num">Entregados</th>
          <th class="num">Cancelados</th>
          <th class="num">Unidades</th>
          <th class="num">Ventas Válidas</th>
          <th class="num">Ventas Entregadas</th>
        </tr>
      </thead>
      <tbody>
        ${report.subperiods
          .map(
            (sp) => `<tr>
              <td>${escapeHtml(sp.label)}</td>
              <td class="num">${sp.ordersCount}</td>
              <td class="num">${sp.deliveredCount}</td>
              <td class="num">${sp.canceledCount}</td>
              <td class="num">${sp.unitsSold}</td>
              <td class="num"><strong>S/ ${sp.revenue.toFixed(2)}</strong></td>
              <td class="num">S/ ${sp.deliveredRevenue.toFixed(2)}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <h2>Desglose por Canal de Venta</h2>
    <table>
      <thead>
        <tr>
          <th>Canal</th>
          <th class="num">Pedidos</th>
          <th class="num">Unidades</th>
          <th class="num">Participación</th>
          <th class="num">Ventas (S/)</th>
        </tr>
      </thead>
      <tbody>
        ${report.channels
          .map(
            (ch) => `<tr>
              <td>${escapeHtml(ch.channel)}</td>
              <td class="num">${ch.ordersCount}</td>
              <td class="num">${ch.unitsSold}</td>
              <td class="num">${ch.sharePercent.toFixed(1)}%</td>
              <td class="num"><strong>S/ ${ch.revenue.toFixed(2)}</strong></td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <h2>Top Productos Vendidos</h2>
    <table>
      <thead>
        <tr>
          <th>Producto</th>
          <th>Variante</th>
          <th class="num">Unidades</th>
          <th class="num">Pedidos</th>
          <th class="num">Total (S/)</th>
        </tr>
      </thead>
      <tbody>
        ${
          report.topProducts.length === 0
            ? `<tr><td colspan="5">No hubo productos vendidos en este período.</td></tr>`
            : report.topProducts
                .map(
                  (p) => `<tr>
                    <td>${escapeHtml(p.productName)}</td>
                    <td>${escapeHtml(p.variantName)}</td>
                    <td class="num">${p.unitsSold}</td>
                    <td class="num">${p.ordersCount}</td>
                    <td class="num"><strong>S/ ${p.revenue.toFixed(2)}</strong></td>
                  </tr>`
                )
                .join('')
        }
      </tbody>
    </table>

    <h2>Detalle de Pedidos del Período (${report.orderRows.length})</h2>
    <table>
      <thead>
        <tr>
          <th>N° Pedido</th>
          <th>Fecha y Hora</th>
          <th>Cliente</th>
          <th>Canal</th>
          <th>Estado</th>
          <th>Artículos</th>
          <th class="num">Total (S/)</th>
        </tr>
      </thead>
      <tbody>
        ${
          report.orderRows.length === 0
            ? `<tr><td colspan="7">No existen pedidos registrados en el rango seleccionado.</td></tr>`
            : report.orderRows
                .map(
                  (r) => `<tr>
                    <td><strong>${escapeHtml(r.orderNumber)}</strong></td>
                    <td>${escapeHtml(r.dateTimeLabel)}</td>
                    <td>${escapeHtml(r.customerName)}</td>
                    <td>${escapeHtml(r.channel)}</td>
                    <td>${escapeHtml(statusLabel(r.status))}</td>
                    <td>${escapeHtml(r.itemsSummary)}</td>
                    <td class="num"><strong>S/ ${r.total.toFixed(2)}</strong></td>
                  </tr>`
                )
                .join('')
        }
      </tbody>
    </table>

    <div class="footer">
      <span>Generado por Creativa Comercios</span>
      <span>Nota: Los pedidos cancelados se listan para auditoría y no suman a Ventas Válidas.</span>
    </div>
  </div>
</body>
</html>`;
}

export function buildReportFilename(report: SalesReportData, ext: 'csv' | 'html' | 'json'): string {
  const cleanSlug = report.tenantName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `informe-ventas-${report.periodType}-${report.rangeStartKey}-a-${report.rangeEndKey}-${cleanSlug || 'comercio'}.${ext}`;
}
