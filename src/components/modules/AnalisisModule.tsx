import React, { useMemo, useState } from 'react';
import { useSaas } from '../../context/SaasContext';
import {
  ReportPeriodType,
  buildSalesReport,
  generateSalesReportCsv,
  generateSalesReportHtml,
  buildReportFilename,
  getLimaDateKey,
} from '../../utils/salesReports';
import {
  Users,
  Target,
  Calendar,
  ArrowUpRight,
  ShieldAlert,
  FileText,
  Download,
  Eye,
  X,
  FileSpreadsheet,
  FileCode2,
  Printer,
  CheckCircle2,
  ShoppingBag,
} from 'lucide-react';

const PERIOD_OPTIONS: { id: ReportPeriodType; label: string }[] = [
  { id: 'diario', label: 'Diario' },
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'trimestral', label: 'Trimestral' },
];

function triggerBlobDownload(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AnalisisModule: React.FC = () => {
  const {
    dailyMetrics,
    products,
    orders,
    activeTenant,
    emitSystemEvent,
    hasPermission,
    currentUser,
    addToast,
  } = useSaas();

  const todayLimaKey = useMemo(() => getLimaDateKey(), []);
  const currentYear = Number(todayLimaKey.slice(0, 4));
  const currentMonth = Number(todayLimaKey.slice(5, 7));
  const currentQuarter = (Math.floor((currentMonth - 1) / 3) + 1) as 1 | 2 | 3 | 4;

  const [goalTarget, setGoalTarget] = useState(15000);
  const [periodType, setPeriodType] = useState<ReportPeriodType>('diario');
  const [selectedDate, setSelectedDate] = useState<string>(todayLimaKey);
  const [selectedMonth, setSelectedMonth] = useState<string>(todayLimaKey.slice(0, 7));
  const [selectedQuarterYear, setSelectedQuarterYear] = useState<number>(currentYear);
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(currentQuarter);
  const [channelFilter, setChannelFilter] = useState<string>('todos');
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  const canViewAnalysis = hasPermission('ver_analisis');

  const activeReport = useMemo(
    () =>
      buildSalesReport({
        orders,
        tenantName: activeTenant.name || 'Creativa Comercios',
        periodType,
        dateValue: selectedDate,
        monthValue: selectedMonth,
        quarterYear: selectedQuarterYear,
        quarterNumber: selectedQuarter,
        channelFilter,
      }),
    [orders, activeTenant.name, periodType, selectedDate, selectedMonth, selectedQuarterYear, selectedQuarter, channelFilter]
  );

  if (!canViewAnalysis) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-3">
        <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Acceso Restringido por RBAC</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          El rol actual (<span className="font-semibold text-slate-800">{currentUser.role}</span>) no tiene permisos
          para "Ver análisis" financieros. Cambia a <span className="font-semibold text-indigo-600">Tenant Owner</span> o{' '}
          <span className="font-semibold text-indigo-600">Tenant Admin</span> en la barra superior.
        </p>
      </div>
    );
  }

  const handleDownloadCsv = () => {
    const csv = generateSalesReportCsv(activeReport);
    const filename = buildReportFilename(activeReport, 'csv');
    triggerBlobDownload(csv, 'text/csv;charset=utf-8;', filename);
    addToast('success', 'Informe CSV Descargado', `Se descargó "${filename}" compatible con Excel.`);
  };

  const handleDownloadHtml = () => {
    const html = generateSalesReportHtml(activeReport);
    const filename = buildReportFilename(activeReport, 'html');
    triggerBlobDownload(html, 'text/html;charset=utf-8;', filename);
    addToast('success', 'Informe HTML Descargado', `Se descargó "${filename}" listo para visualizar o imprimir.`);
  };

  const handleDownloadJson = () => {
    const json = JSON.stringify(activeReport, null, 2);
    const filename = buildReportFilename(activeReport, 'json');
    triggerBlobDownload(json, 'application/json;charset=utf-8;', filename);
    addToast('info', 'Datos JSON Exportados', `Se descargó "${filename}".`);
  };

  const totalMonthRevenue = dailyMetrics.reduce((acc, curr) => acc + curr.revenue, 0);
  const goalProgressPercent = Math.min(100, Math.round((totalMonthRevenue / Math.max(1, goalTarget)) * 100));

  const latestDay = dailyMetrics[dailyMetrics.length - 1] || {
    revenue: 0,
    ordersCount: 0,
    averageTicket: 0,
    newCustomers: 0,
    appointmentsCount: 0,
  };

  const handleSimulateGoalReached = () => {
    emitSystemEvent('analisis.meta.cumplida', {
      meta_id: `meta-${todayLimaKey.slice(0, 7)}`,
      valor_alcanzado: totalMonthRevenue,
      porcentaje: goalProgressPercent,
      meta_objetivo: goalTarget,
    });
  };

  const maxDailyRevenue = Math.max(1, ...dailyMetrics.map((d) => d.revenue));
  const maxSubperiodRevenue = Math.max(1, ...activeReport.subperiods.map((s) => s.revenue));

  const availableYears = Array.from(
    new Set([
      currentYear - 1,
      currentYear,
      currentYear + 1,
      ...orders.map((o) => Number(getLimaDateKey(o.createdAt).slice(0, 4))).filter((y) => y > 2020),
    ])
  ).sort((a, b) => a - b);

  const statusText = (s: string) => {
    if (s === 'entregado') return 'Entregado';
    if (s === 'confirmado') return 'Confirmado';
    if (s === 'cancelado') return 'Cancelado';
    return 'Creado';
  };

  const statusTone = (s: string) => {
    if (s === 'entregado') return 'text-emerald-700 font-semibold';
    if (s === 'confirmado') return 'text-sky-700 font-semibold';
    if (s === 'cancelado') return 'text-rose-600 font-semibold';
    return 'text-amber-700 font-semibold';
  };

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Análisis &amp; Informes de Ventas</h1>
          <p className="text-xs text-slate-500 mt-1">
            Genera, visualiza y descarga reportes de ventas diarios, semanales, mensuales y trimestrales en tiempo real.
          </p>
        </div>

        <button
          onClick={handleSimulateGoalReached}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          Evaluar Meta Comercial
        </button>
      </div>

      {/* ================================================================= */}
      {/* SALES REPORTS CENTER (DAILY / WEEKLY / MONTHLY / QUARTERLY)       */}
      {/* ================================================================= */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Toolbar & Period Controls */}
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>Centro de Informes</span>
                <span aria-hidden="true">·</span>
                <span>{activeTenant.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{activeReport.rangeStartKey} / {activeReport.rangeEndKey}</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-1">
                {activeReport.periodTitle}: {activeReport.periodSubtitle}
              </h2>
            </div>

            {/* Action Buttons: View & Download */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowReportModal(true)}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-indigo-600" />
                <span>Visualizar Informe</span>
              </button>

              <button
                onClick={handleDownloadCsv}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Descargar CSV (Excel)</span>
              </button>

              <button
                onClick={handleDownloadHtml}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Descargar Informe (HTML/PDF)</span>
              </button>
            </div>
          </div>

          {/* Filter Strip: Periodicity Tabs + Date Selector + Channel */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
            {/* Periodicity Segmented Control */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setPeriodType(opt.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                    periodType === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Dynamic Period Pickers */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {(periodType === 'diario' || periodType === 'semanal') && (
                <div className="flex items-center gap-2">
                  <label className="text-slate-600 font-medium whitespace-nowrap">
                    {periodType === 'diario' ? 'Fecha:' : 'Semana del día:'}
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value || todayLimaKey)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-mono text-xs"
                  />
                  <button
                    onClick={() => setSelectedDate(todayLimaKey)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Hoy
                  </button>
                </div>
              )}

              {periodType === 'mensual' && (
                <div className="flex items-center gap-2">
                  <label className="text-slate-600 font-medium whitespace-nowrap">Mes:</label>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value || todayLimaKey.slice(0, 7))}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-mono text-xs"
                  />
                </div>
              )}

              {periodType === 'trimestral' && (
                <div className="flex items-center gap-2">
                  <label className="text-slate-600 font-medium whitespace-nowrap">Año:</label>
                  <select
                    value={selectedQuarterYear}
                    onChange={(e) => setSelectedQuarterYear(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-mono text-xs"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>

                  <label className="text-slate-600 font-medium whitespace-nowrap">Trimestre:</label>
                  <select
                    value={selectedQuarter}
                    onChange={(e) => setSelectedQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-medium"
                  >
                    <option value={1}>T1 (Ene – Mar)</option>
                    <option value={2}>T2 (Abr – Jun)</option>
                    <option value={3}>T3 (Jul – Sep)</option>
                    <option value={4}>T4 (Oct – Dic)</option>
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2">
                <label className="text-slate-600 font-medium whitespace-nowrap">Canal:</label>
                <select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-medium"
                >
                  <option value="todos">Todos los canales</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="CatalogoWeb">Catálogo Web</option>
                  <option value="TiendaFisica">Tienda Física</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Report Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
          <div className="p-4">
            <div className="text-[11px] font-medium text-slate-500">Ventas Brutas Válidas</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              S/ {activeReport.summary.grossRevenue.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Cobrado/Entregado: S/ {activeReport.summary.deliveredRevenue.toFixed(2)}
            </div>
          </div>

          <div className="p-4">
            <div className="text-[11px] font-medium text-slate-500">Pedidos del Período</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {activeReport.summary.totalOrdersValid}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {activeReport.summary.deliveredOrders} entregados · {activeReport.summary.pendingOrConfirmedOrders} activos · {activeReport.summary.canceledOrders} cancelados
            </div>
          </div>

          <div className="p-4">
            <div className="text-[11px] font-medium text-slate-500">Ticket Promedio</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              S/ {activeReport.summary.averageTicket.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Excluye pedidos cancelados
            </div>
          </div>

          <div className="p-4">
            <div className="text-[11px] font-medium text-slate-500">Unidades Vendidas</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {activeReport.summary.totalUnitsSold}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Pendiente de cobro: S/ {activeReport.summary.pendingRevenue.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Subperiod Breakdown Chart & Table + Channels */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-slate-200">
          {/* Left: Subperiod Breakdown (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Desglose {periodType === 'diario' ? 'por Franja Horaria' : periodType === 'semanal' ? 'por Día' : periodType === 'mensual' ? 'por Semana del Mes' : 'por Mes del Trimestre'}
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {activeReport.subperiods.length} tramos
              </span>
            </div>

            {/* Visual Bar Strip */}
            <div className="h-44 flex items-end gap-2.5 pt-6 pb-2 border-b border-slate-200">
              {activeReport.subperiods.map((sp) => {
                const heightPct = activeReport.summary.grossRevenue > 0
                  ? Math.max(sp.revenue > 0 ? 8 : 2, Math.round((sp.revenue / maxSubperiodRevenue) * 100))
                  : 2;
                return (
                  <div key={sp.key} className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full group min-w-0">
                    <div className="text-[10px] font-mono font-semibold text-slate-700 tabular-nums truncate max-w-full">
                      {sp.revenue > 0 ? `S/ ${sp.revenue.toFixed(0)}` : '—'}
                    </div>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[44px] rounded-t-md transition-all ${
                        sp.revenue > 0 ? 'bg-indigo-600 group-hover:bg-indigo-700' : 'bg-slate-200'
                      }`}
                    />
                    <div className="text-[10px] font-medium text-slate-600 text-center truncate w-full">
                      {sp.label}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subperiod Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 text-left font-semibold">Tramo</th>
                    <th className="py-2 text-right font-semibold">Pedidos</th>
                    <th className="py-2 text-right font-semibold">Unid.</th>
                    <th className="py-2 text-right font-semibold">Cancel.</th>
                    <th className="py-2 text-right font-semibold">Ventas (S/)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeReport.subperiods.map((sp) => (
                    <tr key={sp.key} className="hover:bg-slate-50">
                      <td className="py-2 text-slate-800 font-medium">{sp.label}</td>
                      <td className="py-2 text-right tabular-nums text-slate-700">{sp.ordersCount}</td>
                      <td className="py-2 text-right tabular-nums text-slate-700">{sp.unitsSold}</td>
                      <td className="py-2 text-right tabular-nums text-slate-500">{sp.canceledCount}</td>
                      <td className="py-2 text-right tabular-nums font-bold text-slate-900">
                        S/ {sp.revenue.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Channel Breakdown & Top Products (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">Distribución por Canal</h3>
              <div className="space-y-2.5">
                {activeReport.channels.map((ch) => (
                  <div key={ch.channel} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{ch.channel}</span>
                      <span className="text-slate-600 tabular-nums">
                        {ch.ordersCount} ped. · <strong className="text-slate-900">S/ {ch.revenue.toFixed(2)}</strong> ({ch.sharePercent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${Math.min(100, ch.sharePercent)}%` }}
                        className="h-full bg-indigo-600 rounded-full"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Productos más vendidos del período</h3>
              {activeReport.topProducts.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No se registraron productos vendidos en este rango.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {activeReport.topProducts.slice(0, 5).map((item, idx) => (
                    <div key={`${item.productName}-${item.variantName}-${idx}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{item.productName}</div>
                        <div className="text-[11px] text-slate-500 truncate">{item.variantName}</div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="font-bold text-slate-900">S/ {item.revenue.toFixed(2)}</div>
                        <div className="text-[11px] text-slate-500">{item.unitsSold} unid.</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Detailed Order Ledger */}
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Detalle de Pedidos del Informe ({activeReport.orderRows.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadJson}
                className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Exportar JSON</span>
              </button>
            </div>
          </div>

          {activeReport.orderRows.length === 0 ? (
            <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
              <ShoppingBag className="w-7 h-7 text-slate-400 mx-auto" />
              <div className="text-xs font-semibold text-slate-700">
                No hay pedidos registrados en {activeReport.periodSubtitle}
              </div>
              <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                Selecciona otra fecha, semana, mes o trimestre, o registra un nuevo pedido desde Pedidos o Catálogo para incluirlo en el informe.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-2 text-left font-semibold">Pedido</th>
                    <th className="py-2.5 px-2 text-left font-semibold">Fecha y Hora</th>
                    <th className="py-2.5 px-2 text-left font-semibold">Cliente</th>
                    <th className="py-2.5 px-2 text-left font-semibold">Canal</th>
                    <th className="py-2.5 px-2 text-left font-semibold">Artículos</th>
                    <th className="py-2.5 px-2 text-left font-semibold">Estado</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeReport.orderRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {row.orderNumber}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 tabular-nums whitespace-nowrap">
                        {row.dateTimeLabel}
                      </td>
                      <td className="py-2.5 px-2 text-slate-900 font-medium">{row.customerName}</td>
                      <td className="py-2.5 px-2 text-slate-600">{row.channel}</td>
                      <td className="py-2.5 px-2 text-slate-600 max-w-xs truncate" title={row.itemsSummary}>
                        {row.itemsSummary}
                      </td>
                      <td className={`py-2.5 px-2 whitespace-nowrap ${statusTone(row.status)}`}>
                        {statusText(row.status)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        S/ {row.total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* KPI Cards Row (Today Live Snapshot) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Ventas Hoy</span>
            <span className="text-emerald-600 font-bold flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> Hoy
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            S/ {latestDay.revenue.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {latestDay.ordersCount} pedidos concretados
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Ticket Promedio (Hoy)</span>
            <span className="text-emerald-600 font-bold">S/ PEN</span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            S/ {latestDay.averageTicket.toFixed(1)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Por transacción procesada</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Nuevos Clientes</span>
            <span className="text-indigo-600 font-bold flex items-center">
              <Users className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{latestDay.newCustomers}</div>
          <div className="text-[11px] text-slate-400 mt-1">Incorporados al CRM hoy</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Citas en Agenda</span>
            <span className="text-sky-600 font-bold flex items-center">
              <Calendar className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {latestDay.appointmentsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Turnos atendidos hoy</div>
        </div>
      </div>

      {/* Target Progress & Chart Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Evolución de Ingresos (Últimos 7 Días)</h2>
              <p className="text-xs text-slate-500">Resumen diario sincronizado con Supabase</p>
            </div>
            <span className="text-xs font-mono text-slate-600">
              {todayLimaKey.slice(0, 7)}
            </span>
          </div>

          <div className="h-48 flex items-end justify-between gap-3 pt-6 pb-2 border-b border-slate-100">
            {dailyMetrics.map((day, idx) => {
              const heightPercent = Math.max(day.revenue > 0 ? 6 : 2, Math.round((day.revenue / maxDailyRevenue) * 100));
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                  <div className="text-[10px] font-mono font-bold text-indigo-700 tabular-nums">
                    {day.revenue > 0 ? `S/ ${day.revenue.toFixed(0)}` : '0'}
                  </div>
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full max-w-[44px] bg-indigo-600 rounded-t-lg transition-all duration-300 group-hover:bg-indigo-700"
                  />
                  <div className="text-[11px] font-mono text-slate-500">
                    {day.date.slice(5)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Acumulado 7 días: <strong className="text-slate-900">S/ {totalMonthRevenue.toFixed(2)}</strong>
            </span>
            <span className="text-slate-600">Datos en vivo desde Supabase</span>
          </div>
        </div>

        {/* Sales Goal Card */}
        <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Meta Comercial</h3>
                <p className="text-[11px] text-slate-500">Objetivo de facturación</p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700">Progreso Actual:</span>
                <span className="font-extrabold text-indigo-600 text-sm tabular-nums">{goalProgressPercent}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                <div
                  style={{ width: `${goalProgressPercent}%` }}
                  className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2 tabular-nums">
                <span>Alcanzado: S/ {totalMonthRevenue.toFixed(2)}</span>
                <span>Objetivo: S/ {goalTarget.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4">
            <span className="text-[11px] text-slate-500 block mb-1">Ajustar Objetivo (S/ PEN):</span>
            <input
              type="number"
              step="1000"
              value={goalTarget}
              onChange={(e) => setGoalTarget(Number(e.target.value))}
              className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Top Selling Products (Catalog Views vs Sales) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
        <h3 className="font-bold text-sm text-slate-900">
          Conversión del Catálogo (Vistas vs Ventas Históricas)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {products.slice(0, 4).map((p) => {
            const conversion = p.viewsCount > 0 ? ((p.salesCount / p.viewsCount) * 100).toFixed(1) : '0';
            return (
              <div key={p.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs gap-2">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <img
                    src={p.image}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {p.viewsCount} vistas · {p.salesCount} vend.
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-extrabold text-indigo-600 text-sm">{conversion}%</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* FULL DOCUMENT PREVIEW MODAL (VISUALIZAR INFORME COMPLETO)         */}
      {/* ================================================================= */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
            {/* Modal Toolbar */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div>
                <div className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wider">
                  Vista Previa del Informe · Creativa Comercios
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {activeReport.periodTitle} — {activeReport.periodSubtitle}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleDownloadCsv}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Descargar CSV</span>
                </button>
                <button
                  onClick={handleDownloadHtml}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Descargar HTML / PDF</span>
                </button>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer"
                  aria-label="Cerrar vista previa"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Document Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b-2 border-slate-900">
                <div>
                  <div className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                    Creativa Comercios · {activeReport.tenantName}
                  </div>
                  <h2 className="text-xl font-black text-slate-900 mt-1">{activeReport.periodTitle}</h2>
                  <p className="text-slate-600 mt-0.5">
                    Período: {activeReport.periodSubtitle} ({activeReport.rangeStartKey} al {activeReport.rangeEndKey})
                  </p>
                </div>
                <div className="sm:text-right text-[11px] text-slate-600 space-y-0.5">
                  <div><strong>Canal:</strong> {activeReport.channelFilter === 'todos' ? 'Todos los canales' : activeReport.channelFilter}</div>
                  <div><strong>Emitido:</strong> {activeReport.generatedAt}</div>
                  <div><strong>Moneda:</strong> Soles Peruanos (S/ PEN)</div>
                </div>
              </div>

              {/* Document KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Ventas Válidas</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums">
                    S/ {activeReport.summary.grossRevenue.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    Entregado: S/ {activeReport.summary.deliveredRevenue.toFixed(2)}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Pedidos Válidos</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums">
                    {activeReport.summary.totalOrdersValid}
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    Cancelados: {activeReport.summary.canceledOrders}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Ticket Promedio</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums">
                    S/ {activeReport.summary.averageTicket.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500">Por pedido válido</div>
                </div>
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="text-[11px] text-slate-500">Unidades Vendidas</div>
                  <div className="text-lg font-black text-slate-900 tabular-nums">
                    {activeReport.summary.totalUnitsSold}
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    Pendiente: S/ {activeReport.summary.pendingRevenue.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Subperiod Table */}
              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-2">Desglose por Subperíodo</h4>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-2 text-left">Tramo</th>
                      <th className="p-2 text-right">Pedidos</th>
                      <th className="p-2 text-right">Entregados</th>
                      <th className="p-2 text-right">Cancelados</th>
                      <th className="p-2 text-right">Unidades</th>
                      <th className="p-2 text-right">Ventas Válidas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeReport.subperiods.map((sp) => (
                      <tr key={sp.key}>
                        <td className="p-2 font-medium">{sp.label}</td>
                        <td className="p-2 text-right tabular-nums">{sp.ordersCount}</td>
                        <td className="p-2 text-right tabular-nums">{sp.deliveredCount}</td>
                        <td className="p-2 text-right tabular-nums">{sp.canceledCount}</td>
                        <td className="p-2 text-right tabular-nums">{sp.unitsSold}</td>
                        <td className="p-2 text-right font-bold tabular-nums">S/ {sp.revenue.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Top Products Table */}
              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-2">Resumen de Productos Vendidos</h4>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-2 text-left">Producto</th>
                      <th className="p-2 text-left">Variante</th>
                      <th className="p-2 text-right">Unidades</th>
                      <th className="p-2 text-right">Pedidos</th>
                      <th className="p-2 text-right">Importe (S/)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeReport.topProducts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-3 text-center text-slate-500">
                          Sin productos vendidos en este período.
                        </td>
                      </tr>
                    ) : (
                      activeReport.topProducts.map((p, idx) => (
                        <tr key={idx}>
                          <td className="p-2 font-medium">{p.productName}</td>
                          <td className="p-2 text-slate-600">{p.variantName}</td>
                          <td className="p-2 text-right tabular-nums">{p.unitsSold}</td>
                          <td className="p-2 text-right tabular-nums">{p.ordersCount}</td>
                          <td className="p-2 text-right font-bold tabular-nums">S/ {p.revenue.toFixed(2)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Full Orders Table */}
              <div>
                <h4 className="font-bold text-slate-900 text-sm mb-2">
                  Detalle de Pedidos ({activeReport.orderRows.length})
                </h4>
                <table className="w-full text-xs border border-slate-200">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-2 text-left">N° Pedido</th>
                      <th className="p-2 text-left">Fecha</th>
                      <th className="p-2 text-left">Cliente</th>
                      <th className="p-2 text-left">Canal</th>
                      <th className="p-2 text-left">Estado</th>
                      <th className="p-2 text-right">Total (S/)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeReport.orderRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-3 text-center text-slate-500">
                          Sin pedidos en el rango seleccionado.
                        </td>
                      </tr>
                    ) : (
                      activeReport.orderRows.map((r) => (
                        <tr key={r.id}>
                          <td className="p-2 font-mono font-semibold">{r.orderNumber}</td>
                          <td className="p-2 tabular-nums">{r.dateTimeLabel}</td>
                          <td className="p-2">{r.customerName}</td>
                          <td className="p-2">{r.channel}</td>
                          <td className={`p-2 ${statusTone(r.status)}`}>{statusText(r.status)}</td>
                          <td className="p-2 text-right font-bold tabular-nums">S/ {r.total.toFixed(2)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-3 border-t border-slate-200">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Informe calculado sobre datos reales de Supabase
                </span>
                <span>Los pedidos cancelados no suman al total de ventas válidas</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
