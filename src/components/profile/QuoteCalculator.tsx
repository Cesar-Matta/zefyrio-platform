"use client";
// QuoteCalculator — Clean 30-second RPAS Mission Quote builder + Monthly Income tracker.
// Clear save flow, edit support, explicit 4-step status selector (auto-saved), and repeatable PDF export.

import { useMemo, useState } from 'react';
import {
  Calculator, Plus, Printer, Copy, Check, Trash2, TrendingUp, Pencil, CheckCircle2,
} from 'lucide-react';
import { usePilotData, usePilotSettings, savePilotSettings } from './usePilotData';
import { toast } from '@/lib/toast';
import {
  SERVICE_TYPES, STATUS_META, CURRENCY_META, computeQuoteTotals, computeMonthlyIncome,
  formatMoney, buildQuoteWhatsappText, printQuotePdf, localizeServiceType,
  defaultCurrencyForPilot, defaultRatesForCurrency,
  type MissionQuote, type QuoteCurrency, type QuoteStatus,
} from '@/lib/quotes';
import { Group, TextRow, SelectRow, TextArea, Button } from '@/components/ui/Form';
import { useTranslation } from '@/lib/i18n/useTranslation';

const CURRENCY_ORDER: QuoteCurrency[] = ['USD', 'COP', 'MXN', 'BRL', 'HNL', 'EUR', 'ARS', 'CLP', 'PEN'];

export default function QuoteCalculator() {
  const { tr, locale } = useTranslation();
  const { profile, documents } = usePilotData();
  const defaultCurrency = defaultCurrencyForPilot(profile?.country, locale);
  const defaultNotesText = tr(
    'Incluye entrega digital en 48 h y verificación de espacio aéreo.',
    'Includes digital delivery within 48h and airspace verification.',
    'Inclui entrega digital em 48h e verificação de espaço aéreo.'
  );
  const currencyOptions = useMemo(
    () => CURRENCY_ORDER.map((c) => ({ value: c, label: CURRENCY_META[c].label[locale] })),
    [locale],
  );
  const serviceOptions = useMemo(
    () => SERVICE_TYPES.map((s) => ({ value: s, label: localizeServiceType(s, locale) })),
    [locale],
  );
  const statusStepsLoc: Array<{ id: QuoteStatus; step: string }> = [
    { id: 'draft', step: tr('1. Borrador', '1. Draft', '1. Rascunho') },
    { id: 'sent', step: tr('2. Enviada', '2. Sent', '2. Enviado') },
    { id: 'approved', step: tr('3. Aprobada', '3. Approved', '3. Aprovado') },
    { id: 'paid', step: tr('4. Pagada', '4. Paid', '4. Pago') },
  ];
  const settings = usePilotSettings();
  const quotes: MissionQuote[] = settings.quotes ?? [];

  const [creating, setCreating] = useState(quotes.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Draft form state (strings so mobile backspace always works smoothly)
  const [client, setClient] = useState('');
  const [project, setProject] = useState('');
  const [serviceType, setServiceType] = useState<string>(SERVICE_TYPES[0]);
  const [currency, setCurrency] = useState<QuoteCurrency>(defaultCurrency);
  const [hours, setHours] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [batteries, setBatteries] = useState('');
  const [batteryRate, setBatteryRate] = useState('');
  const [travelCost, setTravelCost] = useState('');
  const [editingCost, setEditingCost] = useState('');
  const [discountPct, setDiscountPct] = useState('');
  const [taxPct, setTaxPct] = useState('');
  const [notes, setNotes] = useState(defaultNotesText);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Reference prices, shown as hints only: never as if the pilot had typed them.
  const hint = defaultRatesForCurrency(currency);
  const num = (v: string) => Number(v) || 0; // empty counts as 0; bad values stop the quote below
  const invalid = ([
    [tr('Horas en campo', 'Field hours', 'Horas em campo'), hours, Infinity],
    [tr('Tarifa por hora', 'Hourly rate', 'Valor por hora'), hourlyRate, Infinity],
    [tr('Baterías', 'Batteries', 'Baterias'), batteries, Infinity],
    [tr('Extra por batería', 'Extra per battery', 'Extra por bateria'), batteryRate, Infinity],
    [tr('Desplazamiento', 'Travel', 'Deslocamento'), travelCost, Infinity],
    [tr('Edición / entrega', 'Editing / delivery', 'Edição / entrega'), editingCost, Infinity],
    [tr('Descuento (%)', 'Discount (%)', 'Desconto (%)'), discountPct, 100],
    [tr('Impuesto (%)', 'Tax (%)', 'Imposto (%)'), taxPct, 50],
  ] as Array<[string, string, number]>).find(([, v, max]) => v.trim() !== '' && !(Number(v) >= 0 && Number(v) <= max));
  const inputError = !invalid ? null : invalid[2] === Infinity
    ? tr(`«${invalid[0]}» no puede ser negativo.`, `“${invalid[0]}” cannot be negative.`, `«${invalid[0]}» não pode ser negativo.`)
    : tr(`«${invalid[0]}» debe estar entre 0 y ${invalid[2]}.`, `“${invalid[0]}” must be between 0 and ${invalid[2]}.`, `«${invalid[0]}» deve estar entre 0 e ${invalid[2]}.`);

  const liveCalc = useMemo(() => computeQuoteTotals({
    hours: num(hours),
    hourlyRate: num(hourlyRate),
    batteries: num(batteries),
    batteryRate: num(batteryRate),
    travelCost: num(travelCost),
    editingCost: num(editingCost),
    discountPct: num(discountPct),
    taxPct: num(taxPct),
  }), [hours, hourlyRate, batteries, batteryRate, travelCost, editingCost, discountPct, taxPct]);

  const income = useMemo(() => computeMonthlyIncome(quotes), [quotes]);

  const pilotInfo = useMemo(() => {
    const lic = documents.find((d) => d.kind === 'license')?.number ?? null;
    return {
      name: profile?.full_name || 'Piloto RPAS',
      operator: profile?.operator_name ?? null,
      phone: profile?.phone ?? null,
      license: lic,
    };
  }, [profile, documents]);

  const persist = async (nextQuotes: MissionQuote[]) => {
    const ok = await savePilotSettings({ quotes: nextQuotes });
    if (!ok) toast(tr('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.', 'Could not save. Check your connection and try again.', 'Não foi possível salvar. Verifique sua conexão e tente novamente.'), 'error');
    return ok;
  };

  const openNewForm = () => {
    const cur = defaultCurrencyForPilot(profile?.country, locale);
    setEditingId(null);
    setClient('');
    setProject('');
    setServiceType(SERVICE_TYPES[0]);
    setCurrency(cur);
    for (const clear of [setHours, setHourlyRate, setBatteries, setBatteryRate, setTravelCost, setEditingCost, setDiscountPct, setTaxPct]) clear('');
    setFormError(null);
    setNotes(defaultNotesText);
    setCreating(true);
  };

  const openEditForm = (q: MissionQuote) => {
    setEditingId(q.id);
    setClient(q.client);
    setProject(q.project);
    setServiceType(q.serviceType);
    setCurrency(q.currency);
    setHours(String(q.hours));
    setHourlyRate(String(q.hourlyRate));
    setBatteries(String(q.batteries));
    setBatteryRate(String(q.batteryRate));
    setTravelCost(String(q.travelCost));
    setEditingCost(String(q.editingCost));
    setDiscountPct(String(q.discountPct));
    setTaxPct(String(q.taxPct));
    setNotes(q.notes ?? '');
    setCreating(true);
  };

  const saveQuote = async () => {
    if (inputError || saving) return;
    if (liveCalc.subtotal <= 0) {
      setFormError(tr('Escribe al menos las horas y la tarifa, u otro valor a cobrar.', 'Enter at least the hours and rate, or another amount to charge.', 'Informe ao menos as horas e o valor por hora, ou outro valor a cobrar.'));
      return;
    }
    setFormError(null);
    const existing = editingId ? quotes.find((q) => q.id === editingId) : null;
    const item: MissionQuote = {
      id: existing?.id ?? crypto.randomUUID(),
      client: client.trim() || tr('Cliente sin nombre', 'Unnamed client', 'Cliente sem nome'),
      project: project.trim() || localizeServiceType(serviceType, locale),
      serviceType,
      currency,
      hours: num(hours),
      hourlyRate: num(hourlyRate),
      batteries: num(batteries),
      batteryRate: num(batteryRate),
      travelCost: num(travelCost),
      editingCost: num(editingCost),
      discountPct: num(discountPct),
      taxPct: num(taxPct),
      total: liveCalc.total,
      status: existing?.status ?? 'draft',
      notes: notes.trim() || undefined,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      paidAt: existing?.paidAt ?? null,
    };

    const nextList = existing
      ? quotes.map((q) => (q.id === existing.id ? item : q))
      : [item, ...quotes];

    setSaving(true);
    const ok = await persist(nextList);
    setSaving(false);
    if (!ok) return;
    setEditingId(null);
    setCreating(false);
    flash(existing
      ? tr('Cambios guardados en la cotización ✓', 'Quote changes saved ✓', 'Alterações salvas no orçamento ✓')
      : tr('Cotización guardada como Borrador ✓', 'Quote saved as Draft ✓', 'Orçamento salvo como Rascunho ✓'));
  };

  const updateStatus = (id: string, status: QuoteStatus) => {
    const nowIso = new Date().toISOString();
    const next = quotes.map((q) =>
      q.id === id ? { ...q, status, paidAt: status === 'paid' ? (q.paidAt ?? nowIso) : null } : q
    );
    void persist(next).then((ok) => ok && flash(
      status === 'paid'
        ? tr('Marcada como Pagada · sumada a tus ingresos del mes ✓', 'Marked as Paid · added to monthly income ✓', 'Marcado como Pago · somado à receita do mês ✓')
        : `${tr('Estado actualizado a', 'Status updated to', 'Status atualizado para')} ${STATUS_META[status].labels[locale]} ✓`
    ));
  };

  const removeQuote = (id: string) => {
    setConfirmDeleteId(null);
    void persist(quotes.filter((q) => q.id !== id)).then((ok) => ok && flash(tr('Cotización eliminada.', 'Quote deleted.', 'Orçamento excluído.')));
  };

  const copyQuote = async (q: MissionQuote) => {
    try {
      await navigator.clipboard.writeText(buildQuoteWhatsappText(q, pilotInfo.name, locale));
      setCopiedId(q.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  const handleExportPdf = (q: MissionQuote) => {
    flash(tr('Abriendo vista de impresión · elige «Guardar como PDF»', 'Opening print dialog · choose «Save as PDF»', 'Abrindo impressão · escolha «Salvar como PDF»'));
    printQuotePdf(q, pilotInfo, locale);
  };

  const paidEntries = Object.entries(income.monthPaidByCurrency) as Array<[QuoteCurrency, number]>;
  const pendingEntries = Object.entries(income.monthPendingByCurrency) as Array<[QuoteCurrency, number]>;

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Feedback banner */}
      {feedback && (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-[12px] font-semibold"
          style={{
            background: 'rgba(52,199,89,0.14)',
            color: 'var(--color-system-green)',
            border: '1px solid rgba(52,199,89,0.35)',
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Monthly income hero summary */}
      <div
        className="rounded-[22px] p-4 flex flex-col gap-2.5"
        style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(52,199,89,0.14)', color: 'var(--color-system-green)' }}>
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
                {tr('Ingresos cobrados este mes', 'Paid income this month', 'Receita recebida este mês')}
              </p>
              <p className="text-[19px] font-extrabold font-data leading-tight" style={{ color: 'var(--z-text)' }}>
                {paidEntries.length > 0
                  ? paidEntries.map(([cur, amt]) => formatMoney(amt, cur)).join(' · ')
                  : formatMoney(0, currency)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => (creating ? (setCreating(false), setEditingId(null)) : openNewForm())}
            className="flex items-center gap-1 px-3 h-9 rounded-full text-[12px] font-semibold text-white shrink-0"
            style={{ background: 'var(--z-cyan)' }}
          >
            <Plus className="w-4 h-4" /> {creating ? tr('Ver lista', 'View list', 'Ver lista') : tr('Nueva', 'New', 'Novo')}
          </button>
        </div>

        <p className="text-[11px]" style={{ color: 'var(--z-muted)' }}>
          {tr('Cuando marcas una cotización como', 'When you mark a quote as', 'Quando você marca um orçamento como')}{' '}
          <b style={{ color: 'var(--color-system-green)' }}>{tr('4. Pagada', '4. Paid', '4. Pago')}</b>
          {tr(', su total se suma aquí automáticamente.', ', its total is added here automatically.', ', o valor é somado aqui automaticamente.')}
        </p>

        {pendingEntries.length > 0 && (
          <p className="text-[11px]" style={{ color: 'var(--color-system-orange)' }}>
            {tr('Por cobrar (enviadas / aprobadas):', 'Pending (sent / approved):', 'A receber (enviados / aprovados):')}{' '}
            <b className="font-data">{pendingEntries.map(([cur, amt]) => formatMoney(amt, cur)).join(' · ')}</b>
          </p>
        )}
      </div>

      {/* 30-second Quote Builder */}
      {creating && (
        <div className="flex flex-col gap-3">
          <Group title={editingId ? tr('Editar cotización', 'Edit quote', 'Editar orçamento') : tr('1. Datos del cliente y servicio', '1. Client & service details', '1. Dados do cliente e serviço')}>
            <TextRow label={tr('Cliente', 'Client', 'Cliente')} value={client} onChange={setClient} placeholder={tr('Ej. Constructora Andes', 'e.g. Skyline Builders', 'Ex: Construtora Sul')} />
            <TextRow label={tr('Proyecto', 'Project', 'Projeto')} value={project} onChange={setProject} placeholder={tr('Ej. Seguimiento de obra', 'e.g. Construction progress', 'Ex: Acompanhamento de obra')} />
            <SelectRow
              label={tr('Servicio', 'Service', 'Serviço')}
              value={serviceType}
              onChange={(v) => setServiceType(v || SERVICE_TYPES[0])}
              options={serviceOptions}
            />
            <SelectRow
              label={tr('Moneda', 'Currency', 'Moeda')}
              value={currency}
              onChange={(v) => {
                const nextCur = (v || defaultCurrency) as QuoteCurrency;
                setCurrency(nextCur);
              }}
              options={currencyOptions}
            />
          </Group>

          <Group title={tr('2. Valores de la misión', '2. Mission pricing', '2. Valores da missão')}>
            <TextRow label={tr('Horas en campo', 'Field hours', 'Horas em campo')} type="number" inputMode="decimal" value={hours} onChange={setHours} placeholder={tr('Ej. 2', 'e.g. 2', 'Ex: 2')} />
            <TextRow label={tr('Tarifa por hora', 'Hourly rate', 'Valor por hora')} type="number" inputMode="decimal" value={hourlyRate} onChange={setHourlyRate} placeholder={`${tr('Ej.', 'e.g.', 'Ex:')} ${hint.hourlyRate}`} />
            <TextRow label={tr('Baterías', 'Batteries', 'Baterias')} type="number" inputMode="numeric" value={batteries} onChange={setBatteries} placeholder="0" />
            <TextRow label={tr('Extra por batería', 'Extra per battery', 'Extra por bateria')} type="number" inputMode="decimal" value={batteryRate} onChange={setBatteryRate} placeholder="0" />
            <TextRow label={tr('Desplazamiento', 'Travel', 'Deslocamento')} type="number" inputMode="decimal" value={travelCost} onChange={setTravelCost} placeholder={`${tr('Ej.', 'e.g.', 'Ex:')} ${hint.travelCost}`} />
            <TextRow label={tr('Edición / entrega', 'Editing / delivery', 'Edição / entrega')} type="number" inputMode="decimal" value={editingCost} onChange={setEditingCost} placeholder={`${tr('Ej.', 'e.g.', 'Ex:')} ${hint.editingCost}`} />
            <TextRow label={tr('Descuento (%)', 'Discount (%)', 'Desconto (%)')} type="number" inputMode="decimal" value={discountPct} onChange={setDiscountPct} placeholder="0" />
            <TextRow label={tr('Impuesto (%)', 'Tax (%)', 'Imposto (%)')} type="number" inputMode="decimal" value={taxPct} onChange={setTaxPct} placeholder="0" />
            <TextArea value={notes} onChange={setNotes} placeholder={tr('Condiciones: vigencia, entregables, clima…', 'Terms: validity, deliverables, weather…', 'Condições: validade, entregas, clima…')} />
          </Group>

          {/* Crystal-clear Total + Save action */}
          <div
            className="rounded-[22px] p-4 flex flex-col gap-3"
            style={{ background: 'var(--z-card)', border: '1.5px solid var(--z-cyan)' }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>{tr('Total cotizado', 'Quoted total', 'Total orçado')}</span>
              <span className="text-[24px] font-extrabold font-data" style={{ color: 'var(--z-cyan)' }}>
                {inputError ? '—' : formatMoney(liveCalc.total, currency)}
              </span>
            </div>
            {(inputError ?? formError) && (
              <p className="text-[12px] font-semibold" style={{ color: 'var(--color-system-red)' }}>
                {inputError ?? formError}
              </p>
            )}
            <div className="flex gap-2">
              {quotes.length > 0 && (
                <Button tone="plain" onClick={() => { setCreating(false); setEditingId(null); setFormError(null); }}>{tr('Cancelar', 'Cancel', 'Cancelar')}</Button>
              )}
              <div className="flex-1">
                <Button full onClick={saveQuote} disabled={inputError !== null || saving}>
                  {editingId ? tr('Guardar cambios', 'Save changes', 'Salvar alterações') : tr('Guardar cotización', 'Save quote', 'Salvar orçamento')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Quotes List */}
      {!creating && quotes.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <p className="text-[12px] font-bold uppercase tracking-wider px-1" style={{ color: 'var(--z-muted)' }}>
            {tr('Mis cotizaciones', 'My quotes', 'Meus orçamentos')} ({quotes.length})
          </p>
          {quotes.map((q) => {
            const st = STATUS_META[q.status];
            return (
              <div
                key={q.id}
                className="rounded-[22px] p-4 flex flex-col gap-3"
                style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)', boxShadow: 'var(--z-shadow)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold truncate" style={{ color: 'var(--z-text)' }}>{q.client}</p>
                    <p className="text-[12px] truncate" style={{ color: 'var(--z-muted)' }}>{q.project}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[16px] font-extrabold font-data" style={{ color: 'var(--z-text)' }}>
                      {formatMoney(q.total, q.currency)}
                    </p>
                    <span
                      className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mt-0.5"
                      style={{ background: st.bg, color: st.color }}
                    >
                      {st.labels[locale]}
                    </span>
                  </div>
                </div>

                {/* Clear step-by-step status selector */}
                <div className="rounded-2xl p-2.5 flex flex-col gap-1.5" style={{ background: 'var(--z-surface)' }}>
                  <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--z-muted)' }}>
                    {tr('Etapa (toca para cambiar y guardar)', 'Stage (tap to update & save)', 'Etapa (toque para alterar e salvar)')}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {statusStepsLoc.map(({ id, step }) => {
                      const active = q.status === id;
                      const isPaid = id === 'paid';
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateStatus(q.id, id)}
                          className="h-8 rounded-xl text-[11px] font-semibold transition"
                          style={{
                            background: active
                              ? (isPaid ? 'var(--color-system-green)' : 'var(--z-cyan)')
                              : 'var(--z-card)',
                            color: active ? '#ffffff' : 'var(--z-text)',
                            border: `1px solid ${active ? 'transparent' : 'var(--z-border)'}`,
                          }}
                        >
                          {step}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportPdf(q)}
                    className="flex-1 min-w-[120px] h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1.5 text-white"
                    style={{ background: 'var(--z-cyan)' }}
                  >
                    <Printer className="w-3.5 h-3.5" /> {tr('Exportar PDF', 'Export PDF', 'Exportar PDF')}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyQuote(q)}
                    className="flex-1 min-w-[110px] h-9 rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1.5"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                  >
                    {copiedId === q.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === q.id ? tr('Copiado', 'Copied', 'Copiado') : 'WhatsApp'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(q)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'var(--z-surface)', color: 'var(--z-text)', border: '1px solid var(--z-border)' }}
                    aria-label={tr(`Editar cotización de ${q.client}`, `Edit quote for ${q.client}`, `Editar orçamento de ${q.client}`)}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === q.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => removeQuote(q.id)}
                        className="px-2.5 h-9 rounded-xl text-[11px] font-bold text-white"
                        style={{ background: 'var(--color-system-red)' }}
                      >
                        {tr('Confirmar', 'Confirm', 'Confirmar')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 h-9 rounded-xl text-[11px]"
                        style={{ background: 'var(--z-surface)', color: 'var(--z-muted)' }}
                      >
                        {tr('No', 'No', 'Não')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(q.id)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(255,59,48,0.1)', color: 'var(--color-system-red)' }}
                      aria-label={tr(`Eliminar cotización de ${q.client}`, `Delete quote for ${q.client}`, `Excluir orçamento de ${q.client}`)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!creating && quotes.length === 0 && (
        <div
          className="rounded-[22px] p-6 text-center flex flex-col items-center gap-2"
          style={{ background: 'var(--z-card)', border: '1px solid var(--z-border)' }}
        >
          <Calculator className="w-8 h-8" style={{ color: 'var(--z-muted)' }} />
          <p className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
            {tr(
              'Crea cotizaciones profesionales en 30 segundos y lleva el control de tus ingresos mensuales.',
              'Create professional quotes in 30 seconds and track your monthly drone income.',
              'Crie orçamentos profissionais em 30 segundos e acompanhe sua receita mensal.'
            )}
          </p>
        </div>
      )}
    </div>
  );
}
