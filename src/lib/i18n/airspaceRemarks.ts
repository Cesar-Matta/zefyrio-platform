import type { Locale } from '@/store/useStore';

// Published clauses are translated without dropping exceptions, dimensions,
// contact details or links. Proper names and unrecognized source text stay intact.
const CLAUSES: [RegExp, string, string][] = [
  [/Espacio a[eé]reo administrado y controlado por la Fuerza Aero(?:s|e?sp)acial Colombiana/gi, 'Airspace administered and controlled by the Colombian Aerospace Force', 'Espaço aéreo administrado e controlado pela Força Aeroespacial Colombiana'],
  [/Espacio a[eé]reo administrado y controlado por la UAEAC/gi, 'Airspace administered and controlled by UAEAC', 'Espaço aéreo administrado e controlado pela UAEAC'],
  [/Riesgo de interceptaci[oó]n en caso de penetraci[oó]n inadvertida/gi, 'Risk of interception in the event of inadvertent entry', 'Risco de interceptação em caso de entrada inadvertida'],
  [/El ingreso a esta [aá]rea es autorizado por el Comando de Operaciones A[eé]reas y Espaciales de la FAC/gi, 'Entry into this area requires authorization from the FAC Air and Space Operations Command', 'A entrada nesta área exige autorização do Comando de Operações Aéreas e Espaciais da FAC'],
  [/previo consentimiento del Instituto Nacional Penitenciario y Carcelario \(INPEC\)/gi, 'with prior consent from the National Penitentiary and Prison Institute (INPEC)', 'com consentimento prévio do Instituto Nacional Penitenciário e Carcerário (INPEC)'],
  [/Se restringe el sobrevuelo de todo tipo de aeronaves dentro de los l[ií]mites verticales y laterales del [aá]rea sin la debida autorizaci[oó]n/gi, 'Overflight by all aircraft types within the vertical and lateral limits of the area is restricted without the required authorization', 'O sobrevoo de todos os tipos de aeronaves dentro dos limites verticais e laterais da área é restrito sem a devida autorização'],
  [/Aeronaves FAC en status HEAD "Señor Presidente de la Rep[uú]blica de Colombia" o VIP 2 "Primera Dama", podr[aá]n ingresar sin restricci[oó]n/gi, 'FAC aircraft with HEAD status (President of the Republic of Colombia) or VIP 2 status (First Lady) may enter without restriction', 'Aeronaves da FAC com status HEAD (Presidente da República da Colômbia) ou VIP 2 (Primeira-Dama) podem ingressar sem restrição'],
  [/Zona de entrenamiento para instrucci[oó]n Civil/gi, 'Training area for civil aviation instruction', 'Área de treinamento para instrução de aviação civil'],
  [/Coordinaciones especiales/gi, 'Special coordination', 'Coordenação especial'],
  [/Supervisor de Operaciones A[eé]reas UAS CENIT/gi, 'CENIT UAS Air Operations Supervisor', 'Supervisor de Operações Aéreas UAS CENIT'],
  [/Finalidad del [aá]rea Transporte y\/o almacenamiento de Hidrocarburos sus productos derivados y afines/gi, 'Purpose of the area: transport and/or storage of hydrocarbons, their derivatives and related products', 'Finalidade da área: transporte e/ou armazenamento de hidrocarbonetos, seus derivados e produtos relacionados'],
  [/Restricci[oó]n para proteger la infraestructura penitenciaria/gi, 'Restriction to protect prison infrastructure', 'Restrição para proteger a infraestrutura penitenciária'],
  [/Área de no vuelo de aeronaves/gi, 'Aircraft no-fly area', 'Área de proibição de voo de aeronaves'],
  [/Emisi[oó]n de gases t[oó]xicos e inflamable[s]?/gi, 'Emission of toxic and flammable gases', 'Emissão de gases tóxicos e inflamáveis'],
  [/Alto riesgo de da[nñ]os por explosi[oó]n/gi, 'High risk of explosion damage', 'Alto risco de danos por explosão'],
  [/Responsable aer[oó]dromo/gi, 'Responsible aerodrome', 'Aeródromo responsável'],
  [/Entrenamiento Militar/gi, 'Military training', 'Treinamento militar'],
  [/Instalaci[oó]n Militar/gi, 'Military facility', 'Instalação militar'],
  [/UNIDAD MILITAR/gi, 'MILITARY UNIT', 'UNIDADE MILITAR'],
  [/SUBESTACI[OÓ]N (?:DE )?POLIC[IÍ]A/gi, 'POLICE SUBSTATION', 'SUBESTAÇÃO DE POLÍCIA'],
  [/ESTACI[OÓ]N (?:DE )?POLIC[IÍ]A/gi, 'POLICE STATION', 'DELEGACIA DE POLÍCIA'],
  [/PUESTO DE POLIC[IÍ]A/gi, 'POLICE POST', 'POSTO POLICIAL'],
  [/CAI DE POLIC[IÍ]A/gi, 'POLICE CAI', 'CAI DE POLÍCIA'],
  [/\bCONTACTO\b/gi, 'Contact', 'Contato'],
  [/correo electr[oó]nico/gi, 'email', 'e-mail'],
  [/\bCEL\s*:/gi, 'Mobile:', 'Celular:'],
  [/\bTiro\b/g, 'Firing', 'Tiro'],
  [/\bvigente\b/gi, 'active', 'ativo'],
  [/Aer[oó]dromo privado ANAC/gi, 'ANAC private aerodrome', 'Aeródromo privado ANAC'],
  [/sin autorizaci[oó]n SARPAS/gi, 'without SARPAS authorization', 'sem autorização SARPAS'],
  [/Zona de aproximaci[oó]n escalonada ZEA/gi, 'Stepped ZEA approach area', 'Área de aproximação escalonada ZEA'],
  [/requiere solicitud SARPAS/gi, 'requires a SARPAS request', 'exige solicitação SARPAS'],
  [/\bm[aá]x\./gi, 'max.', 'máx.'],
];

export function localizePublishedRemark(text: string, locale: Locale): string {
  if (locale === 'es') return text;
  return CLAUSES.reduce((out, [pattern, en, pt]) => out.replace(pattern, locale === 'en' ? en : pt), text);
}
