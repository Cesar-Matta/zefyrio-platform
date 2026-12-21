// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO i18n — Instant client-side localization for dynamic messages
//
// Translates dynamic verdicts, weather/airspace advisories, condensation
// risk labels and BestHours reasons produced by server/domain logic into
// English ('en') or Brazilian Portuguese ('pt') without refetching APIs.
// ═══════════════════════════════════════════════════════════════════
import type { Locale } from '@/store/useStore';
import { localizePublishedRemark } from './airspaceRemarks';

type Pair = { en: string; pt: string };

const EXACT: Record<string, Pair> = {
  'Condiciones dentro de tus límites: viento, lluvia, visibilidad, temperatura y Kp en rango.': {
    en: 'Conditions within your limits: wind, rain, visibility, temperature and Kp are in range.',
    pt: 'Condições dentro dos seus limites: vento, chuva, visibilidade, temperatura e Kp em faixa segura.',
  },
  'Condiciones dentro de tus límites: viento, lluvia, visibilidad y temperatura.': {
    en: 'Conditions within your limits: wind, rain, visibility and temperature.',
    pt: 'Condições dentro dos seus limites: vento, chuva, visibilidade e temperatura.',
  },
  'Precipitación o tormenta reportada en el aeropuerto más cercano. Riesgo de daño en motores y electrónica.': {
    en: 'Rain or storm reported at the nearest airport. Risk of motor and electronics damage.',
    pt: 'Chuva ou tempestade reportada no aeroporto mais próximo. Risco para motores e eletrônica.',
  },
  'No pudimos obtener el índice Kp. Verifica la actividad geomagnética antes de volar.': {
    en: 'Could not retrieve the Kp index. Check geomagnetic activity before flying.',
    pt: 'Não foi possível obter o índice Kp. Verifique a atividade geomagnética antes de voar.',
  },
  'Condiciones en rango, pero el Kp es la última lectura guardada. Revisa la hora del Kp antes de volar.': {
    en: 'Weather is in range, but Kp is from the last saved reading. Check Kp time before flying.',
    pt: 'Clima em faixa segura, mas o Kp é da última leitura salva. Verifique o horário do Kp antes de voar.',
  },
  'Sin tu ubicación no podemos revisar el espacio aéreo. Revisa el mapa oficial antes de volar.': {
    en: 'Without your location we cannot check airspace. Check your official map before flying.',
    pt: 'Sem sua localização não podemos verificar o espaço aéreo. Consulte o mapa oficial antes de voar.',
  },
  'Revisando las zonas restringidas cerca de ti…': {
    en: 'Checking restricted zones near you…',
    pt: 'Verificando zonas restritas próximas a você…',
  },
  'No se pudo verificar el espacio aéreo. Inténtalo de nuevo o revisa el mapa oficial de tu país antes de volar.': {
    en: 'Airspace could not be verified. Try again or check your country official map before flying.',
    pt: 'Não foi possível verificar o espaço aéreo. Tente novamente ou consulte o mapa oficial do seu país antes de voar.',
  },
  'No pudimos confirmar el espacio aéreo aquí. Revisa el mapa oficial de tu país antes de volar.': {
    en: 'Could not confirm airspace here. Check your country official map before flying.',
    pt: 'Não foi possível confirmar o espaço aéreo aqui. Consulte o mapa oficial do seu país antes de voar.',
  },
  'Todo dentro de los límites': {
    en: 'All within limits',
    pt: 'Tudo dentro dos limites',
  },
  'Sin ubicación': { en: 'No location', pt: 'Sem localização' },
  'Revisando': { en: 'Checking', pt: 'Verificando' },
  'Sin verificar': { en: 'Unverified', pt: 'Não verificado' },
  'Fuera de zonas': { en: 'Outside zones', pt: 'Fora de zonas' },
  'Libre': { en: 'Clear', pt: 'Livre' },
  'Apto': { en: 'Go', pt: 'Apto' },
  'Precaución': { en: 'Caution', pt: 'Atenção' },
  'No volar': { en: 'No-Fly', pt: 'Não voar' },
  'Prohibida': { en: 'Prohibited', pt: 'Proibida' },
  'Restringida': { en: 'Restricted', pt: 'Restrita' },
  'Peligrosa': { en: 'Danger', pt: 'Perigosa' },
  'Área protegida': { en: 'Protected area', pt: 'Área protegida' },
  'No vuelo drones': { en: 'Drone no-fly', pt: 'Proibido drones' },
  'Aire seco para óptica': { en: 'Dry air for optics', pt: 'Ar seco para ótica' },
  'Sin riesgo de condensación': { en: 'No condensation risk', pt: 'Sem risco de condensação' },
  'Posible empañamiento': { en: 'Possible lens fogging', pt: 'Possível embaçamento' },
  'Riesgo de hielo / niebla': { en: 'Ice / fog risk', pt: 'Risco de gelo / neblina' },
  'Alto riesgo de condensación': { en: 'High condensation risk', pt: 'Alto risco de condensação' },
  'Sin riesgo de empañamiento en cámara ni hélices.': {
    en: 'No risk of camera or propeller fogging.',
    pt: 'Sem risco de embaçamento na câmera ou hélices.',
  },
  'Riesgo de escarcha en hélices y niebla repentina.': {
    en: 'Risk of propeller icing and sudden fog.',
    pt: 'Risco de gelo nas hélices e neblina repentina.',
  },
  'Humedad cerca del punto de rocío: puede empañar el lente.': {
    en: 'Humidity near dew point: lens may fog up.',
    pt: 'Umidade próxima ao ponto de orvalho: pode embaçar a lente.',
  },
  'Incluye 20% de reserva de batería para retorno seguro (RTH).': {
    en: 'Includes 20% battery reserve for safe return-to-home (RTH).',
    pt: 'Inclui 20% de reserva de bateria para retorno seguro (RTH).',
  },
  'Aire casi saturado: alta probabilidad de niebla o humedad en el dron.': {
    en: 'Air nearly saturated: high chance of fog or moisture on the drone.',
    pt: 'Ar quase saturado: alta chance de neblina ou umidade no drone.',
  },
};

/** Translates a dynamic Spanish domain message to EN or PT-BR. */
export function localizeText(text: string | null | undefined, locale: Locale): string {
  if (!text) return '';
  if (locale === 'es') return text;

  const exact = EXACT[text];
  if (exact) return exact[locale];

  let out = text;
  const isEn = locale === 'en';

  // Pattern-based replacements (unanchored so combined airspace + weather messages translate cleanly)
  const rules: Array<[RegExp, string]> = isEn
    ? [
        [/Condiciones dentro de tus límites: viento, lluvia, visibilidad, temperatura y Kp en rango\./g, 'Conditions within your limits: wind, rain, visibility, temperature and Kp are in range.'],
        [/Condiciones dentro de tus límites: viento, lluvia, visibilidad y temperatura\./g, 'Conditions within your limits: wind, rain, visibility and temperature.'],
        [/Precipitación o tormenta reportada en el aeropuerto más cercano\. Riesgo de daño en motores y electrónica\./g, 'Rain or storm reported at the nearest airport. Risk of motor and electronics damage.'],
        [/No pudimos obtener el índice Kp\. Verifica la actividad geomagnética antes de volar\./g, 'Could not retrieve the Kp index. Check geomagnetic activity before flying.'],
        [/Condiciones en rango, pero el Kp es la última lectura guardada\. Revisa la hora del Kp antes de volar\./g, 'Weather is in range, but Kp is from the last saved reading. Check Kp time before flying.'],
        [/Precipitación detectada \(([^)]+)\)\. Supera tu límite de lluvia\./g, 'Rain detected ($1). Exceeds your rain limit.'],
        [/Ráfagas extremas \(([^)]+)\) en superficie\. Superan tu límite configurado \(([^)]+)\)\./g, 'Extreme surface gusts ($1). Exceed your limit ($2).'],
        [/Llovizna ligera detectada dentro de tu tolerancia \(([^)]+)\)\. Requiere dron sellado IP54\+\./g, 'Light drizzle within your tolerance ($1). Requires IP54+ sealed drone.'],
        [/Vientos altos a ([^ (]+) \(([^)]+)\)\. Superan tu límite en altura \(([^)]+)\)\./g, 'High winds at $1 ($2). Exceed your aloft limit ($3).'],
        [/Viento sostenido en superficie \(([^)]+)\) por encima de tu límite \(([^)]+)\)\./g, 'Sustained surface wind ($1) above your limit ($2).'],
        [/Índice Kp alto \(([^)]+)\)\. Riesgo de deriva de GPS y brújula\./g, 'High Kp index ($1). Risk of GPS and compass drift.'],
        [/Ráfagas marginales \(([^)]+)\)\. Vuela con precaución\./g, 'Marginal gusts ($1). Fly with caution.'],
        [/Visibilidad reducida \(([^)]+)\)\. Mantén línea visual directa\./g, 'Reduced visibility ($1). Maintain visual line of sight.'],
        [/Temperatura baja \(([^)]+)\)\. Precalienta las baterías antes de volar\./g, 'Low temperature ($1). Pre-warm batteries before takeoff.'],
        [/Temperatura alta \(([^)]+)\)\. Vigila el calentamiento de baterías\./g, 'High temperature ($1). Watch battery temperature.'],
        [/Cobertura de nubes \(([^)]+)\) por encima de tu límite \(([^)]+)\)\./g, 'Cloud cover ($1) above your limit ($2).'],
        [/Datos incompletos: falta ([^.]+)\. Revisa esas condiciones en el sitio antes de volar\./g, 'Incomplete data: missing $1. Check conditions on site before flying.'],
        [/Sin datos de clima nuevos ahora: es la última lectura, hace ([^.]+)\./g, 'No fresh weather data right now: last reading from $1 ago.'],
        [/No pudimos confirmar el espacio aéreo aquí\. Revisa el mapa oficial de tu país antes de volar\./g, 'Could not confirm airspace here. Check your country official map before flying.'],
        [/No se pudo verificar el espacio aéreo\. Inténtalo de nuevo o revisa el mapa oficial de tu país antes de volar\./g, 'Airspace could not be verified. Try again or check your country official map before flying.'],
        [/Sin tu ubicación no podemos revisar el espacio aéreo\. Revisa el mapa oficial antes de volar\./g, 'Without your location we cannot check airspace. Check your official map before flying.'],
        [/Revisando las zonas restringidas cerca de ti…/g, 'Checking restricted airspace near you…'],
        [/^Revisando$/g, 'Checking'],
        [/^Sin ubicación$/g, 'No location'],
        [/^Sin verificar$/g, 'Unverified'],
        [/No podemos confirmar la legalidad del vuelo en este punto\./g, 'We cannot confirm flight legality at this location.'],
        [/Incluye 20% de reserva de batería para retorno seguro \(RTH\)\./g, 'Includes 20% battery reserve for safe return-to-home (RTH).'],
        [/Penalización estimada: -(\d+)% por altitud y viento\. Incluye 20% de reserva RTH\./g, 'Estimated penalty: -$1% for altitude & wind. Includes 20% RTH reserve.'],
        [/Confirma el clima en el sitio antes de volar\./g, 'Confirm weather on site before flying.'],
        [/Estás dentro de ([^.]+)\. No se puede volar aquí sin permiso de la autoridad\./g, 'You are inside $1. Flying here requires official authorization.'],
        [/Estás (?:a menos de [\d.]+ NM de|a [\d.]+ NM de|cerca de) ([^.]+)\. Mantente fuera de su límite\./g, 'You are near $1. Stay outside its boundary.'],
        [/Estás dentro de ([^:]+): necesitas autorización del control de tránsito aéreo para volar\./g, 'You are inside $1: ATC authorization is required to fly.'],
        [/Estás dentro de ([^:]+): verifica permisos y evita perturbar la fauna\./g, 'You are inside $1: check permits and avoid disturbing wildlife.'],
        [/Estás dentro de ([^:]+): puede haber actividad peligrosa para el vuelo\. Consulta con la autoridad antes de despegar\./g, 'You are inside $1: hazardous activity possible. Check with aviation authority before takeoff.'],
        [/la zona de 6 a 9 km alrededor del /gi, 'the 6–9 km zone around '],
        [/la zona de \d+ km alrededor del /gi, 'the no-fly zone around '],
        [/la zona de control \(CTR\) /gi, 'control zone (CTR) '],
        [/el área terminal \(TMA\) /gi, 'terminal area (TMA) '],
        [/la restricción temporal \(TFR\) /gi, 'temporary flight restriction (TFR) '],
        [/la zona de no vuelo para drones /gi, 'drone no-fly zone '],
        [/la zona de no vuelo /gi, 'no-fly zone '],
        [/la zona de aviación deportiva /gi, 'sport aviation zone '],
        [/la zona protegida /gi, 'protected zone '],
        [/la zona del sitio sensible /gi, 'sensitive site zone '],
        [/la zona prohibida /gi, 'prohibited zone '],
        [/la zona restringida /gi, 'restricted zone '],
        [/la zona peligrosa /gi, 'danger zone '],
        [/el área protegida /gi, 'protected area '],
        [/la zona /gi, 'zone '],
        [/^HELIPUERTO.*$/i, 'HELIPORT'],
        [/^AEROPUERTO.*$/i, 'AIRPORT'],
        [/^AERÓDROMO.*$/i, 'AERODROME'],
        [/^NO VUELO DRONES$/i, 'DRONE NO-FLY'],
        [/^RESERVA BIOLÓGICA$/i, 'BIO RESERVE'],
        [/^ÁREA PROTEGIDA$/i, 'PROTECTED AREA'],
        [/^SITIO SENSIBLE$/i, 'SENSITIVE SITE'],
        [/^Dentro de /, 'Inside '],
        [/^Cerca de /, 'Near '],
        [/^Sin dato de /, 'Missing data: '],
        [/^No pudimos obtener el clima/, 'Could not load weather'],
      ]
    : [
        [/Condiciones dentro de tus límites: viento, lluvia, visibilidad, temperatura y Kp en rango\./g, 'Condições dentro dos seus limites: vento, chuva, visibilidade, temperatura e Kp em faixa segura.'],
        [/Condiciones dentro de tus límites: viento, lluvia, visibilidad y temperatura\./g, 'Condições dentro dos seus limites: vento, chuva, visibilidade e temperatura.'],
        [/Precipitación o tormenta reportada en el aeropuerto más cercano\. Riesgo de daño en motores y electrónica\./g, 'Chuva ou tempestade reportada no aeroporto mais próximo. Risco para motores e eletrônica.'],
        [/No pudimos obtener el índice Kp\. Verifica la actividad geomagnética antes de volar\./g, 'Não foi possível obter o índice Kp. Verifique a atividade geomagnética antes de voar.'],
        [/Condiciones en rango, pero el Kp es la última lectura guardada\. Revisa la hora del Kp antes de volar\./g, 'Clima em faixa segura, mas o Kp é da última leitura salva. Verifique o horário do Kp antes de voar.'],
        [/Precipitación detectada \(([^)]+)\)\. Supera tu límite de lluvia\./g, 'Chuva detectada ($1). Acima do seu limite de chuva.'],
        [/Ráfagas extremas \(([^)]+)\) en superficie\. Superan tu límite configurado \(([^)]+)\)\./g, 'Rajadas fortes ($1) na superfície. Acima do seu limite ($2).'],
        [/Llovizna ligera detectada dentro de tu tolerancia \(([^)]+)\)\. Requiere dron sellado IP54\+\./g, 'Garoa leve dentro da tolerância ($1). Requer drone com proteção IP54+.'],
        [/Vientos altos a ([^ (]+) \(([^)]+)\)\. Superan tu límite en altura \(([^)]+)\)\./g, 'Ventos fortes a $1 ($2). Acima do seu limite em altitude ($3).'],
        [/Viento sostenido en superficie \(([^)]+)\) por encima de tu límite \(([^)]+)\)\./g, 'Vento sustentado na superfície ($1) acima do seu limite ($2).'],
        [/Índice Kp alto \(([^)]+)\)\. Riesgo de deriva de GPS y brújula\./g, 'Índice Kp alto ($1). Risco de deriva no GPS e bússola.'],
        [/Ráfagas marginales \(([^)]+)\)\. Vuela con precaución\./g, 'Rajadas moderadas ($1). Voe com atenção.'],
        [/Visibilidad reducida \(([^)]+)\)\. Mantén línea visual directa\./g, 'Visibilidade reduzida ($1). Mantenha linha de visada direta (VLOS).'],
        [/Temperatura baja \(([^)]+)\)\. Precalienta las baterías antes de volar\./g, 'Temperatura baixa ($1). Pré-aqueça as baterias antes de voar.'],
        [/Temperatura alta \(([^)]+)\)\. Vigila el calentamiento de baterías\./g, 'Temperatura alta ($1). Monitore o aquecimento das baterias.'],
        [/Cobertura de nubes \(([^)]+)\) por encima de tu límite \(([^)]+)\)\./g, 'Cobertura de nuvens ($1) acima do seu limite ($2).'],
        [/Datos incompletos: falta ([^.]+)\. Revisa esas condiciones en el sitio antes de volar\./g, 'Dados incompletos: falta $1. Verifique as condições no local antes de voar.'],
        [/Sin datos de clima nuevos ahora: es la última lectura, hace ([^.]+)\./g, 'Sem dados novos de clima agora: última leitura há $1.'],
        [/No pudimos confirmar el espacio aéreo aquí\. Revisa el mapa oficial de tu país antes de volar\./g, 'Não foi possível confirmar o espaço aéreo aqui. Consulte o mapa oficial do seu país antes de voar.'],
        [/No se pudo verificar el espacio aéreo\. Inténtalo de nuevo o revisa el mapa oficial de tu país antes de volar\./g, 'Não foi possível verificar o espaço aéreo. Tente novamente ou consulte o mapa oficial do seu país antes de voar.'],
        [/Sin tu ubicación no podemos revisar el espacio aéreo\. Revisa el mapa oficial antes de volar\./g, 'Sem sua localização não podemos verificar o espaço aéreo. Consulte o mapa oficial antes de voar.'],
        [/Revisando las zonas restringidas cerca de ti…/g, 'Verificando zonas restritas perto de você…'],
        [/^Revisando$/g, 'Verificando'],
        [/^Sin ubicación$/g, 'Sem localização'],
        [/^Sin verificar$/g, 'Não verificado'],
        [/No podemos confirmar la legalidad del vuelo en este punto\./g, 'Não podemos confirmar a legalidade do voo neste ponto.'],
        [/Incluye 20% de reserva de batería para retorno seguro \(RTH\)\./g, 'Inclui 20% de reserva de bateria para retorno seguro (RTH).'],
        [/Penalización estimada: -(\d+)% por altitud y viento\. Incluye 20% de reserva RTH\./g, 'Penalidade estimada: -$1% por altitude e vento. Inclui 20% de reserva RTH.'],
        [/Confirma el clima en el sitio antes de volar\./g, 'Confirme o clima no local antes de voar.'],
        [/Estás dentro de ([^.]+)\. No se puede volar aquí sin permiso de la autoridad\./g, 'Você está dentro de $1. Não é permitido voar aqui sem autorização oficial.'],
        [/Estás (?:a menos de [\d.]+ NM de|a [\d.]+ NM de|cerca de) ([^.]+)\. Mantente fuera de su límite\./g, 'Você está próximo a $1. Mantenha-se fora do limite.'],
        [/Estás dentro de ([^:]+): necesitas autorización del control de tránsito aéreo para volar\./g, 'Você está dentro de $1: é necessária autorização do controle de tráfego aéreo.'],
        [/Estás dentro de ([^:]+): verifica permisos y evita perturbar la fauna\./g, 'Você está dentro de $1: verifique permissões e evite perturbar a fauna.'],
        [/Estás dentro de ([^:]+): puede haber actividad peligrosa para el vuelo\. Consulta con la autoridad antes de despegar\./g, 'Você está dentro de $1: pode haver atividade perigosa. Consulte a autoridade antes de decolar.'],
        [/la zona de 6 a 9 km alrededor del /gi, 'a zona de 6 a 9 km ao redor de '],
        [/la zona de \d+ km alrededor del /gi, 'a zona de segurança ao redor de '],
        [/la zona de control \(CTR\) /gi, 'a zona de controle (CTR) '],
        [/el área terminal \(TMA\) /gi, 'a área terminal (TMA) '],
        [/la restricción temporal \(TFR\) /gi, 'a restrição temporária (TFR) '],
        [/la zona de no vuelo para drones /gi, 'a zona proibida para drones '],
        [/la zona de no vuelo /gi, 'a zona de proibição de voo '],
        [/la zona de aviación deportiva /gi, 'a zona de aviação desportiva '],
        [/la zona protegida /gi, 'a zona protegida '],
        [/la zona del sitio sensible /gi, 'a zona do local sensível '],
        [/la zona prohibida /gi, 'a zona proibida '],
        [/la zona restringida /gi, 'a zona restrita '],
        [/la zona peligrosa /gi, 'a zona perigosa '],
        [/el área protegida /gi, 'a área protegida '],
        [/la zona /gi, 'a zona '],
        [/^HELIPUERTO.*$/i, 'HELIPONTO'],
        [/^AEROPUERTO.*$/i, 'AEROPORTO'],
        [/^AERÓDROMO.*$/i, 'AERÓDROMO'],
        [/^NO VUELO DRONES$/i, 'PROIBIDO DRONES'],
        [/^RESERVA BIOLÓGICA$/i, 'RESERVA BIOLÓGICA'],
        [/^ÁREA PROTEGIDA$/i, 'ÁREA PROTEGIDA'],
        [/^SITIO SENSIBLE$/i, 'LOCAL SENSÍVEL'],
        [/^Dentro de /, 'Dentro de '],
        [/^Cerca de /, 'Próximo a '],
        [/^Sin dato de /, 'Sem dado de '],
        [/^No pudimos obtener el clima/, 'Não foi possível obter o clima'],
      ];

  for (const [re, rep] of rules) {
    if (re.test(out)) {
      out = out.replace(re, rep);
    }
  }
  if (locale === 'en') {
    out = out.replace(/Viento sostenido de (.+) kt/g, 'Sustained wind of $1 kt')
      .replace(/viento a la altura configurada/g, 'wind at the configured altitude')
      .replace(/viento de superficie/g, 'surface wind');
  } else if (locale === 'pt') {
    out = out.replace(/Viento sostenido de (.+) kt/g, 'Vento sustentado de $1 kt')
      .replace(/viento a la altura configurada/g, 'vento na altitude configurada')
      .replace(/viento de superficie/g, 'vento de superfície');
  }
  return out;
}

/** Localizes generated AIP / NOTAM restriction titles and descriptions (ES → EN / PT-BR). */
export function localizeNotamText(text: string | null | undefined, locale: Locale): string {
  if (!text || locale === 'es') return text ?? '';
  let out = text;

  const rules: Array<[RegExp, string]> = locale === 'en'
    ? [
        [/Zona de no vuelo para drones:/g, 'Drone no-fly zone:'],
        [/Área protegida:/g, 'Protected area:'],
        [/Zona restringida:/g, 'Restricted zone:'],
        [/Zona prohibida:/g, 'Prohibited zone:'],
        [/Zona peligrosa:/g, 'Danger zone:'],
        [/Zona de control \(CTR\):/g, 'Control zone (CTR):'],
        [/Límites verticales: desde ([^.]+?) hasta ([^.]+?)\./g, 'Vertical limits: from $1 to $2.'],
        [/Observaciones:/g, 'Remarks:'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un aeródromo vigente/g, 'Drone flights are not permitted within $1 of an active aerodrome'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un aeropuerto/g, 'Drone flights are not permitted within $1 of an airport'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un aeródromo/g, 'Drone flights are not permitted within $1 of an aerodrome'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un helipuerto/g, 'Drone flights are not permitted within $1 of a heliport'],
        [/PRECAUCIÓN: entre ([^ ]+) y ([^ ]+) de un aeropuerto principal la altura máxima es ([^.(]+)/g, 'CAUTION: between $1 and $2 of a major airport, max altitude is $3'],
        [/No se permite volar drones sobre reservas biológicas sin autorización especial/g, 'Drone flights over biological reserves require special authorization'],
        [/Área protegida declarada: verifica permisos y evita perturbar la fauna/g, 'Declared protected area: check permits and avoid disturbing wildlife'],
        [/No se permite volar drones sobre este sitio sensible sin autorización especial/g, 'Drone flights over this sensitive site require special authorization'],
        [/\bAeropuerto\b/g, 'Airport'],
        [/\bAeródromo\b/g, 'Aerodrome'],
        [/\bHelipuerto\b/g, 'Heliport'],
        [/· Zona ([\d.,]+ km)/g, '· $1 Zone'],
        [/· Anillo ([\d.,–-]+ km) \(máx\. ([^)]+)\)/g, '· $1 Ring (max $2)'],
        [/· radio de ([\d.,]+ km)/g, '· $1 radius'],
      ]
    : [
        [/Zona de no vuelo para drones:/g, 'Zona de proibição de voo para drones:'],
        [/Área protegida:/g, 'Área protegida:'],
        [/Zona restringida:/g, 'Zona restrita:'],
        [/Zona prohibida:/g, 'Zona proibida:'],
        [/Zona peligrosa:/g, 'Zona perigosa:'],
        [/Zona de control \(CTR\):/g, 'Zona de controle (CTR):'],
        [/Límites verticales: desde ([^.]+?) hasta ([^.]+?)\./g, 'Limites verticais: de $1 até $2.'],
        [/Observaciones:/g, 'Observações:'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un aeródromo vigente/g, 'Não é permitido voar drones a menos de $1 de um aeródromo ativo'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un aeropuerto/g, 'Não é permitido voar drones a menos de $1 de um aeroporto'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un aeródromo/g, 'Não é permitido voar drones a menos de $1 de um aeródromo'],
        [/No se permite volar drones a menos de ([^.(]+(?:\([^)]*\))?) de un helipuerto/g, 'Não é permitido voar drones a menos de $1 de um heliponto'],
        [/PRECAUCIÓN: entre ([^ ]+) y ([^ ]+) de un aeropuerto principal la altura máxima es ([^.(]+)/g, 'ATENÇÃO: entre $1 e $2 de um aeroporto principal, a altitude máxima é $3'],
        [/No se permite volar drones sobre reservas biológicas sin autorización especial/g, 'Voos de drones sobre reservas biológicas exigem autorização especial'],
        [/Área protegida declarada: verifica permisos y evita perturbar la fauna/g, 'Área protegida declarada: verifique as autorizações e evite perturbar a fauna'],
        [/No se permite volar drones sobre este sitio sensible sin autorización especial/g, 'Voos de drones sobre este local sensível exigem autorização especial'],
        [/\bAeropuerto\b/g, 'Aeroporto'],
        [/\bAeródromo\b/g, 'Aeródromo'],
        [/\bHelipuerto\b/g, 'Heliponto'],
        [/· Zona ([\d.,]+ km)/g, '· Zona $1'],
        [/· Anillo ([\d.,–-]+ km) \(máx\. ([^)]+)\)/g, '· Anel $1 (máx. $2)'],
        [/· radio de ([\d.,]+ km)/g, '· raio de $1'],
      ];

  for (const [re, rep] of rules) {
    out = out.replace(re, rep);
  }
  return localizePublishedRemark(out, locale);
}
