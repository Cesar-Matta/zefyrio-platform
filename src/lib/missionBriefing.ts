import type { Drone, PilotSettings } from './api/pilot';
import type { Locale } from '@/store/useStore';
import { missionDroneProfile } from './missionDrone';
import { missionDecision } from './missionDecision';
import type { OperationMeta } from './operationFile';
import { PREFLIGHT_ITEMS, POSTFLIGHT_ITEMS } from './mission';
import { evaluateMission, validPoint, type MissionPoint, type MissionSettings, type MissionWind } from './missionPlanner';
import { formatWind } from './units';
import { estimateCameraCoverage } from './cameraCoverage';

export interface BriefingSection { title: string; paragraphs?: string[]; columns?: string[]; rows?: string[][] }
export interface MissionBriefing {
  title: string; subtitle: string; status: string; caution: boolean; alerts: string[];
  metrics: { label: string; value: string }[];
  sections: BriefingSection[]; routeSvg: string; routePoints: MissionPoint[]; routeLabel: string;
  batteries: { label: string; pct: number | null }[]; reservePct: number;
}
export interface BriefingInput {
  points: MissionPoint[]; settings: MissionSettings; drone: Drone | null;
  winds: (MissionWind | null)[]; now: number; checkedAt: number | null;
  coverage: 'pending' | 'available' | 'partial' | 'unavailable';
  restrictions: string[]; routeName?: string; pilotSettings?: PilotSettings;
  windLimitKmh?: number; gustLimitKmh?: number;
  operation?: OperationMeta;
}
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const number = (n: number | null | undefined, digits = 1) => n == null || !Number.isFinite(n) ? '—' : n.toFixed(digits);
const utc = (t: number | null) => t === null || !Number.isFinite(t) ? '—' : new Date(t).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

export function missionRouteSvg(points: MissionPoint[]): string {
  if (points.length < 2 || points.some(p => !validPoint(p))) return '';
  const scale = Math.cos(points[0].lat * Math.PI / 180);
  const projected = points.map(p => ({ x: (p.lon - points[0].lon) * scale, y: -(p.lat - points[0].lat) }));
  const minX = Math.min(...projected.map(p => p.x)), minY = Math.min(...projected.map(p => p.y));
  const span = Math.max(0.00001, ...projected.map(p => p.x - minX), ...projected.map(p => p.y - minY));
  const xy = projected.map(p => [24 + (p.x - minX) / span * 252, 24 + (p.y - minY) / span * 252]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><polyline points="${xy.map(p => p.join(',')).join(' ')}" fill="none" stroke="#007aff" stroke-width="3"/><path d="M${xy.at(-1)!.join(',')}L${xy[0].join(',')}" fill="none" stroke="#b45309" stroke-width="2" stroke-dasharray="6 5"/>${xy.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" fill="white" stroke="#007aff" stroke-width="2"/><text x="${x}" y="${y - 11}" text-anchor="middle" font-size="10" fill="#172554">${i === 0 ? 'H' : i}</text>`).join('')}</svg>`;
}

export function buildMissionBriefing(input: BriefingInput, locale: Locale): MissionBriefing {
  const L = (es: string, en: string, pt: string) => locale === 'en' ? en : locale === 'pt' ? pt : es;
  const { points, settings: s, drone, now, checkedAt, coverage } = input;
  // The report independently rejects an old snapshot, including programmatic exports.
  const recent = checkedAt !== null && checkedAt <= now && now - checkedAt <= 15 * 60_000;
  const estimate = evaluateMission(points, s, recent ? input.winds : [], now);
  const profile = missionDroneProfile(drone);
  const outboundDistanceKm = estimate.legs.filter(leg => !leg.returning).reduce((total, leg) => total + leg.distanceKm, 0);
  const cameraCoverage = input.operation?.camera ? estimateCameraCoverage(input.operation.camera, s.heightM, s.airspeedKmh, outboundDistanceKm, s.enduranceMin, s.batteryPct) : null;
  const pct = (n: number | null | undefined) => n != null && n < 0 ? L('No alcanzable', 'Unreachable', 'Não alcançável') : n != null && n > 100 ? L('Supera una batería', 'Exceeds one battery', 'Supera uma bateria') : `${number(n)} %`;
  const mins = (n: number | null | undefined) => `${number(n)} min`;
  const speed = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? '—' : formatWind(n, input.pilotSettings?.windUnit === 'bft' ? 'kmh' : input.pilotSettings?.windUnit ?? 'kmh');
  const distance = (n: number) => input.pilotSettings?.distanceUnit === 'mi' ? `${number(n / 1.609344, 2)} mi` : `${number(n, 2)} km`;
  const point = (i: number) => i === 0 ? L('Despegue', 'Takeoff', 'Decolagem') : `${L('Punto', 'Point', 'Ponto')} ${i}`;
  const windLimit = input.windLimitKmh ?? profile.windLimitKmh;
  const gustLimit = input.gustLimitKmh ?? profile.gustLimitKmh;
  const decision = missionDecision(input, locale);
  const alerts = decision.reasons.map(r => `${r.text} ${r.action}`);
  const phaseNames = {
    launch: L('Despegue y ascenso', 'Takeoff and climb', 'Decolagem e subida'), outbound: L('Recorrido de ida', 'Outbound route', 'Percurso de ida'),
    work: L('Trabajo en destino', 'Work at destination', 'Trabalho no destino'), return: L('Regreso previsto', 'Planned return', 'Retorno previsto'), landing: L('Descenso y aterrizaje', 'Descent and landing', 'Descida e pouso'),
  };
  const assumptions = [
    L('Consumo estimado por tiempo: minutos / autonomía de referencia × 100. El viento cambia la velocidad sobre el suelo y la duración; no se aplica un modelo físico de potencia.', 'Time-based consumption estimate: minutes / reference endurance × 100. Wind changes groundspeed and duration; a physical power model is not applied.', 'Consumo estimado por tempo: minutos / autonomia de referência × 100. O vento altera velocidade no solo e duração; não se aplica um modelo físico de potência.'),
    L('El tiempo de despegue/aterrizaje se divide por mitades. El trabajo estacionario ocurre en el destino; los regresos anticipados desde puntos anteriores omiten ese trabajo.', 'Takeoff/landing time is split equally. Stationary work occurs at the destination; early returns from previous points skip that work.', 'O tempo de decolagem/pouso é dividido pela metade. O trabalho estacionário ocorre no destino; retornos antecipados de pontos anteriores omitem esse trabalho.'),
    L('La autonomía de catálogo puede representar condiciones ideales. Temperatura, salud de batería, carga, maniobras y ascenso real no están calibrados. Ajusta esa referencia en Mis drones.', 'Catalog endurance may represent ideal conditions. Temperature, battery health, payload, maneuvers and actual climb are not calibrated. Adjust this reference in My drones.', 'A autonomia de catálogo pode representar condições ideais. Temperatura, saúde da bateria, carga, manobras e subida real não estão calibradas. Ajuste essa referência em Meus drones.'),
    L('Salida inmediata. Viento de la hora consultada, muestreado en hasta 24 posiciones; ráfagas a 10 m. No representa un pronóstico por hora futura ni garantiza condiciones durante todo el vuelo.', 'Immediate departure. Wind from the queried hour, sampled at up to 24 positions; gusts at 10 m. This is not a future-hour forecast and does not guarantee conditions throughout the flight.', 'Saída imediata. Vento da hora consultada, amostrado em até 24 posições; rajadas a 10 m. Não representa previsão por hora futura nem garante condições durante todo o voo.'),
    L('El regreso directo se calcula desde cada punto hasta el despegue e incluye el viento consultado. La altura RTH informada se muestra como ajuste del controlador; el cálculo horizontal no comprueba obstáculos, despeje ni consumo vertical. El alcance de radio es nominal; no prueba visibilidad ni calidad del enlace.', 'Direct return is calculated from each waypoint to takeoff using the queried wind. The entered RTH altitude is shown as the controller setting; the horizontal calculation does not check obstacles, clearance or vertical energy. Radio range is nominal and does not prove visual contact or link quality.', 'O retorno direto é calculado de cada ponto até a decolagem com o vento consultado. A altura RTH informada aparece como ajuste do controlador; o cálculo horizontal não verifica obstáculos, afastamento nem energia vertical. O alcance de rádio é nominal e não comprova contato visual nem qualidade do enlace.'),
    L('Las alturas por punto y la altura RTH son datos de configuración aportados por el piloto; el sistema no los lee del controlador. Los cambios de altura por punto no modifican todavía viento ni batería. El perfil informa elevación del suelo, sin comprobar despeje.', 'Waypoint heights and RTH altitude are configuration values supplied by the pilot; the system does not read them from the controller. Waypoint height changes do not yet alter wind or battery. The profile reports ground elevation and does not check clearance.', 'As alturas por ponto e a altura RTH são configurações informadas pelo piloto; o sistema não as lê do controlador. Alterações de altura por ponto ainda não mudam vento nem bateria. O perfil informa a elevação do solo sem verificar afastamento.'),
  ];
  const reference = (kind: string) => kind === 'saved' ? L('Guardada en Mis drones', 'Saved in My drones', 'Salva em Meus drones') : kind === 'catalog' ? L('Referencia de catálogo', 'Catalog reference', 'Referência do catálogo') : L('Sin datos', 'No data', 'Sem dados');
  const sections: BriefingSection[] = [
    { title: L('Configuración utilizada', 'Configuration used', 'Configuração utilizada'), columns: [L('Parámetro', 'Parameter', 'Parâmetro'), L('Valor', 'Value', 'Valor'), L('Referencia', 'Reference', 'Referência')], rows: [
      [L('Dron seleccionado', 'Selected drone', 'Drone selecionado'), drone ? [drone.manufacturer, drone.model, drone.nickname].filter(Boolean).join(' · ') : '—', ''],
      [L('Autonomía al 100 %', 'Endurance at 100%', 'Autonomia a 100%'), mins(s.enduranceMin || null), reference(profile.enduranceReference)],
      [L('Velocidad respecto al aire', 'Airspeed', 'Velocidade no ar'), speed(s.airspeedKmh || null), reference(profile.speedReference)],
      [L('Carga inicial / reserva', 'Initial charge / reserve', 'Carga inicial / reserva'), `${pct(s.batteryPct)} / ${pct(s.reservePct)}`, ''],
      [L('Altura de referencia del viento', 'Wind reference height', 'Altura de referência do vento'), `${s.heightM} m AGL`, ''],
      [L('Altura de retorno a casa (RTH)', 'Return-to-home (RTH) altitude', 'Altura de retorno para casa (RTH)'), s.rthHeightM === null || s.rthHeightM === undefined ? L('Pendiente de confirmar', 'Needs confirmation', 'Pendente de confirmação') : `${s.rthHeightM} m · ${L('configurada en el dron', 'configured on drone', 'configurada no drone')}`, ''],
      [L('Límite viento / ráfagas', 'Wind / gust limit', 'Limite vento / rajadas'), `${speed(windLimit)} / ${speed(gustLimit)}`, ''],
    ] },
    { title: L('Desglose de energía', 'Energy breakdown', 'Detalhamento de energia'), columns: [L('Fase', 'Phase', 'Fase'), L('Tiempo', 'Time', 'Tempo'), L('Consumo estimado', 'Estimated consumption', 'Consumo estimado')], rows: estimate.phases.map(p => [phaseNames[p.id], mins(p.minutes), pct(p.consumedPct)]) },
    { title: L('Batería en cada punto', 'Battery at each point', 'Bateria em cada ponto'), paragraphs: [L('El primer tramo incluye despegue y ascenso; el último incluye trabajo en destino, regreso y aterrizaje.', 'The first leg includes takeoff and climb; the last includes work at destination, return and landing.', 'O primeiro trecho inclui decolagem e subida; o último inclui trabalho no destino, retorno e pouso.')], columns: [L('Llegada a', 'Arrival at', 'Chegada a'), L('Tiempo acumulado', 'Elapsed time', 'Tempo acumulado'), L('Consumo del tramo y fases', 'Leg and phase consumption', 'Consumo do trecho e fases'), L('Batería restante', 'Battery remaining', 'Bateria restante')], rows: [[point(0), mins(0), pct(0), pct(s.batteryPct)], ...estimate.timeline.map(t => [t.waypoint === 0 ? L('Aterrizaje', 'Landing', 'Pouso') : point(t.waypoint), mins(t.elapsedMin), pct(t.consumedPct), pct(t.remainingPct)])] },
    { title: L('Viento y tiempo por tramo', 'Wind and time by leg', 'Vento e tempo por trecho'), columns: [L('Tramo', 'Leg', 'Trecho'), L('Distancia / rumbo', 'Distance / track', 'Distância / rumo'), L('Viento desde / ráfagas', 'Wind from / gusts', 'Vento de / rajadas'), L('Frente (+), cola (−) / cruzado', 'Head (+), tail (−) / crosswind', 'Frente (+), cauda (−) / cruzado'), L('Velocidad suelo / tiempo', 'Groundspeed / time', 'Velocidade solo / tempo'), L('Hora del viento', 'Wind time', 'Hora do vento')], rows: estimate.legs.map((l, i) => [
      `${point(i)} → ${point(l.returning ? 0 : i + 1)}`, `${distance(l.distanceKm)} / ${number(l.bearing, 0)}°`, l.wind ? `${speed(l.wind.speedKmh)} ${number(l.wind.directionDeg, 0)}° / ${speed(l.wind.gustKmh)}` : '—',
      `${l.headwindKmh == null ? '—' : `${l.headwindKmh < 0 ? '−' : '+'}${speed(Math.abs(l.headwindKmh))}`} / ${speed(l.crosswindKmh == null ? null : Math.abs(l.crosswindKmh))}`, `${speed(l.groundKmh)} / ${mins(l.minutes)}`, utc(l.wind?.time ?? null),
    ]) },
    { title: L('Regreso directo desde cada punto', 'Direct return from each point', 'Retorno direto de cada ponto'), columns: [L('Desde', 'From', 'De'), L('Distancia / tiempo regreso', 'Return distance / time', 'Distância / tempo retorno'), L('Consumo del regreso', 'Return consumption', 'Consumo do retorno'), L('Batería al aterrizar', 'Battery at landing', 'Bateria ao pousar'), L('Margen sobre reserva', 'Margin above reserve', 'Margem acima da reserva')], rows: estimate.returns.map(r => [point(r.waypoint), `${distance(r.distanceKm)} / ${mins(r.minutes)}`, pct(r.consumedPct), pct(r.remainingPct), pct(r.marginPct)]) },
    ...(input.operation?.camera && cameraCoverage ? [{ title: L('Estimación de cámara y patrón', 'Camera and pattern estimate', 'Estimativa de câmera e padrão'), paragraphs: [L('Estimación de la ida sobre suelo plano usando distancia y velocidad configurada. No incluye viento, giros adicionales, trabajo en sitio ni reserva de regreso. El área de patrón es un rectángulo aproximado; no verifica calidad ni cobertura real.', 'Outbound estimate over flat ground using route distance and configured speed. It excludes wind, extra turn time, on-site work and return reserve. Pattern area is an approximate rectangle; image quality and actual coverage are not verified.', 'Estimativa da ida sobre solo plano usando distância e velocidade configurada. Não inclui vento, tempo extra de curvas, trabalho no local nem reserva de retorno. A área do padrão é um retângulo aproximado; qualidade e cobertura real não são verificadas.')], columns: [L('Parámetro', 'Parameter', 'Parâmetro'), L('Valor', 'Value', 'Valor')], rows: [
      [L('Captura', 'Capture', 'Captura'), input.operation.camera.capture], [L('Sensor / focal', 'Sensor / focal length', 'Sensor / distância focal'), `${input.operation.camera.sensorWidthMm} × ${input.operation.camera.sensorHeightMm} mm / ${input.operation.camera.focalLengthMm} mm`],
      [L('Resolución de imagen', 'Image resolution', 'Resolução da imagem'), `${input.operation.camera.imageWidthPx} × ${input.operation.camera.imageHeightPx} px`], [L('Altura / velocidad', 'Height / speed', 'Altura / velocidade'), `${s.heightM} m AGL / ${speed(s.airspeedKmh)}`],
      [L('Intervalo / solapes frontal y lateral', 'Interval / frontal and side overlap', 'Intervalo / sobreposição frontal e lateral'), `${number(input.operation.camera.intervalSec)} s / ${input.operation.camera.frontalOverlapPct} % / ${input.operation.camera.sideOverlapPct} %`],
      [L('Huella / GSD nominal', 'Footprint / nominal GSD', 'Pegada / GSD nominal'), `${number(cameraCoverage.footprintWidthM)} × ${number(cameraCoverage.footprintLengthM)} m / ${number(cameraCoverage.gsdCmPerPixel, 2)} cm/px`],
      [L('Ida / franja aproximada / capturas', 'Outbound / approximate line area / captures', 'Ida / faixa aproximada / capturas'), `${number(outboundDistanceKm, 2)} km / ${number(cameraCoverage.lineAreaKm2, 3)} km² / ${cameraCoverage.estimatedCaptures}`],
      [L('Solape frontal calculado / objetivo', 'Calculated / target frontal overlap', 'Sobreposição frontal calculada / desejada'), `${number(cameraCoverage.achievedFrontalOverlapPct)} % / ${input.operation.camera.frontalOverlapPct} %`],
      [L('Separación lateral objetivo / real', 'Target / actual side spacing', 'Espaçamento lateral desejado / real'), `${number(cameraCoverage.targetSideSpacingM)} m / ${input.operation.camera.lineSpacingM === undefined ? L('Pendiente', 'Pending', 'Pendente') : `${number(input.operation.camera.lineSpacingM)} m`}`],
      [L('Solape lateral calculado / objetivo', 'Calculated / target side overlap', 'Sobreposição lateral calculada / desejada'), `${cameraCoverage.achievedSideOverlapPct === null ? L('Pendiente: falta separación entre franjas', 'Pending: line spacing not provided', 'Pendente: falta o espaçamento entre faixas') : `${number(cameraCoverage.achievedSideOverlapPct)} %`} / ${input.operation.camera.sideOverlapPct} %`],
      [L('Franjas / área aproximada del patrón', 'Lines / approximate pattern area', 'Faixas / área aproximada do padrão'), `${input.operation.camera.parallelLines ?? 1} / ${cameraCoverage.patternAreaKm2 === null ? L('Pendiente: falta separación', 'Pending: spacing missing', 'Pendente: falta espaçamento') : `${number(cameraCoverage.patternAreaKm2, 3)} km²`}`],
      [L('Duración ida / batería consumida estimada', 'Outbound duration / estimated battery use', 'Duração ida / bateria estimada'), `${number(cameraCoverage.captureDurationMin)} min / ${number(cameraCoverage.batteryUsePct)} %`],
    ] }] : []),
    { title: L('Coordenadas y alturas del recorrido', 'Route coordinates and heights', 'Coordenadas e alturas do percurso'), columns: [L('Punto', 'Point', 'Ponto'), L('Latitud', 'Latitude', 'Latitude'), L('Longitud', 'Longitude', 'Longitude'), L('Altura objetivo AGL', 'Target AGL height', 'Altura-alvo AGL')], rows: points.map((p, i) => [point(i), number(p.lat, 6), number(p.lon, 6), `${p.heightM ?? s.heightM} m${p.heightM === undefined ? ` · ${L('general', 'plan default', 'padrão do plano')}` : ''}`]) },
    { title: L('Restricciones y comprobaciones pendientes', 'Restrictions and pending checks', 'Restrições e verificações pendentes'), paragraphs: [
      coverage === 'available' && recent ? L('Cruces horizontales consultados para la ruta prevista, incluido su regreso.', 'Horizontal crossings queried for the planned route, including its return.', 'Cruzamentos horizontais consultados para a rota prevista, incluindo seu retorno.') : L('Consulta de restricciones pendiente, incompleta o vencida.', 'Restrictions lookup pending, incomplete or expired.', 'Consulta de restrições pendente, incompleta ou vencida.'),
      ...(recent ? input.restrictions : []),
      L('No incluye comprobación completa de NOTAM operativos, terreno, obstáculos, personas, permisos, cobertura de cámara o enlace. Confirmar en campo antes de volar.', 'Does not include complete checks of operational NOTAMs, terrain, obstacles, people, permissions, camera coverage or radio link. Confirm on site before flying.', 'Não inclui verificação completa de NOTAM operacionais, terreno, obstáculos, pessoas, permissões, cobertura da câmera ou enlace. Confirmar no local antes de voar.'),
    ] },
    { title: L('Hipótesis del cálculo', 'Calculation assumptions', 'Hipóteses do cálculo'), paragraphs: assumptions },
  ];
  if (input.operation) {
    const op = input.operation;
    sections.push({ title: L('Expediente de operación', 'Operation file', 'Dossiê da operação'), paragraphs: [op.name, op.notes].filter(Boolean), columns: [L('Dato', 'Field', 'Dado'), L('Valor', 'Value', 'Valor')], rows: [
      [L('Inicio previsto', 'Planned start', 'Início previsto'), op.windowStart || '—'], [L('Fin previsto', 'Planned end', 'Fim previsto'), op.windowEnd || '—'],
      [L('Vuelos vinculados', 'Linked flights', 'Voos vinculados'), String(op.sessionIds.length)],
      [L('Checklist pre-vuelo', 'Pre-flight checklist', 'Checklist pré-voo'), `${PREFLIGHT_ITEMS.filter(i => op.preflight[i.id]).length}/${PREFLIGHT_ITEMS.length}`],
      [L('Checklist post-vuelo', 'Post-flight checklist', 'Checklist pós-voo'), `${POSTFLIGHT_ITEMS.filter(i => op.postflight[i.id]).length}/${POSTFLIGHT_ITEMS.length}`],
    ] });
    sections.push({ title: L('Permisos aportados al expediente', 'Permits supplied for this file', 'Permissões fornecidas ao dossiê'), paragraphs: [L('Información aportada por el piloto; adjuntar documentos no confirma una autorización oficial.', 'Information supplied by the pilot; attaching documents does not confirm an official authorization.', 'Informações fornecidas pelo piloto; anexar documentos não confirma uma autorização oficial.')],
      columns: [L('Documento / autoridad', 'Document / authority', 'Documento / autoridade'), L('Referencia', 'Reference', 'Referência'), L('Vigencia / archivos', 'Validity / files', 'Validade / arquivos'), L('Revisión', 'Review', 'Revisão')], rows: op.permits.map(p => [
        [p.title, p.authority].filter(Boolean).join(' · '), p.reference || '—', `${p.validFrom || '—'} → ${p.validUntil || '—'} · ${p.paths.length}`,
        `${p.status === 'pending' ? L('Pendiente', 'Pending', 'Pendente') : p.status === 'attached' ? L('Aportado', 'Supplied', 'Fornecido') : L('No aplica', 'Not applicable', 'Não se aplica')}${p.note ? ` · ${p.note}` : ''}`,
      ]) });
  }
  return {
    title: L('Informe de planificación de vuelo', 'Flight planning report', 'Relatório de planejamento de voo'),
    subtitle: `${input.routeName || L('Misión', 'Mission', 'Missão')} · ${L('Emitido', 'Issued', 'Emitido')} ${utc(now)} · ${L('Consultado', 'Checked', 'Consultado')} ${utc(checkedAt)}`,
    status: decision.title,
    caution: decision.level !== 'ready', alerts,
    metrics: decision.level === 'blocked' ? [
      { label: L('Tiempo requerido', 'Required time', 'Tempo necessário'), value: mins(decision.requiredMin) },
      { label: L('Disponible con reserva', 'Available with reserve', 'Disponível com reserva'), value: mins(decision.availableMin) },
      { label: L('Déficit de autonomía', 'Endurance shortfall', 'Déficit de autonomia'), value: mins(decision.deficitMin) },
      { label: L('Batería al regreso', 'Return battery', 'Bateria no retorno'), value: L('Regreso no viable', 'Return not viable', 'Retorno inviável') },
      { label: L('Distancia con regreso', 'Distance including return', 'Distância com retorno'), value: distance(estimate.distanceKm) },
      { label: L('Reserva exigida', 'Required reserve', 'Reserva exigida'), value: pct(s.reservePct) },
    ] : [
      { label: L('Consumo estimado', 'Estimated consumption', 'Consumo estimado'), value: pct(estimate.consumedPct) },
      { label: L('Batería al aterrizar', 'Battery at landing', 'Bateria ao pousar'), value: pct(estimate.remainingPct) },
      { label: L('Tiempo total', 'Total time', 'Tempo total'), value: mins(estimate.totalMin) },
      { label: L('Margen del peor regreso', 'Worst-return margin', 'Margem do pior retorno'), value: mins(estimate.marginMin) },
      { label: L('Distancia con regreso', 'Distance including return', 'Distância com retorno'), value: distance(estimate.distanceKm) },
      { label: L('Disponible sobre reserva', 'Available above reserve', 'Disponível acima da reserva'), value: mins(estimate.availableMin) },
    ],
    sections, routeSvg: missionRouteSvg(points), routePoints: points.map(p => ({ lat: p.lat, lon: p.lon })), routeLabel: L('Esquema de ruta · sin relieve ni obstáculos', 'Route schematic · no terrain or obstacles', 'Esquema da rota · sem relevo nem obstáculos'),
    batteries: [{ label: point(0), pct: s.batteryPct }, ...estimate.timeline.map(t => ({ label: t.waypoint === 0 ? L('Aterrizaje', 'Landing', 'Pouso') : point(t.waypoint), pct: t.remainingPct !== null && t.remainingPct >= 0 ? t.remainingPct : null }))], reservePct: s.reservePct,
  };
}

export function missionBriefingHtml(report: MissionBriefing): string {
  return `<article class="mission-briefing"><h1>${esc(report.title)}</h1><p>${esc(report.subtitle)}</p><h2>${esc(report.status)}</h2><ul>${report.alerts.map(a => `<li>${esc(a)}</li>`).join('')}</ul><div class="metrics">${report.metrics.map(m => `<div><small>${esc(m.label)}</small><strong>${esc(m.value)}</strong></div>`).join('')}</div><figure>${missionRouteSvg(report.routePoints)}<figcaption>${esc(report.routeLabel)}</figcaption></figure>${report.sections.map(s => `<section><h2>${esc(s.title)}</h2>${s.paragraphs?.map(p => `<p>${esc(p)}</p>`).join('') ?? ''}${s.columns && s.rows ? `<table><thead><tr>${s.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(row => `<tr>${row.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}</section>`).join('')}</article>`;
}

export const missionBriefingCss = `
.mission-briefing{font:12px/1.5 system-ui,sans-serif;color:#172554;padding:24px;overflow-wrap:anywhere}
.mission-briefing h1{font-size:24px}.mission-briefing h2{font-size:16px;margin-top:24px;break-after:avoid}
.mission-briefing .metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.mission-briefing .metrics div{border:1px solid #ccd5df;padding:10px;border-radius:12px}.mission-briefing strong{display:block;font-size:20px}
.mission-briefing figure{text-align:center}.mission-briefing svg{height:200px;max-width:100%}
.mission-briefing table{width:100%;border-collapse:collapse;font-size:10px;table-layout:fixed}.mission-briefing th,.mission-briefing td{padding:7px;border:1px solid #ccd5df;vertical-align:top}.mission-briefing th{background:#eef5ff;text-align:left}.mission-briefing tr{break-inside:avoid}.mission-briefing thead{display:table-header-group}
`;
