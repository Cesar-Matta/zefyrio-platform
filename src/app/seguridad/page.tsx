'use client';
import PublicPage from '@/components/legal/PublicPage';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function SecurityPage() {
  const { tr } = useTranslation();
  return (
    <PublicPage
      title={tr('Seguridad, arquitectura y confianza', 'Security, Architecture, and Trust', 'Segurança, Arquitetura e Confiança')}
      subtitle={tr(
        'Controles técnicos y organizativos implementados en Zefyrio para proteger cuentas, bitácoras y documentos aeronáuticos.',
        'Technical and organizational controls implemented in Zefyrio to protect accounts, logbooks, and aeronautical documents.',
        'Controles técnicos e organizacionais implementados no Zefyrio para proteger contas, diários de bordo e documentos aeronáuticos.',
      )}
      updated="2026-12-20"
      sections={[
        {
          id: 'resumen-controles',
          title: tr('1. Matriz de controles de seguridad', '1. Security controls matrix', '1. Matriz de controles de segurança'),
          text: [
            tr(
              'Zefyrio aplica defensa por capas alineada con estándares reconocidos de seguridad aplicables (OWASP) para proteger datos personales, credenciales, bitácoras y documentos aeronáuticos:',
              'Zefyrio applies defense-in-depth aligned with recognized industry security standards (OWASP) to protect personal data, credentials, logbooks, and aeronautical documents:',
              'O Zefyrio aplica defesa em profundidade alinhada a padrões reconhecidos de segurança (OWASP) para proteger dados pessoais, credenciais, diários e documentos aeronáuticos:',
            ),
          ],
          table: {
            headers: [
              tr('Capa', 'Layer', 'Camada'),
              tr('Control implementado', 'Implemented control', 'Controle implementado'),
              tr('Alcance', 'Scope', 'Escopo'),
            ],
            rows: [
              [
                tr('Transporte', 'Transport', 'Transporte'),
                tr('HTTPS/TLS obligatorio con HSTS (HTTP Strict Transport Security)', 'Mandatory HTTPS/TLS with HSTS (HTTP Strict Transport Security)', 'HTTPS/TLS obrigatório com HSTS (HTTP Strict Transport Security)'),
                tr('Todo el tráfico web, PWA, móvil y APIs', 'All web, PWA, mobile, and API traffic', 'Todo o tráfego web, PWA, móvel e APIs'),
              ],
              [
                tr('Almacenamiento en reposo', 'Data at rest', 'Dados em repouso'),
                tr('Cifrado en base de datos gestionada y almacenamiento de objetos', 'Encryption on managed database and object storage', 'Criptografia em banco de dados gerenciado e armazenamento de objetos'),
                tr('Perfiles, vuelos, drones, PDFs e imágenes', 'Profiles, flights, drones, PDFs, and images', 'Perfis, voos, drones, PDFs e imagens'),
              ],
              [
                tr('Aislamiento de datos', 'Data isolation', 'Isolamento de dados'),
                tr('Seguridad a nivel de fila (RLS) por usuario en base de datos', 'Per-user Row Level Security (RLS) in database', 'Segurança em nível de linha (RLS) por usuário no banco de dados'),
                tr('Todas las tablas operativas y administrativas', 'All operational and administrative tables', 'Todas as tabelas operacionais e administrativas'),
              ],
              [
                tr('Archivos privados', 'Private files', 'Arquivos privados'),
                tr('Almacenamiento privado, validación de tipo de archivo y límite de 10 MB', 'Private storage, file-type validation, and 10 MB size limit', 'Armazenamento privado, validação de tipo de arquivo e limite de 10 MB'),
                tr('Documentos, certificados y fotos de drones', 'Documents, certificates, and drone photos', 'Documentos, certificados e fotos de drones'),
              ],
              [
                tr('Secretos y llaves', 'Secrets & keys', 'Segredos e chaves'),
                tr('Claves maestras aisladas en servidor; nunca expuestas al cliente', 'Master keys isolated server-side; never exposed to client', 'Chaves mestras isoladas no servidor; nunca expostas ao cliente'),
                tr('Credenciales de base de datos, cron, OpenAIP y push', 'Database, cron, OpenAIP, and push credentials', 'Credenciais de banco de dados, cron, OpenAIP e push'),
              ],
              [
                tr('Integridad y saneamiento', 'Integrity & sanitization', 'Integridade e sanitização'),
                tr('Firma criptográfica en reportes QR (/verify) y escape HTML contra XSS', 'Cryptographic signature on QR reports (/verify) and HTML escaping against XSS', 'Assinatura criptográfica em relatórios QR (/verify) e escape HTML contra XSS'),
                tr('Reportes de misión y vistas imprimibles', 'Mission reports and printable views', 'Relatórios de missão e visualizações imprimíveis'),
              ],
            ],
          },
        },
        {
          id: 'autenticacion',
          title: tr('2. Autenticación, sesiones e infraestructura', '2. Authentication, sessions, and infrastructure', '2. Autenticação, sessões e infraestrutura'),
          text: [
            tr(
              'El acceso a datos del piloto exige una sesión autenticada verificada en el servidor mediante validación de sesión activa antes de devolver información protegida:',
              'Access to pilot data requires an authenticated session verified server-side via active-session validation before returning protected information:',
              'O acesso aos dados do piloto exige sessão autenticada verificada no servidor por meio de validação de sessão ativa antes de retornar informações protegidas:',
            ),
          ],
          bullets: [
            tr('Flujo OAuth con PKCE y sin secretos en el cliente: el navegador o app móvil únicamente maneja claves públicas y sesiones de corta duración.', 'OAuth PKCE flow with zero client secrets: the browser or mobile app handles only public keys and short-lived session tokens.', 'Fluxo OAuth com PKCE e zero segredos no cliente: o navegador ou app móvel manipula apenas chaves públicas e sessões de curta duração.'),
            tr('Revocación inmediata en servidor: si se cierra sesión o se invalida una cuenta, las solicitudes protegidas posteriores se bloquean en el servidor.', 'Immediate server-side revocation: if a session is signed out or invalidated, subsequent protected requests are blocked server-side.', 'Revogação imediata no servidor: se uma sessão for encerrada ou invalidada, requisições protegidas subsequentes são bloqueadas no servidor.'),
            tr('Límites de tasa (rate limiting) y validación de entradas: los endpoints sensibles aplican límites de uso, validación estricta en servidor y secretos de autorización para procesos programados.', 'Rate limiting and input validation: sensitive endpoints enforce rate limits, strict server-side input validation, and authorization secrets for scheduled jobs.', 'Limitação de taxa e validação de entradas: endpoints sensíveis aplicam limites de uso, validação estrita no servidor e segredos de autorização para tarefas agendadas.'),
            tr('Infraestructura cloud aislada y acceso administrativo restringido: operamos sobre proveedores cloud con aislamiento lógico, parches continuos y registro en bitácora de auditoría para acciones administrativas autorizadas.', 'Isolated cloud infrastructure & restricted admin access: we run on cloud providers with logical isolation, continuous patching, and audit logging for authorized administrative actions.', 'Infraestrutura cloud isolada e acesso administrativo restrito: operamos sobre provedores cloud com isolamento lógico, atualizações contínuas e registro em log de auditoria para ações administrativas autorizadas.'),
          ],
        },
        {
          id: 'flujo-datos',
          title: tr('3. Minimización de datos en ubicación y APIs externas', '3. Data minimization in location and external APIs', '3. Minimização de dados em localização e APIs externas'),
          text: [
            tr(
              'Separamos tus datos personales de las consultas meteorológicas y aeronáuticas para evitar exposición innecesaria ante terceros:',
              'We separate your personal identity from weather and aeronautical queries to avoid unnecessary third-party exposure:',
              'Separamos seus dados pessoais das consultas meteorológicas e aeronáuticas para evitar exposição desnecessária a terceiros:',
            ),
          ],
          table: {
            headers: [
              tr('Flujo', 'Flow', 'Fluxo'),
              tr('Datos enviados', 'Data sent', 'Dados enviados'),
              tr('Datos NO enviados', 'Data NOT sent', 'Dados NÃO enviados'),
            ],
            rows: [
              [
                tr('Clima y viento (Open-Meteo / MET Norway / METAR)', 'Weather & wind (Open-Meteo / MET Norway / METAR)', 'Clima e vento (Open-Meteo / MET Norway / METAR)'),
                tr('Latitud, longitud y parámetros de pronóstico', 'Latitude, longitude, and forecast parameters', 'Latitude, longitude e parâmetros de previsão'),
                tr('Nombre, correo, teléfono, licencia o documentos', 'Name, email, phone, license, or documents', 'Nome, e-mail, telefone, licença ou documentos'),
              ],
              [
                tr('Espacio aéreo y mapas (OpenAIP / teselas)', 'Airspace & maps (OpenAIP / tiles)', 'Espaço aéreo e mapas (OpenAIP / tiles)'),
                tr('Coordenadas del área consultada y nivel de zoom', 'Queried area coordinates and zoom level', 'Coordenadas da área consultada e nível de zoom'),
                tr('Identidad del piloto o contenido de bitácora', 'Pilot identity or logbook content', 'Identidade do piloto ou conteúdo do diário'),
              ],
              [
                tr('Verificación de reporte QR (/verify)', 'QR report verification (/verify)', 'Verificação de relatório QR (/verify)'),
                tr('Firma y datos impresos en el reporte emitido', 'Signature and data printed on the issued report', 'Assinatura e dados impressos no relatório emitido'),
                tr('Otros vuelos, flota, documentos privados o tickets', 'Other flights, fleet, private documents, or tickets', 'Outros voos, frota, documentos privados ou chamados'),
              ],
            ],
          },
        },
        {
          id: 'ciclo-vida',
          title: tr('4. Ciclo de vida, copias de seguridad y eliminación segura', '4. Data lifecycle, backups, and secure deletion', '4. Ciclo de vida, backups e exclusão segura'),
          text: [
            tr(
              'Los datos operativos cuentan con copias de seguridad automatizadas en nuestra infraestructura gestionada. Al eliminar tu cuenta (en la app o mediante /cuenta/eliminar), se ejecuta la eliminación en cascada de tu perfil, bitácora, flota, documentos y archivos privados, conservando únicamente registros exigidos por ley fiscal/contable, auditoría de seguridad administrativa y verificación anónima de reportes QR ya entregados.',
              'Operational data has automated backups on our managed infrastructure. When you delete your account (in-app or via /cuenta/eliminar), your profile, logbook, fleet, documents, and private files are cascade-deleted, retaining only records required by tax/accounting law, administrative security audit logs, and anonymous verification of previously delivered QR reports.',
              'Os dados operacionais contam com backups automatizados em nossa infraestrutura gerenciada. Ao excluir sua conta (no app ou via /cuenta/eliminar), perfil, diário, frota, documentos e arquivos privados são excluídos em cascata, mantendo apenas registros exigidos por lei fiscal/contábil, auditoria de segurança administrativa e verificação anônima de QRs já entregues.',
            ),
          ],
        },
        {
          id: 'incidentes',
          title: tr('5. Respuesta a incidentes, plazos legales y transparencia', '5. Incident response, statutory timelines, and transparency', '5. Resposta a incidentes, prazos legais e transparência'),
          text: [
            tr(
              'Ante cualquier incidente de seguridad que comprometa datos personales, aplicamos contención inmediata, análisis de alcance, remediación y notificación a usuarios y autoridades competentes dentro de los plazos legales vigentes en Estados Unidos (Florida Stat. § 501.171), Colombia (SIC), Brasil (ANPD), México y Honduras.',
              'In the event of any security incident compromising personal data, we execute immediate containment, scope analysis, remediation, and notification to users and competent authorities within statutory deadlines in the United States (Florida Stat. § 501.171), Colombia (SIC), Brazil (ANPD), Mexico, and Honduras.',
              'Diante de qualquer incidente de segurança que comprometa dados pessoais, executamos contenção imediata, análise de escopo, remediação e notificação aos usuários e autoridades competentes nos prazos legais vigentes nos Estados Unidos (Florida Stat. § 501.171), Colômbia (SIC), Brasil (ANPD), México e Honduras.',
            ),
            tr(
              'Transparencia sobre certificaciones: NODYT LLC implementa controles técnicos alineados con OWASP y auditorías periódicas de dependencias, pero aclara expresamente que Zefyrio no afirma poseer actualmente certificaciones formales de terceros como SOC 2 o ISO 27001.',
              'Certification transparency: NODYT LLC implements technical controls aligned with OWASP and regular dependency checks, and expressly clarifies that Zefyrio does not currently claim formal third-party certifications such as SOC 2 or ISO 27001.',
              'Transparência sobre certificações: A NODYT LLC implementa controles técnicos alinhados ao OWASP e verificações periódicas de dependências, e esclarece expressamente que o Zefyrio não declara possuir atualmente certificações formais de terceiros como SOC 2 ou ISO 27001.',
            ),
          ],
        },
        {
          id: 'reporte-vulnerabilidades',
          title: tr('6. Divulgación responsable de vulnerabilidades y buenas prácticas', '6. Responsible vulnerability disclosure and user best practices', '6. Divulgação responsável de vulnerabilidades e boas práticas'),
          text: [
            tr(
              'Si identificas un posible fallo de seguridad, repórtalo de forma privada a support@nodyt.com (con copia a contact@nodyt.com) con pasos de reproducción. No realices pruebas destructivas ni accedas a datos de terceros. Recomendamos además proteger tu correo vinculado con autenticación de dos factores (2FA).',
              'If you identify a potential security flaw, report it privately to support@nodyt.com (cc contact@nodyt.com) with reproduction steps. Do not conduct destructive testing or access third-party data. We also recommend protecting your linked email account with two-factor authentication (2FA).',
              'Se identificar uma possível falha de segurança, reporte-a de forma privada para support@nodyt.com (com cópia para contact@nodyt.com) com passos de reprodução. Não realize testes destrutivos nem acesse dados de terceiros. Também recomendamos proteger seu e-mail vinculado com autenticação em dois fatores (2FA).',
            ),
          ],
        },
      ]}
    />
  );
}
