'use client';
import PublicPage from '@/components/legal/PublicPage';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function PrivacyPage() {
  const { tr } = useTranslation();
  return (
    <PublicPage
      title={tr('Política de privacidad y protección de datos', 'Privacy and Data Protection Policy', 'Política de Privacidade e Proteção de Dados')}
      subtitle={tr(
        'Cómo recopilamos, usamos, protegemos y eliminamos tus datos personales en Zefyrio conforme a las leyes de Colombia, Brasil, México, Honduras y Estados Unidos.',
        'How we collect, use, protect, and delete your personal data in Zefyrio under the laws of Colombia, Brazil, Mexico, Honduras, and the United States.',
        'Como coletamos, usamos, protegemos e excluímos seus dados pessoais no Zefyrio conforme as leis da Colômbia, Brasil, México, Honduras e Estados Unidos.',
      )}
      updated="2026-12-20"
      sections={[
        {
          id: 'responsable',
          title: tr('1. Responsable del tratamiento y contacto de privacidad', '1. Data controller and privacy contact', '1. Controlador de dados e contato de privacidade'),
          text: [
            tr(
              'Esta Política de Privacidad aplica a la aplicación móvil, PWA y plataforma web Zefyrio, desarrollada y operada por NODYT LLC (Florida Limited Liability Company, registro L26000441736), con domicilio en 7901 4th St N, Ste 300, St. Petersburg, FL 33702, Estados Unidos de América.',
              'This Privacy Policy applies to the Zefyrio mobile application, PWA, and web platform, developed and operated by NODYT LLC (Florida Limited Liability Company, registration L26000441736), located at 7901 4th St N, Ste 300, St. Petersburg, FL 33702, United States of America.',
              'Esta Política de Privacidade aplica-se ao aplicativo móvel, PWA e plataforma web Zefyrio, desenvolvida e operada pela NODYT LLC (Florida Limited Liability Company, registro L26000441736), sediada em 7901 4th St N, Ste 300, St. Petersburg, FL 33702, Estados Unidos da América.',
            ),
            tr(
              'Oficial / Encargado de Protección de Datos (DPO) y solicitudes de derechos: support@nodyt.com (asunto: «Privacidad / Datos Personales»). Correo corporativo: contact@nodyt.com.',
              'Data Protection Officer (DPO) and privacy rights requests: support@nodyt.com (subject: “Privacy / Personal Data”). Corporate email: contact@nodyt.com.',
              'Encarregado pelo Tratamento de Dados Pessoais (DPO) e solicitações de direitos: support@nodyt.com (assunto: «Privacidade / Dados Pessoais»). E-mail corporativo: contact@nodyt.com.',
            ),
          ],
        },
        {
          id: 'resumen-datos',
          title: tr('2. Resumen de datos personales que recopilamos', '2. Summary of personal data we collect', '2. Resumo dos dados pessoais que coletamos'),
          callout: tr(
            'Compromiso de no rastreo y no venta: Zefyrio NO usa identificadores publicitarios (IDFA/AAID), NO rastrea tu actividad entre aplicaciones o sitios web de terceros, NO envía tus datos personales a modelos de IA externos y NO vende ni alquila tus datos personales.',
            'No tracking & no sale commitment: Zefyrio does NOT use advertising identifiers (IDFA/AAID), does NOT track your activity across third-party apps or websites, does NOT send your personal data to external AI systems, and does NOT sell or rent your personal data.',
            'Compromisso de não rastreamento e não venda: O Zefyrio NÃO usa identificadores publicitários (IDFA/AAID), NÃO rastreia sua atividade entre aplicativos ou sites de terceiros, NÃO envia seus dados pessoais a sistemas externos de IA e NÃO vende nem aluga seus dados pessoais.',
          ),
          text: [
            tr(
              'La siguiente tabla detalla las categorías de datos recopiladas, si están vinculadas a tu cuenta, con quién se procesan y su finalidad exclusiva:',
              'The table below details the categories of data collected, whether they are linked to your account, who processes them, and their sole purpose:',
              'A tabela abaixo detalha as categorias de dados coletadas, se são vinculadas à sua conta, quem os processa e sua finalidade exclusiva:',
            ),
          ],
          table: {
            headers: [
              tr('Categoría', 'Category', 'Categoria'),
              tr('Datos específicos', 'Specific data', 'Dados específicos'),
              tr('Vinculación / Compartición / Rastreo', 'Linkage / Sharing / Tracking', 'Vinculação / Compartilhamento / Rastreamento'),
              tr('Finalidad exclusiva', 'Sole purpose', 'Finalidade exclusiva'),
            ],
            rows: [
              [
                tr('Contacto e identidad', 'Contact & identity', 'Contato e identidade'),
                tr('Correo electrónico, nombre, teléfono, documento o licencia ingresados voluntariamente', 'Email, name, phone, ID or license voluntarily entered', 'E-mail, nome, telefone, documento ou licença inseridos voluntariamente'),
                tr('Vinculado: Sí · Compartido: Solo proveedores técnicos · Rastreo: No', 'Linked: Yes · Shared: Technical processors only · Tracking: No', 'Vinculado: Sim · Compartilhado: Apenas operadores técnicos · Rastreamento: Não'),
                tr('Autenticación, perfil de piloto, soporte y reportes QR', 'Authentication, pilot profile, support, and QR reports', 'Autenticação, perfil de piloto, suporte e relatórios QR'),
              ],
              [
                tr('Ubicación precisa y aproximada', 'Precise & approximate location', 'Localização precisa e aproximada'),
                tr('GPS en primer plano (con permiso) o IP aproximada; coordenadas de vuelos/alertas', 'Foreground GPS (with permission) or approximate IP; flight/alert coordinates', 'GPS em primeiro plano (com permissão) ou IP aproximado; coordenadas de voos/alertas'),
                tr('Clima: sin PII · Vuelos: vinculados · Rastreo: No', 'Weather: no PII · Flights: linked · Tracking: No', 'Clima: sem PII · Voos: vinculados · Rastreamento: Não'),
                tr('Clima, espacio aéreo y bitácora de vuelos', 'Weather, airspace, and flight logbook', 'Clima, espaço aéreo e diário de voo'),
              ],
              [
                tr('Contenido del usuario y archivos', 'User content & files', 'Conteúdo do usuário e arquivos'),
                tr('Drones, baterías, cursos, vuelos, lugares, cotizaciones, fotos y PDFs', 'Drones, batteries, courses, flights, spots, quotes, photos, and PDFs', 'Drones, baterias, cursos, voos, locais, orçamentos, fotos e PDFs'),
                tr('Vinculado: Sí · Compartido: Solo QR que tú compartas · Rastreo: No', 'Linked: Yes · Shared: Only QR you share · Tracking: No', 'Vinculado: Sim · Compartilhado: Apenas QR compartilhado por você · Rastreamento: Não'),
                tr('Bitácora, bóveda documental y reportes', 'Logbook, document vault, and reports', 'Diário de bordo, cofre documental e relatórios'),
              ],
              [
                tr('Datos técnicos y diagnóstico', 'Technical & diagnostics', 'Dados técnicos e diagnóstico'),
                tr('Eventos de funciones, logs de errores, tipo de dispositivo/navegador', 'Feature events, error logs, device/browser type', 'Eventos de funções, logs de erro, tipo de aparelho/navegador'),
                tr('Vinculado: Sí · Compartido: Alojamiento técnico · Rastreo: No', 'Linked: Yes · Shared: Hosting infra · Tracking: No', 'Vinculado: Sim · Compartilhado: Infraestrutura · Rastreamento: Não'),
                tr('Estabilidad, seguridad y límites de uso', 'Stability, security, and rate limiting', 'Estabilidade, segurança e limites de uso'),
              ],
              [
                tr('Información financiera / compras', 'Financial / purchase info', 'Informações financeiras / compras'),
                tr('Estado de suscripción o recibo de tienda (sin almacenar número de tarjeta)', 'Subscription status or store receipt (no card number stored)', 'Status da assinatura ou recibo da loja (sem número de cartão)'),
                tr('Vinculado: Sí · Compartido: Tienda o pasarela · Rastreo: No', 'Linked: Yes · Shared: Store or checkout · Tracking: No', 'Vinculado: Sim · Compartilhado: Loja ou gateway · Rastreamento: Não'),
                tr('Validar plan contratado y obligación fiscal', 'Validate paid plan and tax compliance', 'Validar plano contratado e obrigação fiscal'),
              ],
            ],
          },
          bullets: [
            tr('Documentos y certificados sensibles: Si decides subir un certificado médico aeronáutico o documento de identidad a tu bóveda, se guarda cifrado en almacenamiento privado bajo tu control exclusivo y no se utiliza para perfilamiento ni publicidad.', 'Sensitive documents & certificates: If you choose to upload an aviation medical certificate or ID document to your vault, it is stored encrypted in private storage under your exclusive control and is never used for profiling or advertising.', 'Documentos e certificados sensíveis: Se você optar por enviar um certificado médico aeronáutico ou documento de identidade ao cofre, ele será armazenado criptografado em armazenamento privado sob seu controle exclusivo e nunca será usado para perfilamento ou publicidade.'),
          ],
        },
        {
          id: 'permisos',
          title: tr('3. Permisos del dispositivo y almacenamiento local', '3. Device permissions and local storage', '3. Permissões do dispositivo e armazenamento local'),
          text: [
            tr(
              'Solicitamos permisos del dispositivo únicamente bajo demanda y aplicando el principio de minimización de datos. Puedes revocarlos en cualquier momento desde los Ajustes de tu dispositivo iOS, Android o navegador:',
              'We request device permissions strictly on demand under the principle of data minimization. You can revoke them at any time in your iOS, Android, or browser Settings:',
              'Solicitamos permissões do dispositivo apenas sob demanda e aplicando o princípio de minimização de dados. Você pode revogá-las a qualquer momento nas Configurações do seu aparelho iOS, Android ou navegador:',
            ),
          ],
          bullets: [
            tr('Ubicación precisa (solo en uso): se utiliza únicamente cuando solicitas ubicar tu posición actual en el mapa o registrar un vuelo. No realizamos rastreo continuo en segundo plano.', 'Precise Location (While Using): used only when you request your current position on the map or log a flight. We do not perform continuous background tracking.', 'Localização precisa (durante o uso): utilizada apenas quando você solicita sua posição atual no mapa ou registra um voo. Não fazemos rastreamento contínuo em segundo plano.'),
            tr('Cámara, Fotos y Archivos: se accede exclusivamente a la imagen o archivo que tú seleccionas para subir a tu perfil, dron o bóveda documental.', 'Camera, Photos & Files: accesses solely the specific image or file you select to upload to your profile, drone, or document vault.', 'Câmera, Fotos e Arquivos: acessa exclusivamente a imagem ou arquivo selecionado por você para envio ao perfil, drone ou cofre documental.'),
            tr('Notificaciones Push: permiso opcional únicamente si activas alertas meteorológicas diarias o avisos de vuelo.', 'Push Notifications: optional permission only if you enable daily weather alerts or flight notices.', 'Notificações Push: permissão opcional apenas se você ativar alertas meteorológicos diários ou avisos de voo.'),
            tr('Cookies y almacenamiento local sin conexión: guardamos cookies esenciales de sesión autenticada, idioma, unidades, último lugar elegido y copia local de tu bitácora para uso sin conexión. Actualmente Zefyrio no integra píxeles de seguimiento publicitario; si en el futuro la versión gratuita incorpora anuncios de terceros, solicitaremos tu consentimiento cuando la ley lo exija y habilitaremos los controles de preferencia correspondientes.', 'Cookies & offline local storage: we store essential session cookies, language, units, last chosen place, and a local copy of your logbook for offline access. Currently Zefyrio does not integrate advertising tracking pixels; if the free tier introduces third-party ads in the future, we will request consent where required by law and provide preference controls.', 'Cookies e armazenamento local offline: armazenamos cookies essenciais de sessão autenticada, idioma, unidades, último local escolhido e cópia local do diário para uso offline. Atualmente o Zefyrio não integra pixels de rastreamento publicitário; se no futuro a versão gratuita incluir anúncios de terceiros, solicitaremos seu consentimento quando exigido por lei e disponibilizaremos os controles de preferência.'),
          ],
          table: {
            headers: [
              tr('Elemento / Almacenamiento', 'Item / Storage', 'Item / Armazenamento'),
              tr('Tipo', 'Type', 'Tipo'),
              tr('Finalidad', 'Purpose', 'Finalidade'),
              tr('Duración', 'Duration', 'Duração'),
            ],
            rows: [
              [
                tr('Sesión de autenticación', 'Authentication session', 'Sessão de autenticação'),
                tr('Cookie esencial (HTTP)', 'Essential cookie (HTTP)', 'Cookie essencial (HTTP)'),
                tr('Mantener tu sesión iniciada de forma segura', 'Keep you securely signed in', 'Manter sua sessão iniciada com segurança'),
                tr('Mientras la sesión esté activa', 'While session is active', 'Enquanto a sessão estiver ativa'),
              ],
              [
                tr('Idioma y unidades', 'Language & units', 'Idioma e unidades'),
                tr('Almacenamiento local (navegador/app)', 'Local storage (browser/app)', 'Armazenamento local (navegador/app)'),
                tr('Recordar idioma (ES/EN/PT) y sistema de unidades', 'Remember language (ES/EN/PT) and unit system', 'Lembrar idioma (ES/EN/PT) e sistema de unidades'),
                tr('Persistente hasta que lo borres', 'Persistent until cleared', 'Persistente até ser limpo'),
              ],
              [
                tr('Último lugar y caché de bitácora', 'Last location & logbook cache', 'Último local e cache do diário'),
                tr('Almacenamiento local / caché offline', 'Local storage / offline cache', 'Armazenamento local / cache offline'),
                tr('Permitir consulta rápida y uso sin conexión', 'Enable fast lookup and offline access', 'Permitir consulta rápida e uso offline'),
                tr('Persistente hasta cerrar sesión o borrar caché', 'Persistent until sign-out or cache clear', 'Persistente até sair ou limpar o cache'),
              ],
            ],
          },
        },
        {
          id: 'proveedores-ia',
          title: tr('4. Proveedores, APIs externas y sistemas de inteligencia artificial', '4. Providers, external APIs, and artificial intelligence systems', '4. Provedores, APIs externas e sistemas de inteligência artificial'),
          text: [
            tr(
              'Confirmamos que todos los proveedores externos y SDKs utilizados por Zefyrio ofrecen un nivel de protección de datos igual o equivalente al descrito en esta política y operan bajo obligaciones contractuales de confidencialidad y seguridad:',
              'We confirm that all third-party providers and SDKs used by Zefyrio provide the same or equal protection of user data as stated in this policy and operate under contractual confidentiality and security obligations:',
              'Confirmamos que todos os provedores externos e SDKs utilizados pelo Zefyrio oferecem nível de proteção de dados igual ou equivalente ao descrito nesta política e operam sob obrigações contratuais de confidencialidade e segurança:',
            ),
          ],
          bullets: [
            tr('Infraestructura, base de datos, autenticación y almacenamiento: Supabase y Vercel (EE. UU. / infraestructura cloud gestionada).', 'Infrastructure, database, auth, and storage: Supabase and Vercel (US / managed cloud infrastructure).', 'Infraestrutura, banco de dados, autenticação e armazenamento: Supabase e Vercel (EUA / infraestrutura cloud gerenciada).'),
            tr('Inicio de sesión federado: Google OAuth (y Apple Sign In cuando esté disponible), solo si eliges dicho método.', 'Federated sign-in: Google OAuth (and Apple Sign In where available), only if you choose that method.', 'Login federado: Google OAuth (e Apple Sign In quando disponível), apenas se você escolher esse método.'),
            tr('Datos meteorológicos, geomagnéticos y espacio aéreo: Open-Meteo, MET Norway, fuentes METAR, NOAA/SWPC, OpenAIP y servidores cartográficos — reciben únicamente coordenadas geográficas sin ningún dato personal identificable.', 'Weather, geomagnetic, and airspace data: Open-Meteo, MET Norway, METAR feeds, NOAA/SWPC, OpenAIP, and map servers — receive only geographic coordinates with zero personally identifiable data.', 'Dados meteorológicos, geomagnéticos e espaço aéreo: Open-Meteo, MET Norway, fontes METAR, NOAA/SWPC, OpenAIP e servidores de mapas — recebem apenas coordenadas geográficas sem nenhum dado pessoal identificável.'),
            tr('Sistemas de inteligencia artificial: Zefyrio NO envía tus datos personales, bitácoras ni documentos a modelos de lenguaje (LLM) ni APIs de IA de terceros para entrenamiento ni procesamiento.', 'Artificial intelligence systems: Zefyrio does NOT send your personal data, logbooks, or documents to third-party AI APIs or large language models (LLMs) for training or processing.', 'Sistemas de inteligência artificial: O Zefyrio NÃO envia seus dados pessoais, diários ou documentos para APIs de IA ou modelos de linguagem (LLMs) de terceiros para treinamento ou processamento.'),
          ],
        },
        {
          id: 'retencion-eliminacion',
          title: tr('5. Conservación de datos y eliminación de cuenta', '5. Data retention and account deletion', '5. Conservação de dados e exclusão de conta'),
          text: [
            tr(
              'Puedes solicitar la eliminación de tu cuenta escribiendo a support@nodyt.com desde tu correo registrado. Consulta el procedimiento en /cuenta/eliminar; plazo máximo de 30 días calendario tras verificar tu identidad.',
              'You can request account deletion by emailing support@nodyt.com from your registered email. See /cuenta/eliminar for the procedure; maximum 30-day turnaround after identity verification.',
              'Você pode solicitar a exclusão da conta escrevendo para support@nodyt.com a partir do e-mail cadastrado. Consulte o procedimento em /cuenta/eliminar; prazo máximo de 30 dias corridos após verificar sua identidade.',
            ),
          ],
          table: {
            headers: [
              tr('Tipo de dato', 'Data type', 'Tipo de dado'),
              tr('Plazo de conservación', 'Retention period', 'Prazo de retenção'),
              tr('Al eliminar la cuenta', 'Upon account deletion', 'Ao excluir a conta'),
            ],
            rows: [
              [
                tr('Perfil, vuelos, drones, baterías, cursos, fotos, PDFs y tickets', 'Profile, flights, drones, batteries, courses, photos, PDFs, and tickets', 'Perfil, voos, drones, baterias, cursos, fotos, PDFs e chamados'),
                tr('Mientras la cuenta esté activa', 'While account is active', 'Enquanto a conta estiver ativa'),
                tr('Borrado tras verificar y tramitar la solicitud', 'Deleted after verifying and processing the request', 'Exclusão após verificar e processar a solicitação'),
              ],
              [
                tr('Registros de facturación/pagos (si aplica)', 'Billing/payment records (if applicable)', 'Registros de cobrança/pagamentos (se aplicável)'),
                tr('Hasta 5–7 años según ley fiscal/contable', 'Up to 5–7 years under tax/accounting law', 'Até 5–7 anos conforme lei fiscal/contábil'),
                tr('Conservados únicamente por obligación legal tributaria', 'Retained solely for mandatory tax compliance', 'Mantidos apenas por obrigação legal tributária'),
              ],
              [
                tr('Reportes QR ya entregados a terceros', 'QR reports already delivered to third parties', 'Relatórios QR já entregues a terceiros'),
                tr('Mientras sea verificable el documento emitido', 'While the issued document remains verifiable', 'Enquanto o documento emitido permanecer verificável'),
                tr('Desvinculado de tu cuenta; solo muestra datos impresos del reporte', 'Unlinked from your account; shows only data printed on the report', 'Desvinculado da sua conta; exibe apenas dados impressos no relatório'),
              ],
              [
                tr('Bitácoras de seguridad administrativa', 'Administrative security audit logs', 'Logs de segurança administrativa'),
                tr('Plazo estrictamente necesario para auditoría y antifraude', 'Strictly necessary period for audit and anti-fraud', 'Prazo estritamente necessário para auditoria e antifraude'),
                tr('Conservadas sin acceso operativo para integridad del sistema', 'Retained without operational access for system integrity', 'Mantidos sem acesso operacional para integridade do sistema'),
              ],
            ],
          },
        },
        {
          id: 'ejercicio-derechos',
          title: tr('6. Procedimiento general para ejercer tus derechos', '6. General procedure to exercise your rights', '6. Procedimento geral para exercer seus direitos'),
          text: [
            tr(
              'Todas las solicitudes de acceso, rectificación, cancelación, oposición, portabilidad o revocación del consentimiento son gratuitas y deben enviarse a support@nodyt.com desde el correo electrónico asociado a tu cuenta (o adjuntando prueba razonable de identidad si actúas mediante representante legal) para evitar accesos no autorizados.',
              'All requests for access, rectification, deletion, objection, portability, or consent withdrawal are free of charge and must be sent to support@nodyt.com from the email address linked to your account (or accompanied by reasonable proof of identity if acting via an authorized representative) to prevent unauthorized access.',
              'Todas as solicitações de acesso, retificação, exclusão, oposição, portabilidade ou revogação de consentimento são gratuitas e devem ser enviadas para support@nodyt.com a partir do e-mail vinculado à sua conta (ou acompanhadas de comprovação razoável de identidade caso atue por representante legal) para evitar acessos indevidos.',
            ),
          ],
        },
        {
          id: 'transferencias',
          title: tr('7. Transferencias internacionales de datos', '7. International data transfers', '7. Transferências internacionais de dados'),
          text: [
            tr(
              'Tus datos se procesan en Estados Unidos (donde opera NODYT LLC y nuestra infraestructura principal) y pueden transitar por nodos globales de nube. Estas transferencias son necesarias para ejecutar el servicio y se protegen mediante cifrado en tránsito (TLS), cifrado en reposo, aislamiento por filas (RLS) y acuerdos de confidencialidad.',
              'Your data is processed in the United States (where NODYT LLC and our primary infrastructure operate) and may transit global cloud nodes. These transfers are necessary to perform the service and are protected by encryption in transit (TLS), encryption at rest, row-level isolation (RLS), and confidentiality agreements.',
              'Seus dados são processados nos Estados Unidos (onde operam a NODYT LLC e nossa infraestrutura principal) e podem transitar por nós globais de nuvem. Essas transferências são necessárias para executar o serviço e são protegidas por criptografia em trânsito (TLS), criptografia em repouso, isolamento por linha (RLS) e acordos de confidencialidade.',
            ),
          ],
        },
        {
          id: 'colombia',
          title: tr('8. Cumplimiento en Colombia (Ley 1581 de 2012 y Decreto 1074 de 2015)', '8. Compliance in Colombia (Law 1581 of 2012 & Decree 1074 of 2015)', '8. Conformidade na Colômbia (Lei 1581 de 2012 e Decreto 1074 de 2015)'),
          text: [
            tr(
              'Al aceptar esta política otorgas autorización previa, expresa e informada a NODYT LLC conforme a la Ley 1581 de 2012, el Decreto 1377 de 2013 y el Decreto Único Reglamentario 1074 de 2015.',
              'By accepting this policy, you grant prior, express, and informed authorization to NODYT LLC under Law 1581 of 2012, Decree 1377 of 2013, and Regulatory Decree 1074 of 2015.',
              'Ao aceitar esta política, você concede autorização prévia, expressa e informada à NODYT LLC nos termos da Lei 1581 de 2012, Decreto 1377 de 2013 e Decreto Regulamentar 1074 de 2015.',
            ),
          ],
          bullets: [
            tr('Derechos de Habeas Data: conocer, actualizar y rectificar tus datos; solicitar prueba de autorización; conocer el uso dado; revocar autorización o solicitar supresión cuando proceda; acceder gratuitamente a tus datos; y presentar quejas ante la Superintendencia de Industria y Comercio (SIC) una vez agotado el requisito de procedibilidad (reclamo previo ante NODYT LLC, Art. 16 Ley 1581/2012).', 'Habeas Data rights: know, update, and rectify your data; request proof of authorization; be informed of data use; revoke authorization or request deletion where applicable; access your data free of charge; and file complaints with the Superintendence of Industry and Commerce (SIC) after exhausting the direct claim prerequisite (Art. 16 Law 1581/2012).', 'Direitos de Habeas Data: conhecer, atualizar e retificar seus dados; solicitar prova da autorização; saber do uso dado; revogar autorização ou solicitar exclusão quando cabível; acessar gratuitamente seus dados; e reclamar à Superintendência de Indústria e Comércio (SIC) após esgotar a reclamação prévia junto à NODYT LLC (Art. 16 Lei 1581/2012).'),
            tr('Plazos legales: Consultas en máximo 10 días hábiles; reclamos en máximo 15 días hábiles desde el recibo en support@nodyt.com (Arts. 14 y 15 Ley 1581/2012).', 'Statutory timelines: Inquiries within 10 business days; claims within 15 business days from receipt at support@nodyt.com (Arts. 14 & 15 Law 1581/2012).', 'Prazos legais: Consultas em até 10 dias úteis; reclamações em até 15 dias úteis após recebimento em support@nodyt.com (Arts. 14 e 15 Lei 1581/2012).'),
          ],
        },
        {
          id: 'brasil',
          title: tr('9. Cumplimiento en Brasil (LGPD — Lei nº 13.709/2018)', '9. Compliance in Brazil (LGPD — Law No. 13.709/2018)', '9. Conformidade no Brasil (LGPD — Lei nº 13.709/2018)'),
          text: [
            tr(
              'El tratamiento para titulares en Brasil cumple íntegramente con la LGPD bajo las bases legales del Art. 7º (execução de contrato, consentimento, legítimo interesse e obrigação legal) y transferencia internacional conforme al Art. 33.',
              'Processing for data subjects in Brazil fully complies with the LGPD under Art. 7 legal bases (contract performance, consent, legitimate interest, and legal obligation) and Art. 33 international transfer rules.',
              'O tratamento para titulares no Brasil cumpre integralmente a LGPD sob as bases legais do Art. 7º (execução de contrato, consentimento, legítimo interesse e obrigação legal) e transferência internacional conforme o Art. 33.',
            ),
          ],
          bullets: [
            tr('Direitos do titular (Art. 18 e Art. 19): confirmação de tratamento, acesso, correção, anonimização/bloqueio/eliminação, portabilidade, eliminação de dados consentidos, informação sobre compartilhamento, informação sobre consequências da recusa e revogação do consentimento, atendidos de forma gratuita e nos prazos da lei (incluindo declaração completa em até 15 dias, Art. 19, II).', 'Data subject rights (Art. 18 & Art. 19): confirmation of processing, access, correction, anonymization/blocking/deletion, portability, deletion of consent-based data, sharing disclosures, consequences of refusal, and revocation of consent, handled free of charge within statutory timelines (including full statement within 15 days, Art. 19, II).', 'Direitos do titular (Art. 18 e Art. 19): confirmação de tratamento, acesso, correção, anonimização/bloqueio/eliminação, portabilidade, eliminação de dados consentidos, informação sobre compartilhamento, consequências da recusa e revogação do consentimento, atendidos gratuitamente nos prazos legais (incluindo declaração completa em até 15 dias, Art. 19, II).'),
            tr('Encarregado (DPO) y ANPD: Ejerce tus derechos en support@nodyt.com o peticiona ante la Autoridade Nacional de Proteção de Dados (ANPD). Incidentes relevantes se comunican conforme al Art. 48 de la LGPD.', 'DPO and ANPD: Exercise your rights at support@nodyt.com or petition the National Data Protection Authority (ANPD). Relevant incidents are communicated under LGPD Art. 48.', 'Encarregado (DPO) e ANPD: Exerça seus direitos em support@nodyt.com ou peticione junto à Autoridade Nacional de Proteção de Dados (ANPD). Incidentes relevantes são comunicados conforme o Art. 48 da LGPD.'),
          ],
        },
        {
          id: 'mexico',
          title: tr('10. Aviso de Privacidad Integral y derechos ARCO en México (LFPDPPP)', '10. Comprehensive Privacy Notice & ARCO rights in Mexico (LFPDPPP)', '10. Aviso de Privacidade Integral e direitos ARCO no México (LFPDPPP)'),
          text: [
            tr(
              'Este documento funge como Aviso de Privacidad Integral conforme a la LFPDPPP (incluida su reforma de 2025) y su Reglamento:',
              'This document serves as a Comprehensive Privacy Notice under Mexico’s LFPDPPP (including its 2025 reform) and Regulations:',
              'Este documento atua como Aviso de Privacidade Integral conforme a LFPDPPP do México (incluindo sua reforma de 2025) e seu Regulamento:',
            ),
          ],
          bullets: [
            tr('Finalidades primarias y secundarias: Tus datos se usan exclusivamente para finalidades primarias necesarias del servicio. No tratamos datos para finalidades secundarias publicitarias o de mercadotecnia.', 'Primary and secondary purposes: Your data is used strictly for primary purposes necessary for the service. We do not process data for secondary advertising or marketing purposes.', 'Finalidades primárias e secundárias: Seus dados são usados exclusivamente para finalidades primárias necessárias ao serviço. Não tratamos dados para finalidades secundárias publicitárias ou de marketing.'),
            tr('Derechos ARCO y revocación (Art. 29 LFPDPPP): Envía solicitud a support@nodyt.com (Acceso, Rectificación, Cancelación u Oposición) acreditando tu identidad. Plazos: 20 días hábiles para resolver y 15 días hábiles siguientes para hacerla efectiva. Autoridad competente: Secretaría Anticorrupción y Buen Gobierno.', 'ARCO rights and revocation (Art. 29 LFPDPPP): Send requests to support@nodyt.com (Access, Rectification, Cancellation, or Opposition) with identity verification. Timelines: 20 business days to respond and 15 business days thereafter to implement. Supervisory authority: Secretaría Anticorrupción y Buen Gobierno.', 'Direitos ARCO e revogação (Art. 29 LFPDPPP): Envie solicitação para support@nodyt.com (Acesso, Retificação, Cancelamento ou Oposição) com comprovação de identidade. Prazos: 20 dias úteis para responder e 15 dias úteis seguintes para efetivar. Autoridade competente: Secretaría Anticorrupción y Buen Gobierno.'),
          ],
        },
        {
          id: 'honduras',
          title: tr('11. Cumplimiento y garantías en Honduras', '11. Compliance and guarantees in Honduras', '11. Conformidade e garantias em Honduras'),
          text: [
            tr(
              'En la República de Honduras respetamos las garantías constitucionales de intimidad personal (Art. 76) y Habeas Data (Art. 182 de la Constitución de la República), las disposiciones de confidencialidad de datos personales de la Ley de Transparencia y Acceso a la Información Pública (LTAIP — Decreto 170-2006) en lo aplicable y la protección frente a acceso ilícito prevista en el Código Penal. Puedes solicitar acceso, actualización, rectificación o supresión de tus datos, o revocar tu consentimiento, escribiendo a support@nodyt.com.',
              'In the Republic of Honduras, we respect the constitutional guarantees of personal privacy (Art. 76) and Habeas Data (Art. 182 of the Constitution), applicable personal data confidentiality provisions of the Transparency and Public Information Access Law (LTAIP — Decree 170-2006), and protections against unlawful access under the Criminal Code. You may request access, updating, rectification, or deletion of your data, or withdraw consent, by emailing support@nodyt.com.',
              'Na República de Honduras, respeitamos as garantias constitucionais de intimidade pessoal (Art. 76) e Habeas Data (Art. 182 da Constituição), as disposições aplicáveis de confidencialidade de dados pessoais da Lei de Transparência e Acesso à Informação Pública (LTAIP — Decreto 170-2006) e a proteção contra acesso ilícito do Código Penal. Você pode solicitar acesso, atualização, retificação ou exclusão de seus dados, ou revogar o consentimento, escrevendo para support@nodyt.com.',
            ),
          ],
        },
        {
          id: 'usa',
          title: tr('12. Cumplimiento en Estados Unidos (CCPA/CPRA, Florida, DNT/GPC y COPPA)', '12. United States compliance (CCPA/CPRA, Florida, DNT/GPC & COPPA)', '12. Conformidade nos Estados Unidos (CCPA/CPRA, Flórida, DNT/GPC e COPPA)'),
          text: [
            tr(
              'Para residentes de California (CCPA/CPRA y Shine the Light, Cal. Civ. Code § 1798.83), Florida (FDBR/FIPA) y otros estados de EE. UU. con leyes de privacidad aplicables (como Virginia VCDPA o Texas TDPSA):',
              'For residents of California (CCPA/CPRA and Shine the Light, Cal. Civ. Code § 1798.83), Florida (FDBR/FIPA), and other US states with applicable privacy statutes (such as Virginia VCDPA or Texas TDPSA):',
              'Para residentes da Califórnia (CCPA/CPRA e Shine the Light, Cal. Civ. Code § 1798.83), Flórida (FDBR/FIPA) e outros estados dos EUA com leis de privacidade aplicáveis (como Virgínia VCDPA ou Texas TDPSA):',
            ),
          ],
          bullets: [
            tr('No venta / no compartición y señales GPC/DNT: No vendemos ni compartimos información personal para publicidad conductual ni marketing directo de terceros; respetamos señales como Global Privacy Control (GPC) y Do Not Track en la medida aplicable.', 'No Sale / Sharing & GPC/DNT signals: We do not sell or share personal information for behavioral advertising or third-party direct marketing; we honor Global Privacy Control (GPC) and Do Not Track signals where applicable.', 'Sem venda / compartilhamento e sinais GPC/DNT: Não vendemos nem compartilhamos informações pessoais para publicidade comportamental ou marketing direto de terceiros; respeitamos sinais como Global Privacy Control (GPC) e Do Not Track quando aplicável.'),
            tr('Derechos estatales y apelación: Derecho a saber, acceder, corregir, eliminar, limitar datos sensibles, no sufrir discriminación y apelar cualquier negativa escribiendo a support@nodyt.com con asunto «Privacy Appeal».', 'State rights & appeals: Right to know, access, correct, delete, limit sensitive data, non-discrimination, and appeal any denial by emailing support@nodyt.com with subject “Privacy Appeal”.', 'Direitos estaduais e apelação: Direito de saber, acessar, corrigir, excluir, limitar dados sensíveis, não discriminação e apelar de qualquer recusa escrevendo para support@nodyt.com com assunto «Privacy Appeal».'),
            tr('Menores de edad (COPPA): No recopilamos ni solicitamos datos de menores de 13 años (ni menores de 18 para uso operacional). Si detectamos datos de un menor, los eliminaremos de inmediato.', 'Children’s privacy (COPPA): We do not knowingly collect data from children under 13 (or under 18 for operational use). Any such data discovered will be deleted immediately.', 'Privacidade infantil (COPPA): Não coletamos intencionalmente dados de menores de 13 anos (nem menores de 18 para uso operacional). Qualquer dado identificado será excluído imediatamente.'),
          ],
        },
        {
          id: 'brechas-cambios',
          title: tr('13. Seguridad, notificación de brechas y actualizaciones', '13. Security, breach notification, and updates', '13. Segurança, notificação de incidentes e atualizações'),
          text: [
            tr(
              'Nuestras medidas técnicas se detallan en /seguridad. En caso de brecha de seguridad que afecte datos personales, notificaremos a los titulares y autoridades competentes dentro de los plazos legales aplicables (Florida Stat. § 501.171, ANPD en Brasil, SIC en Colombia y autoridades de México y Honduras). Publicaremos cualquier cambio en esta página con su nueva fecha de vigencia.',
              'Our technical safeguards are detailed at /seguridad. In the event of a security breach affecting personal data, we will notify affected individuals and competent authorities within applicable statutory deadlines (Florida Stat. § 501.171, ANPD in Brazil, SIC in Colombia, and authorities in Mexico and Honduras). Updates will be posted on this page with a revised effective date.',
              'Nossas medidas técnicas são detalhadas em /seguridad. Em caso de incidente de segurança que afete dados pessoais, notificaremos titulares e autoridades competentes nos prazos legais (Florida Stat. § 501.171, ANPD no Brasil, SIC na Colômbia e autoridades do México e Honduras). Atualizações serão publicadas nesta página com a nova data de vigência.',
            ),
          ],
        },
      ]}
    />
  );
}
