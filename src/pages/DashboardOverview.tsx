import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconCalendarPlus, IconClipboardCheck, IconUsers } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor } from '@/config/plan';
import type { Termine } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { tx, dateFnsLocale, appLabel, t } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { CalendarWidget, useCalendar, type CalendarEvent, type CalendarTone } from '@/components/widgets/CalendarWidget';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';
import type { Mitglieder, Anwesenheiten } from '@/types/app';

const PREFIX = 'termin';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { mitglieder, termine, anwesenheiten } = data;
  const crud = useEntityCrud(data);
  const enrichedAnwesenheiten = crud.enriched.anwesenheiten;
  const clock = useClock();
  const cal = useCalendar({ initialView: 'month' });
  const [showCancelled, setShowCancelled] = useState(false);

  const todayKey = format(clock, 'yyyy-MM-dd');
  const dayOf = (t: Termine) => (t.fields.beginn ?? '').slice(0, 10);
  const statusOf = (t: Termine) => lookupKey(t.fields.status);
  const fmtDate = (t: Termine) =>
    t.fields.beginn ? format(parseISO(t.fields.beginn), 'EEE dd.MM., HH:mm', { locale: dateFnsLocale() }) : '—';

  const upcoming = useMemo(
    () =>
      termine
        .filter(x => !!x.fields.beginn && dayOf(x) >= todayKey && statusOf(x) !== 'abgesagt')
        .sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? '')),
    [termine, todayKey],
  );
  const planning = upcoming.filter(x => statusOf(x) === 'in_planung');
  const cancelled = termine.filter(x => statusOf(x) === 'abgesagt');

  const erfasst = useMemo(() => {
    const s = new Set<string>();
    anwesenheiten.forEach(a => {
      const id = extractRecordId(a.fields.termin);
      if (id) s.add(id);
    });
    return s;
  }, [anwesenheiten]);
  const offen = termine
    .filter(x => statusOf(x) === 'fest' && !!x.fields.beginn && dayOf(x) < todayKey && !erfasst.has(x.record_id))
    .sort((a, b) => (b.fields.beginn ?? '').localeCompare(a.fields.beginn ?? ''));

  const anwesend = anwesenheiten.filter(a => lookupKey(a.fields.teilnahme) === 'anwesend').length;
  const quote = anwesenheiten.length > 0 ? Math.round((anwesend / anwesenheiten.length) * 100) : null;

  const toneOf = (x: Termine): CalendarTone => {
    const s = statusOf(x);
    if (s === 'abgesagt') return 'destructive';
    if (s === 'fest') return 'success';
    return 'warning';
  };

  const events = useMemo<CalendarEvent[]>(
    () =>
      termine
        .filter(x => !!x.fields.beginn && (showCancelled || lookupKey(x.fields.status) !== 'abgesagt'))
        .map(x => ({
          id: `${PREFIX}:${x.record_id}`,
          start: x.fields.beginn!,
          end: x.fields.ende,
          title: x.fields.titel ?? '—',
          subtitle: [x.fields.ort, x.fields.status?.label].filter(Boolean).join(' · '),
          tone: toneOf(x),
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [termine, showCancelled],
  );

  const openTermin = (id: string) => {
    const r = termine.find(x => x.record_id === id);
    if (r) crud.termine.openDetail(r);
  };

  const attendanceRows = useMemo<ChartRow<Anwesenheiten>[]>(
    () => anwesenheiten.map(a => ({ id: `anw:${a.record_id}`, data: a })),
    [anwesenheiten],
  );
  const stimmeRows = useMemo<ChartRow<Mitglieder>[]>(
    () => mitglieder.map(m => ({ id: `mit:${m.record_id}`, data: m })),
    [mitglieder],
  );

  const decide = (x: Termine) => {
    const go = flowActionFor('termine', 'status', x.record_id, 'fest');
    return go ? { label: tx('Festlegen'), onClick: go } : { label: tx('Öffnen'), onClick: () => crud.termine.openDetail(x) };
  };

  const next = upcoming[0];
  const context = next
    ? tx`Als Nächstes: ${next.fields.titel ?? ''} am ${fmtDate(next)}${next.fields.ort ? ` in ${next.fields.ort}` : ''}.`
    : tx('Aktuell sind keine Termine geplant.');

  const goAttendance = (_id?: string) => {
    window.location.hash = '/intents/anwesenheit-erfassen';
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        {crud.termine.canWrite && (
          <Button onClick={() => crud.termine.openCreate({ status: 'in_planung' })}>
            <IconCalendarPlus size={16} className="mr-2 shrink-0" />
            {tx('Neuer Termin')}
          </Button>
        )}
      </div>

      <DashboardGrid
        variant="wide"
        hero={
          planning.length > 0 && (
            <HeroBanner
              icon={<IconAlertTriangle size={18} />}
              tone="warning"
              action={decide(planning[0])}
            >
              {planning.length === 1 ? (
                <>
                  <b>{planning[0].fields.titel}</b> ({fmtDate(planning[0])}) {tx('ist noch in Planung — jetzt fest oder abgesagt setzen.')}
                </>
              ) : (
                <>
                  <b>{namen(planning.map(p => p.fields.titel ?? ''))}</b> {tx('sind noch in Planung — bitte fest oder abgesagt setzen.')}
                </>
              )}
            </HeroBanner>
          )
        }
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Kommende Termine')}
              value={upcoming.length}
              icon={<IconCalendarPlus size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={tx('Anwesenheit gesamt')}
              value={quote === null ? tx('noch offen') : `${quote} %`}
              icon={<IconClipboardCheck size={18} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={showCancelled ? tx('Abgesagte sichtbar') : tx('Abgesagte ausgeblendet')}
              value={cancelled.length}
              tone={showCancelled ? 'destructive' : 'default'}
              onClick={() => setShowCancelled(v => !v)}
              active={showCancelled}
            />
          </StatStrip>
        }
        primary={
          <CalendarWidget
            events={events}
            view={cal.view}
            referenceDate={cal.cursor}
            locale={dateFnsLocale()}
            onViewChange={cal.setView}
            onCursorChange={cal.setCursor}
            onEventClick={ev => openTermin(ev.id.split(':')[1] ?? '')}
            onEmptyClick={crud.termine.canWrite ? date => crud.termine.openCreate({ beginn: format(date, "yyyy-MM-dd'T'HH:mm"), status: 'in_planung' }) : undefined}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Anwesenheit noch nicht erfasst')}
              icon={<IconClipboardCheck size={16} />}
              items={offen.map(x => ({
                id: x.record_id,
                title: x.fields.titel ?? '—',
                secondLine: (
                  <>
                    <span className="font-medium text-amber-600">{tx('Offen')}</span>
                    <span className="text-muted-foreground"> · {fmtDate(x)}</span>
                  </>
                ),
                action: { label: tx('Erfassen'), onClick: () => goAttendance(x.record_id) },
              }))}
              onItemClick={openTermin}
              empty={{ text: next ? tx`Alles erfasst — nächster Termin: ${next.fields.titel ?? ''}` : tx('Alles erfasst.') }}
            />
            <ChartWidget<Anwesenheiten>
              title={tx('Anwesenheit insgesamt')}
              rows={attendanceRows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.teilnahme, label: tx('Teilnahme') }}
              tone={seg => (seg.key === 'unentschuldigt' ? 'destructive' : 'default')}
            />
            <ChartWidget<Mitglieder>
              title={tx('Mitglieder nach Stimme')}
              rows={stimmeRows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.stimme, label: tx('Stimme'), mark: 'donut' }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
