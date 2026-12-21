// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO i18n — Brazilian Portuguese locale (pt-BR)
// ═══════════════════════════════════════════════════════════════════

const pt = {
  // App
  app_name: 'ZEFYRIO',
  app_tagline: 'Protocolo Aero HUD',

  // Profiles
  profile_dron: 'UAV/Drone',
  profile_plane: 'Aviação Geral',
  profile_helicopter: 'Helicóptero',
  profile_paraglider: 'Parapente',
  profile_parachute: 'Paraquedismo',

  // Status
  status_go: 'APTO PARA VOAR',
  status_nodata: 'BUSCANDO O CLIMA',
  status_caution: 'ATENÇÃO',
  status_nogo: 'NÃO VOAR AQUI',
  status_analysis: 'Análise',

  // GPS
  gps_linking: 'CONECTANDO GPS:',
  gps_searching: 'Buscando satélites...',
  gps_syncing: 'Sincronizando previsão',
  gps_failed: 'FALHA DE GPS:',
  gps_denied_fallback: 'GPS negado/tempo esgotado — triangulando por IP...',
  gps_no_signal: 'Sinal perdido. Sem telemetria.',
  gps_no_support: 'GPS não suportado',
  gps_sync: 'SINC',
  gps_sat: 'SAT',

  // Telemetry
  telem_copilot: 'Copiloto IA',
  telem_notam: 'Alertas NOTAM',
  telem_sigmet: 'SIGMET / AIRMET',
  telem_active_alerts: 'ALERTAS ATIVOS',
  telem_active_alert: 'ALERTA ATIVO',
  telem_wind_profile: 'Perfil de Vento Vertical',
  telem_flight_window: 'Janela de Voo Solar',
  telem_daytime: 'DIURNO',
  telem_nighttime: 'NOTURNO',
  telem_tap_details: 'TOQUE PARA DETALHES',

  // Weather Cards
  weather_temp: 'TEMP',
  weather_feels: 'SENS',
  weather_rain: 'CHUVA',
  weather_clouds: 'NUVENS',
  weather_visibility: 'VIS',

  // KP Index
  kp_storm: 'TEMPESTADE',
  kp_active: 'ATIVO',
  kp_calm: 'CALMO',

  // Wind
  wind_surface: 'VENTO SUP',
  wind_gusts: 'RAJADAS',

  // Navigation
  nav_flight: 'Voo',
  nav_weather: 'Clima',
  nav_map: 'Mapa',
  nav_log: 'Diário',

  // Map
  map_initializing: 'INICIALIZANDO RADAR...',
  map_my_location: 'MINHA LOCALIZAÇÃO',
  map_layer_satellite: 'Satélite Visual',
  map_layer_clouds: 'Nuvens Infravermelhas',
  map_layer_radar: 'Radar de Chuva',
  map_layer_adsb: 'Tráfego ADS-B',
  map_layer_airports: 'Aeroportos OACI',
  map_layer_notams: 'Zonas WAR (NOTAM)',
  map_layer_nofly: 'Zonas Proibidas',

  // METAR
  metar_title: 'Painel METAR',
  metar_loading: 'Escaneando frequências aeronáuticas...',
  metar_no_data: 'Sem reportes METAR no alcance',

  // Flight Log
  log_title: 'Diário de Voo',
  log_empty: 'Nenhum voo registrado.',
  log_save: 'Salvar Sessão',
  log_duration: 'Duração',
  log_conditions: 'Condições',

  // Flight Analytics
  analytics_title: 'Análise de Voo',
  analytics_no_data: 'Salve sessões de voo para ver estatísticas.',
  analytics_status_breakdown: 'Resultados das Sessões',
  analytics_temp_trend: 'Tendência de Temperatura',
  analytics_wind_trend: 'Tendência de Vento',
  analytics_kp_trend: 'Tendência Geomagnética',
  analytics_profile_usage: 'Uso por Perfil',

  // Push Notifications
  push_enable: 'Ativar alertas do clima',
  push_enable_sub: 'Toda manhã avisamos se o status de voo mudar na sua região',
  push_active: 'Alertas ativos',
  push_active_sub: 'Aviso diário para sua região. Toque para desativar',
  push_unsupported: 'Este navegador não suporta alertas. No iPhone, adicione o Zefyrio à tela inicial.',
  push_need_location: 'Escolha primeiro um lugar no Início (busca ou sua localização) e tente novamente.',
  push_error: 'Não foi possível ativar os alertas. Tente novamente.',
  push_denied: 'Notificações bloqueadas. Ative nos ajustes do navegador.',
  push_not_configured: 'Os alertas ainda não estão disponíveis.',

  // MetarBoard
  metar_tactical_radar: 'Radar Tático',
  metar_adsb_limit: 'Tráfego aéreo: limite atingido — tentando novamente...',
  metar_scanning: 'Sintonizando frequências METAR...',
  metar_no_stations: 'Sem terminais aéreos nesta área. Mova o radar.',
  metar_base_station: 'Estação Base Fixa',
  metar_airport: 'AEROPORTO',
  metar_raw: 'METAR ORIGINAL:',
  metar_flight_cat: 'Cat. Voo',
  metar_cloud_ceiling: 'Teto de Nuvens',
  metar_cloud_layer: 'Camada de nuvens a',
  metar_ceiling_clear: 'Céu limpo',

  // Offline
  offline_title: 'SEM SINAL',
  offline_subtitle: 'Conexão de Dados Perdida',
  offline_message: 'Sem conexão com a rede. A telemetria em tempo real não está disponível.',
  offline_retry: 'Reconectar',

  // SIGMET hazards
  hazard_turb: 'Turbulência',
  hazard_ice: 'Formação de Gelo',
  hazard_ifr: 'Baixa Visibilidade',
  hazard_mtn: 'Montanha Encoberta',
  hazard_ts: 'Tempestade Elétrica',
  hazard_conv: 'Convecção Severa',

  // AI Messages
  ai_go: 'Janela de voo excelente. Céu limpo, ventos nominais e espaço aéreo seguro.',
  ai_rain: 'Precipitação detectada. Risco nos motores ou hélices molhadas.',
  ai_gusts: 'Rajadas fortes detectadas na superfície. Aborte a decolagem.',
  ai_kp_drone: 'Tempestade geomagnética (Kp alto). Risco de perda de sinal GPS ou Fly-Away.',
  ai_wind_paraglider: 'Ventos marginais a 400 ft. Alto risco de deriva.',
  ai_plane_clear: 'Níveis de cruzeiro limpos. Voo comercial e IFR sem restrições reportadas.',

  // Meteo server
  meteo_no_response: 'Servidor Meteo Não Responde',
} as const;

export default pt;
