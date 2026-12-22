import type { BriefingInput } from './missionBriefing';
import type { Locale } from '@/store/useStore';
import { evaluateMission, missionDistance, settingsValid } from './missionPlanner';
import { missionDroneProfile } from './missionDrone';

export interface MissionDecision {
  level: 'blocked' | 'pending' | 'ready';
  canSave: boolean;
  title: string;
  reasons: { code: string; text: string; action: string }[];
  availableMin: number | null;
  requiredMin: number | null;
  deficitMin: number | null;
}

/** The same admission decision runs in the editor and on the server before saving or issuing. */
export function missionDecision(input: BriefingInput, locale: Locale = 'es'): MissionDecision {
  const L = (es: string, en: string, pt: string) => locale === 'en' ? en : locale === 'pt' ? pt : es;
  const s = input.settings;
  const fresh = input.checkedAt !== null && input.checkedAt <= input.now && input.now - input.checkedAt <= 15 * 60_000;
  const e = evaluateMission(input.points, s, fresh ? input.winds : [], input.now);
  const profile = missionDroneProfile(input.drone);
  const reasons: MissionDecision['reasons'] = [];
  let blocked = false;
  const add = (code: string, hard: boolean, text: string, action: string) => { blocked ||= hard; reasons.push({ code, text, action }); };
  const min = (v: number) => v.toFixed(1);
  if (!input.drone || !settingsValid(s) || input.points.length < 2) add('configuration', false,
    L('Faltan la ruta, el dron o ajustes válidos de batería y autonomía.', 'Route, drone or valid battery and endurance settings are missing.', 'Faltam rota, drone ou ajustes válidos de bateria e autonomia.'),
    L('Completa el recorrido y revisa el dron y la carga inicial.', 'Complete the route and review the drone and initial charge.', 'Complete o percurso e confira o drone e a carga inicial.'));
  if (s.rthHeightM === null || s.rthHeightM === undefined) add('rth-height', false,
    L('Falta confirmar la altura de retorno a casa (RTH).', 'Return-to-home (RTH) altitude has not been confirmed.', 'Falta confirmar a altura de retorno para casa (RTH).'),
    L('Indica la altura RTH configurada en el dron y comprueba el manual del fabricante y el entorno.', 'Enter the RTH altitude configured on the drone and check the manufacturer instructions and surroundings.', 'Informe a altura RTH configurada no drone e confira o manual do fabricante e o entorno.'));
  if (e.blocked) add('progress', true,
    L('El viento impide mantener el avance en algún tramo o regreso.', 'Wind prevents forward progress on a leg or return.', 'O vento impede avançar em algum trecho ou retorno.'),
    L('Cambia la ruta o espera condiciones de viento dentro de los límites del dron.', 'Change the route or wait for wind within the drone limits.', 'Altere a rota ou aguarde vento dentro dos limites do drone.'));
  const required = e.requiredMin ?? e.totalMin;
  if (required !== null && e.availableMin !== null && required > e.availableMin) add('energy', true,
    L(`Necesitas ${min(required)} min y dispones de ${min(e.availableMin)} min conservando la reserva. Faltan ${min(required - e.availableMin)} min.`,
      `You need ${min(required)} min and have ${min(e.availableMin)} min while preserving the reserve. The shortfall is ${min(required - e.availableMin)} min.`,
      `São necessários ${min(required)} min e há ${min(e.availableMin)} min preservando a reserva. Faltam ${min(required - e.availableMin)} min.`),
    L('Acorta el recorrido o rediseña operaciones independientes con aterrizaje y batería suficiente; vuelve a calcular.', 'Shorten the route or redesign separate operations with landing and sufficient battery; recalculate.', 'Encurte o percurso ou reprojete operações separadas com pouso e bateria suficiente; recalcule.'));
  const winds = [...e.legs.map(l => l.wind), ...e.returns.map(r => r.wind)].filter(w => w !== null);
  const peak = Math.max(0, ...winds.map(w => w.speedKmh));
  const gust = Math.max(0, ...winds.map(w => w.gustKmh ?? 0));
  const windLimit = input.windLimitKmh ?? profile.windLimitKmh;
  const gustLimit = input.gustLimitKmh ?? profile.gustLimitKmh;
  if (windLimit !== null && peak > windLimit) add('wind', true,
    L(`Viento de hasta ${min(peak)} km/h; tu límite es ${min(windLimit)} km/h.`, `Wind reaches ${min(peak)} km/h; your limit is ${min(windLimit)} km/h.`, `Vento de até ${min(peak)} km/h; seu limite é ${min(windLimit)} km/h.`),
    L('Espera otra ventana meteorológica y calcula de nuevo.', 'Wait for another weather window and recalculate.', 'Aguarde outra janela meteorológica e recalcule.'));
  if (gustLimit !== null && gust > gustLimit) add('gust', true,
    L(`Ráfagas de hasta ${min(gust)} km/h; tu límite es ${min(gustLimit)} km/h.`, `Gusts reach ${min(gust)} km/h; your limit is ${min(gustLimit)} km/h.`, `Rajadas de até ${min(gust)} km/h; seu limite é ${min(gustLimit)} km/h.`),
    L('Espera ráfagas dentro del límite del equipo.', 'Wait for gusts within the equipment limit.', 'Aguarde rajadas dentro do limite do equipamento.'));
  const farthest = input.points.length ? Math.max(...input.points.map(p => missionDistance(input.points[0], p))) : 0;
  if (profile.radioRangeKm !== null && farthest > profile.radioRangeKm) add('range', true,
    L(`Hay un punto a ${farthest.toFixed(2)} km del despegue; el alcance nominal guardado es ${profile.radioRangeKm.toFixed(2)} km.`, `A point is ${farthest.toFixed(2)} km from takeoff; saved nominal range is ${profile.radioRangeKm.toFixed(2)} km.`, `Há um ponto a ${farthest.toFixed(2)} km da decolagem; o alcance nominal salvo é ${profile.radioRangeKm.toFixed(2)} km.`),
    L('Acerca el recorrido al despegue y comprueba visibilidad y enlace en campo.', 'Bring the route closer to takeoff and check visual contact and link on site.', 'Aproxime o percurso da decolagem e confira visibilidade e enlace no local.'));
  if (!fresh || !e.routeComplete || !e.returnsComplete) add('weather', false,
    L('Falta viento vigente para la ruta o para algún regreso.', 'Current wind is missing for the route or a return.', 'Falta vento atual para a rota ou algum retorno.'),
    L('Pulsa Calcular ruta; si la consulta falla, reintenta antes de guardar.', 'Select Calculate route; retry a failed lookup before saving.', 'Selecione Calcular rota; se a consulta falhar, tente novamente antes de salvar.'));
  if (e.totalMin !== null && e.totalMin > 60) add('horizon', false,
    L('La duración supera los 60 min que cubre esta consulta de viento.', 'Duration exceeds the 60 min covered by this wind lookup.', 'A duração supera os 60 min cobertos por esta consulta de vento.'),
    L('Divide y recalcula la planificación para cada operación.', 'Split and recalculate the plan for each operation.', 'Divida e recalcule o planejamento para cada operação.'));
  if (!fresh || input.coverage !== 'available') add('restrictions', false,
    L('Las restricciones del recorrido siguen sin comprobarse completamente.', 'Route restrictions have not been fully checked.', 'As restrições do percurso ainda não foram verificadas por completo.'),
    L('Actualiza la consulta y revisa las restricciones antes de guardar el plan.', 'Refresh the lookup and review restrictions before saving the plan.', 'Atualize a consulta e revise as restrições antes de salvar o plano.'));
  const level = blocked ? 'blocked' : reasons.length ? 'pending' : 'ready';
  return { level, canSave: level === 'ready', reasons,
    title: level === 'blocked' ? L('Misión no viable · no vueles este plan', 'Mission not viable · do not fly this plan', 'Missão inviável · não voe este plano')
      : level === 'pending' ? L('Plan sin verificar · faltan comprobaciones', 'Unverified plan · checks are missing', 'Plano não verificado · faltam verificações')
        : L('Dentro de los límites calculados · revisión del piloto pendiente', 'Within calculated limits · pilot review pending', 'Dentro dos limites calculados · revisão do piloto pendente'),
    availableMin: e.availableMin, requiredMin: required,
    deficitMin: required !== null && e.availableMin !== null ? Math.max(0, required - e.availableMin) : null };
}
