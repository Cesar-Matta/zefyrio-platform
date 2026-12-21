'use client';
import PublicPage from '@/components/legal/PublicPage';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function TermsPage() {
  const { tr } = useTranslation();
  return (
    <PublicPage
      title={tr('Términos de uso y Acuerdo de Licencia (EULA)', 'Terms of Use and End User License Agreement (EULA)', 'Termos de Uso e Contrato de Licença (EULA)')}
      subtitle={tr(
        'Condiciones legales, licencia de uso y suscripciones aplicables a Zefyrio en Colombia, Brasil, México, Honduras y Estados Unidos.',
        'Legal terms, software license, and subscription conditions applicable to Zefyrio in Colombia, Brazil, Mexico, Honduras, and the United States.',
        'Termos legais, licença de uso e condições de assinatura aplicáveis ao Zefyrio na Colômbia, Brasil, México, Honduras e Estados Unidos.',
      )}
      updated="2026-12-20"
      sections={[
        {
          id: 'identificacion',
          title: tr('1. Identificación del prestador, alcance y aceptación', '1. Provider identification, scope, and acceptance', '1. Identificação do provedor, escopo e aceitação'),
          text: [
            tr(
              'Zefyrio es una plataforma web, aplicación web progresiva (PWA) y aplicación móvil operada por NODYT LLC, sociedad de responsabilidad limitada constituida bajo las leyes del Estado de Florida, Estados Unidos de América (Registro L26000441736), con domicilio en 7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA, correo corporativo contact@nodyt.com y soporte en support@nodyt.com.',
              'Zefyrio is a web platform, progressive web app (PWA), and mobile application operated by NODYT LLC, a limited liability company organized under the laws of the State of Florida, United States of America (Registration L26000441736), located at 7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA, corporate email contact@nodyt.com and support at support@nodyt.com.',
              'O Zefyrio é uma plataforma web, aplicativo web progressivo (PWA) e aplicativo móvel operado pela NODYT LLC, sociedade de responsabilidade limitada constituída sob as leis do Estado da Flórida, Estados Unidos da América (Registro L26000441736), sediada em 7901 4th St N, Ste 300, St. Petersburg, FL 33702, EUA, e-mail corporativo contact@nodyt.com e suporte em support@nodyt.com.',
            ),
            tr(
              'Al descargar, instalar, acceder, registrarte o utilizar cualquier función de Zefyrio, aceptas quedar legalmente obligado por este Acuerdo de Licencia de Usuario Final (EULA) y Términos de Uso, así como por nuestra Política de Privacidad (/privacidad). Si no estás de acuerdo, no descargues ni utilices el servicio y elimínalo de tu dispositivo.',
              'By downloading, installing, accessing, registering for, or using any feature of Zefyrio, you agree to be legally bound by this End User License Agreement (EULA) and Terms of Use, as well as our Privacy Policy (/privacidad). If you do not agree, do not download or use the service and remove it from your device.',
              'Ao baixar, instalar, acessar, cadastrar-se ou usar qualquer recurso do Zefyrio, você concorda em ficar legalmente vinculado a este Contrato de Licença de Usuário Final (EULA) e Termos de Uso, bem como à nossa Política de Privacidade (/privacidad). Caso não concorde, não baixe nem utilize o serviço e remova-o do seu dispositivo.',
            ),
          ],
        },
        {
          id: 'licencia',
          title: tr('2. Licencia de aplicación móvil y web (EULA)', '2. Mobile and web application license (EULA)', '2. Licença de aplicativo móvel e web (EULA)'),
          text: [
            tr(
              'Sujeto al cumplimiento continuo de estos términos, NODYT LLC te concede una licencia limitada, personal, mundial, no exclusiva, intransferible, no sublicenciable y revocable para descargar, instalar y ejecutar una copia de Zefyrio en dispositivos web, iOS o Android de tu propiedad o bajo tu control, exclusivamente para uso personal o profesional lícito conforme a las Reglas de Uso de Apple App Store y Google Play.',
              'Subject to your ongoing compliance with these terms, NODYT LLC grants you a limited, personal, worldwide, non-exclusive, non-transferable, non-sublicensable, revocable license to download, install, and run a copy of Zefyrio on web, iOS, or Android devices that you own or control, solely for lawful personal or professional use in accordance with the Apple App Store Usage Rules and Google Play Terms.',
              'Sujeito ao cumprimento contínuo destes termos, a NODYT LLC concede a você uma licença limitada, pessoal, mundial, não exclusiva, intransferível, não sublicenciável e revogável para baixar, instalar e executar uma cópia do Zefyrio em dispositivos web, iOS ou Android de sua propriedade ou sob seu controle, exclusivamente para uso pessoal ou profissional lícito conforme as Regras de Uso da Apple App Store e Google Play.',
            ),
          ],
          bullets: [
            tr('Restricciones técnicas: No puedes copiar, modificar, traducir, adaptar, descompilar, realizar ingeniería inversa, desensamblar ni intentar derivar el código fuente de la aplicación, salvo en la medida estrictamente permitida por ley imperativa.', 'Technical restrictions: You may not copy, modify, translate, adapt, decompile, reverse-engineer, disassemble, or attempt to derive the source code of the application, except to the extent strictly permitted by mandatory law.', 'Restrições técnicas: Você não pode copiar, modificar, traduzir, adaptar, descompilar, fazer engenharia reversa, desmontar ou tentar derivar o código-fonte do aplicativo, salvo na medida estritamente permitida por lei imperativa.'),
            tr('Prohibición de cesión comercial: No puedes alquilar, arrendar, prestar, vender, redistribuir, explotar comercialmente el software como servicio propio ni sublicenciar tu acceso a terceros.', 'No commercial transfer: You may not rent, lease, lend, sell, redistribute, commercially exploit the software as your own service, or sublicense your access to third parties.', 'Proibição de cessão comercial: Você não pode alugar, arrendar, emprestar, vender, redistribuir, explorar comercialmente o software como serviço próprio ou sublicenciar seu acesso a terceiros.'),
            tr('Actualizaciones: NODYT LLC podrá publicar actualizaciones automáticas o requeridas para mantener la seguridad, compatibilidad o continuidad de los datos aeronáuticos y meteorológicos.', 'Updates: NODYT LLC may release automatic or required updates to maintain security, compatibility, or continuity of aeronautical and weather feeds.', 'Atualizações: A NODYT LLC poderá publicar atualizações automáticas ou obrigatórias para manter a segurança, compatibilidade ou continuidade dos dados aeronáuticos e meteorológicos.'),
          ],
        },
        {
          id: 'elegibilidad',
          title: tr('3. Elegibilidad, capacidad legal y contratación electrónica', '3. Eligibility, legal capacity, and electronic contracting', '3. Elegibilidade, capacidade legal e contratação eletrônica'),
          text: [
            tr(
              'El servicio está dirigido exclusivamente a personas mayores de 18 años con plena capacidad legal para contratar en su país de residencia (Colombia, Brasil, México, Honduras, Estados Unidos u otra jurisdicción permitida). Si actúas en nombre de una empresa u organización, garantizas contar con representación legal suficiente para obligarla.',
              'The service is intended exclusively for individuals aged 18 or older with full legal capacity to contract in their country of residence (Colombia, Brazil, Mexico, Honduras, the United States, or other permitted jurisdiction). If you act on behalf of a company or organization, you warrant that you have sufficient legal authority to bind it.',
              'O serviço destina-se exclusivamente a pessoas com 18 anos ou mais com plena capacidade legal para contratar em seu país de residência (Colômbia, Brasil, México, Honduras, Estados Unidos ou outra jurisdição permitida). Se atuar em nome de uma empresa ou organização, você garante possuir poderes legais suficientes para vinculá-la.',
            ),
            tr(
              'Consientes expresamente la contratación y comunicaciones por medios electrónicos con plena validez jurídica conforme a la US E-SIGN Act (15 U.S.C. § 7001), Ley 527 de 1999 (Colombia), MP 2.200-2/2001 y Lei 14.063/2020 (Brasil), Código de Comercio (México) y Decreto 149-2013 (Honduras).',
              'You expressly consent to electronic contracting and communications with full legal validity under the US E-SIGN Act (15 U.S.C. § 7001), Law 527 of 1999 (Colombia), MP 2.200-2/2001 and Law 14.063/2020 (Brazil), Commercial Code (Mexico), and Decree 149-2013 (Honduras).',
              'Você consente expressamente com a contratação e comunicações por meios eletrônicos com plena validade jurídica conforme a US E-SIGN Act (15 U.S.C. § 7001), Lei 527 de 1999 (Colômbia), MP 2.200-2/2001 e Lei 14.063/2020 (Brasil), Código Comercial (México) e Decreto 149-2013 (Honduras).',
            ),
          ],
        },
        {
          id: 'objeto',
          title: tr('4. Descripción del servicio y funciones', '4. Service description and features', '4. Descrição do serviço e recursos'),
          text: [
            tr(
              'Zefyrio proporciona herramientas digitales de planificación y registro para operaciones con aeronaves no tripuladas (drones/UAS): pronóstico meteorológico en superficie y altura, índice geomagnético (Kp) y GNSS, visualización referencial de zonas del espacio aéreo y NOTAMs, bitácora de vuelos, gestión de aeronaves, baterías, cursos y documentos del piloto, calculadora de cotizaciones, alertas meteorológicas y reportes verificables mediante código QR (/verify).',
              'Zefyrio provides digital planning and logging tools for unmanned aircraft (drone/UAS) operations: surface and aloft weather forecasts, geomagnetic index (Kp) and GNSS, reference airspace zones and NOTAMs, flight logbook, aircraft/battery/training/pilot document management, quote calculator, weather alerts, and QR-verifiable mission reports (/verify).',
              'O Zefyrio fornece ferramentas digitais de planejamento e registro para operações com aeronaves não tripuladas (drones/UAS): previsão meteorológica em superfície e altitude, índice geomagnético (Kp) e GNSS, visualização referencial de zonas do espaço aéreo e NOTAMs, diário de bordo, gestão de aeronaves, baterias, cursos e documentos do piloto, calculadora de orçamentos, alertas meteorológicos e relatórios verificáveis por QR code (/verify).',
            ),
          ],
        },
        {
          id: 'descargo-aeronautico',
          title: tr('5. Descargo de responsabilidad aeronáutica y operacional', '5. Aeronautical and operational disclaimer', '5. Isenção de responsabilidade aeronáutica e operacional'),
          callout: tr(
            'AVISO CRÍTICO DE SEGURIDAD: El resultado «se puede volar», «precaución» o «no volar», las capas de espacio aéreo, los cálculos de autonomía y las alertas son estrictamente orientativos. Zefyrio NO es una autoridad aeronáutica, NO otorga permisos de vuelo y NO sustituye la verificación oficial.',
            'CRITICAL SAFETY NOTICE: The “good to fly”, “caution”, or “do not fly” indicator, airspace overlays, endurance estimates, and alerts are strictly advisory. Zefyrio is NOT an aviation authority, does NOT grant flight clearances, and does NOT replace official verification.',
            'AVISO CRÍTICO DE SEGURANÇA: O resultado «pode voar», «atenção» ou «não voar», as camadas de espaço aéreo, estimativas e alertas são estritamente orientativos. O Zefyrio NÃO é uma autoridade aeronáutica, NÃO concede autorizações de voo e NÃO substitui a verificação oficial.',
          ),
          text: [
            tr(
              'Los datos meteorológicos, geomagnéticos, cartográficos y aeronáuticos provienen de fuentes externas (como Open-Meteo, MET Norway, METAR, NOAA/SWPC y OpenAIP) que pueden sufrir retrasos, interrupciones, errores de medición o cobertura incompleta. El piloto al mando y el operador asumen la responsabilidad exclusiva de inspeccionar el sitio, verificar condiciones reales y cumplir la normativa oficial vigente:',
              'Weather, geomagnetic, cartographic, and aeronautical data come from external sources (such as Open-Meteo, MET Norway, METAR, NOAA/SWPC, and OpenAIP) that may experience delays, outages, measurement errors, or incomplete coverage. The pilot in command and operator assume sole responsibility for site inspection, verifying real-world conditions, and complying with official regulations:',
              'Os dados meteorológicos, geomagnéticos, cartográficos e aeronáuticos vêm de fontes externas (como Open-Meteo, MET Norway, METAR, NOAA/SWPC e OpenAIP) que podem sofrer atrasos, interrupções, erros de medição ou cobertura incompleta. O piloto em comando e o operador assumem responsabilidade exclusiva pela inspeção do local, verificação das condições reais e cumprimento da legislação oficial:',
            ),
          ],
          bullets: [
            tr('Colombia: Aeronáutica Civil (Aerocivil) y Reglamento Aeronáutico Colombiano (RAC 100).', 'Colombia: Aeronáutica Civil (Aerocivil) and Colombian Aviation Regulations (RAC 100).', 'Colômbia: Aeronáutica Civil (Aerocivil) e Regulamento Aeronáutico Colombiano (RAC 100).'),
            tr('Brasil: ANAC (RBAC-E nº 94), DECEA (sistema SARPAS) y ANATEL.', 'Brazil: ANAC (RBAC-E No. 94), DECEA (SARPAS system), and ANATEL.', 'Brasil: ANAC (RBAC-E nº 94), DECEA (sistema SARPAS) e ANATEL.'),
            tr('México: Agencia Federal de Aviación Civil (AFAC) y NOM-107-SCT3-2019.', 'Mexico: Federal Civil Aviation Agency (AFAC) and NOM-107-SCT3-2019.', 'México: Agência Federal de Aviação Civil (AFAC) e NOM-107-SCT3-2019.'),
            tr('Honduras: Agencia Hondureña de Aeronáutica Civil (AHAC) y normativa aplicable.', 'Honduras: Honduran Civil Aviation Agency (AHAC) and applicable regulations.', 'Honduras: Agência Hondurenha de Aviação Civil (AHAC) e regulamentação aplicável.'),
            tr('Estados Unidos: Federal Aviation Administration (FAA — 14 CFR Part 107, LAANC, TFRs y NOTAMs oficiales).', 'United States: Federal Aviation Administration (FAA — 14 CFR Part 107, LAANC, official TFRs, and NOTAMs).', 'Estados Unidos: Federal Aviation Administration (FAA — 14 CFR Part 107, LAANC, TFRs e NOTAMs oficiais).'),
          ],
        },
        {
          id: 'cuenta-ugc',
          title: tr('6. Cuenta, contenido del usuario, moderación y reportes QR', '6. Account, user content, moderation, and QR reports', '6. Conta, conteúdo do usuário, moderação e relatórios QR'),
          text: [
            tr(
              'Eres responsable de la exactitud de la información que ingresas, de custodiar el acceso a tu correo/credenciales y de reportar de inmediato a support@nodyt.com cualquier uso no autorizado. Conservas la titularidad sobre tus bitácoras, documentos, fotografías y cotizaciones.',
              'You are responsible for the accuracy of information you enter, safeguarding access to your email/credentials, and immediately reporting any unauthorized use to support@nodyt.com. You retain ownership of your logbooks, documents, photos, and quotes.',
              'Você é responsável pela exatidão das informações inseridas, pela guarda de acesso ao seu e-mail/credenciais e por comunicar imediatamente a support@nodyt.com qualquer uso não autorizado. Você mantém a titularidade sobre seus diários, documentos, fotos e orçamentos.',
            ),
            tr(
              'Concedes a NODYT LLC una licencia mundial, no exclusiva, libre de regalías y revocable al eliminar tu cuenta para alojar, almacenar, procesar, respaldar y mostrar tu contenido exclusivamente para prestar el servicio, incluyendo la página pública de verificación (/verify) de los reportes QR que tú generes y entregues a terceros. Si detectas contenido ilícito, fraudulento o suplantación en un reporte o cuenta, puedes reportarlo a support@nodyt.com; NODYT LLC podrá retirar dicho contenido y suspender cuentas infractoras.',
              'You grant NODYT LLC a worldwide, non-exclusive, royalty-free license—revocable upon account deletion—to host, store, process, back up, and display your content solely to operate the service, including the public verification page (/verify) for QR reports you generate and deliver to third parties. If you detect unlawful, fraudulent, or impersonating content in a report or account, report it to support@nodyt.com; NODYT LLC may remove such content and suspend offending accounts.',
              'Você concede à NODYT LLC uma licença mundial, não exclusiva, isenta de royalties e revogável com a exclusão da conta para hospedar, armazenar, processar, fazer backup e exibir seu conteúdo exclusivamente para prestar o serviço, incluindo a página pública de verificação (/verify) de relatórios QR gerados e entregues por você a terceiros. Caso identifique conteúdo ilícito, fraudulento ou falsidade ideológica em um relatório ou conta, denuncie para support@nodyt.com; a NODYT LLC poderá remover o conteúdo e suspender contas infratoras.',
            ),
          ],
        },
        {
          id: 'suscripciones',
          title: tr('7. Suscripciones auto-renovables, pagos y reembolsos', '7. Auto-renewable subscriptions, billing, and refunds', '7. Assinaturas auto-renováveis, cobrança e reembolsos'),
          text: [
            tr(
              'Zefyrio ofrece un nivel gratuito y puede ofrecer suscripciones de pago (mensuales o anuales) procesadas mediante Apple In-App Purchase, Google Play Billing o pasarela web autorizada. Antes de confirmar el pago, la pantalla de compra informará el precio exacto, moneda, impuestos aplicables, duración del ciclo y condiciones de renovación.',
              'Zefyrio offers a free tier and may offer paid subscriptions (monthly or annual) processed via Apple In-App Purchase, Google Play Billing, or an authorized web payment processor. Before confirming payment, the purchase screen displays the exact price, currency, applicable taxes, billing cycle length, and renewal terms.',
              'O Zefyrio oferece um plano gratuito e pode oferecer assinaturas pagas (mensais ou anuais) processadas via Apple In-App Purchase, Google Play Billing ou gateway web autorizado. Antes de confirmar o pagamento, a tela de compra informará o preço exato, moeda, impostos aplicáveis, duração do ciclo e condições de renovação.',
            ),
          ],
          bullets: [
            tr('Cargo y renovación automática: El cobro se realiza a tu cuenta de Apple ID, Google Play o método web al confirmar la compra. La suscripción se renueva automáticamente por el mismo período y precio vigente salvo cancelación al menos 24 horas antes del fin del período en curso; el cargo de renovación ocurre dentro de las 24 horas previas al vencimiento.', 'Billing and auto-renewal: Payment is charged to your Apple ID, Google Play account, or web payment method at confirmation of purchase. Subscriptions automatically renew for the same duration and current price unless canceled at least 24 hours before the end of the current period; the renewal charge occurs within 24 hours prior to period end.', 'Cobrança e renovação automática: A cobrança é feita na sua conta Apple ID, Google Play ou método web na confirmação da compra. A assinatura renova-se automaticamente pelo mesmo período e preço vigente, salvo cancelamento com pelo menos 24 horas de antecedência; a cobrança da renovação ocorre nas 24 horas anteriores ao vencimento.'),
            tr('Cómo cancelar: En iOS: Ajustes → [tu nombre] → Suscripciones → Zefyrio. En Android: Google Play Store → Pagos y suscripciones → Suscripciones → Zefyrio. En web: sección de facturación o support@nodyt.com. No es posible cancelar un período ya iniciado a mitad de ciclo; conservarás acceso hasta finalizar el período pagado.', 'How to cancel: On iOS: Settings → [your name] → Subscriptions → Zefyrio. On Android: Google Play Store → Payments & subscriptions → Subscriptions → Zefyrio. On web: billing settings or support@nodyt.com. Active periods cannot be canceled mid-cycle; access continues until the end of the paid period.', 'Como cancelar: No iOS: Ajustes → [seu nome] → Assinaturas → Zefyrio. No Android: Google Play Store → Pagamentos e assinaturas → Assinaturas → Zefyrio. Na web: configurações de cobrança ou support@nodyt.com. Não há cancelamento proporcional no meio do ciclo; o acesso permanece até o fim do período pago.'),
            tr('Pruebas gratuitas: Si se ofrece prueba gratuita y adquieres una suscripción antes de concluir, el tiempo restante de la prueba se pierde al activarse el pago.', 'Free trials: If a free trial is offered and you purchase a subscription before it ends, any unused portion of the free trial is forfeited.', 'Testes gratuitos: Se um teste gratuito for oferecido e você assinar antes do término, a parte não utilizada do teste será perdida.'),
            tr('Reembolsos y retracto legal: Los reembolsos de compras realizadas en Apple App Store o Google Play se gestionan a través de dichas tiendas. Sin perjuicio de ello, respetamos el derecho legal de retracto/arrepentimiento aplicable en cada país (Colombia: Art. 47 Ley 1480/2011; Brasil: Art. 49 CDC dentro de 7 días; México y Honduras conforme a la ley vigente).', 'Refunds and statutory withdrawal: Refunds for purchases made via Apple App Store or Google Play are handled through those stores. Without prejudice thereto, we honor mandatory statutory withdrawal/cooling-off rights in each country (Colombia: Art. 47 Law 1480/2011; Brazil: Art. 49 CDC within 7 days; Mexico and Honduras as provided by law).', 'Reembolsos e arrependimento legal: Reembolsos de compras feitas na Apple App Store ou Google Play são tratados pelas respectivas lojas. Sem prejuízo, respeitamos o direito legal de arrependimento aplicável em cada país (Colômbia: Art. 47 Lei 1480/2011; Brasil: Art. 49 CDC em até 7 dias; México e Honduras conforme a lei).'),
          ],
        },
        {
          id: 'uso-prohibido',
          title: tr('8. Conductas prohibidas y abuso', '8. Prohibited conduct and abuse', '8. Condutas proibidas e abuso'),
          text: [
            tr('Queda prohibido utilizar Zefyrio para:', 'You are prohibited from using Zefyrio to:', 'É proibido utilizar o Zefyrio para:'),
          ],
          bullets: [
            tr('Planear o ejecutar operaciones ilegales, invadir espacio aéreo restringido o vulnerar la privacidad de terceros.', 'Plan or execute illegal operations, enter restricted airspace, or infringe third-party privacy.', 'Planejar ou executar operações ilegais, invadir espaço aéreo restrito ou violar a privacidade de terceiros.'),
            tr('Falsificar bitácoras, licencias, seguros o reportes QR verificables.', 'Forge logbooks, licenses, insurance records, or verifiable QR reports.', 'Falsificar diários de bordo, licenças, seguros ou relatórios QR verificáveis.'),
            tr('Ejecutar scraping, bots automatizados, ataques de denegación de servicio, eludir límites de tasa o intentar acceder a datos de otros usuarios.', 'Run scraping, automated bots, denial-of-service attacks, bypass rate limits, or attempt to access other users’ data.', 'Executar scraping, bots automatizados, ataques de negação de serviço, contornar limites de taxa ou tentar acessar dados de outros usuários.'),
            tr('Infringir controles de exportación o sanciones económicas de Estados Unidos (OFAC / EAR).', 'Violate US export controls or economic sanctions (OFAC / EAR).', 'Violar controles de exportação ou sanções econômicas dos Estados Unidos (OFAC / EAR).'),
          ],
        },
        {
          id: 'propiedad',
          title: tr('9. Propiedad intelectual y avisos DMCA', '9. Intellectual property and DMCA notices', '9. Propriedade intelectual e notificações DMCA'),
          text: [
            tr(
              'Todos los derechos sobre el software, diseño, interfaz, marca «Zefyrio», logotipos, gráficos y compilaciones pertenecen a NODYT LLC o a sus licenciantes. Para reportar presuntas infracciones de derechos de autor (DMCA, 17 U.S.C. § 512, o normativa equivalente), envía notificación escrita a contact@nodyt.com.',
              'All rights in the software, design, interface, “Zefyrio” trademark, logos, graphics, and compilations belong to NODYT LLC or its licensors. To report alleged copyright infringement (DMCA, 17 U.S.C. § 512, or equivalent law), send written notice to contact@nodyt.com.',
              'Todos os direitos sobre o software, design, interface, marca «Zefyrio», logotipos, gráficos e compilações pertencem à NODYT LLC ou a seus licenciadores. Para relatar supostas violações de direitos autorais (DMCA, 17 U.S.C. § 512, ou lei equivalente), envie notificação por escrito para contact@nodyt.com.',
            ),
          ],
        },
        {
          id: 'plataformas',
          title: tr('10. Condiciones aplicables a descargas desde App Store y Google Play', '10. Terms for downloads from Apple App Store and Google Play', '10. Condições aplicáveis a downloads da App Store e Google Play'),
          text: [
            tr(
              'Si obtienes Zefyrio a través de Apple App Store o Google Play Store, aplican adicionalmente las siguientes estipulaciones:',
              'If you obtain Zefyrio through the Apple App Store or Google Play Store, the following terms also apply:',
              'Se você obtiver o Zefyrio pela Apple App Store ou Google Play Store, aplicam-se adicionalmente as seguintes disposições:',
            ),
          ],
          bullets: [
            tr('Acuerdo exclusivo con NODYT LLC: Este EULA se celebra únicamente entre tú y NODYT LLC, y no con Apple Inc. ni Google LLC. NODYT LLC es la única responsable de Zefyrio, su contenido, mantenimiento y soporte técnico (support@nodyt.com).', 'Agreement solely with NODYT LLC: This EULA is solely between you and NODYT LLC, and not Apple Inc. or Google LLC. NODYT LLC is solely responsible for Zefyrio, its content, maintenance, and technical support (support@nodyt.com).', 'Contrato exclusivo com a NODYT LLC: Este EULA é celebrado exclusivamente entre você e a NODYT LLC, e não com Apple Inc. ou Google LLC. A NODYT LLC é a única responsável pelo Zefyrio, seu conteúdo, manutenção e suporte técnico (support@nodyt.com).'),
            tr('Sin obligación de mantenimiento de Apple/Google: Apple y Google no tienen obligación alguna de brindar servicios de mantenimiento o soporte para la aplicación.', 'No maintenance obligation by Apple/Google: Apple and Google have no obligation whatsoever to provide any maintenance or support services for the application.', 'Sem obrigação de manutenção pela Apple/Google: Apple e Google não têm qualquer obrigação de fornecer serviços de manutenção ou suporte para o aplicativo.'),
            tr('Garantía y reclamaciones de producto/PI: En caso de incumplimiento de alguna garantía aplicable no excluible, podrás notificar a Apple para obtener el reembolso del precio de compra (si aplica); en la máxima medida permitida por ley, Apple no tendrá ninguna otra obligación de garantía. NODYT LLC es responsable de atender reclamaciones por responsabilidad de producto, cumplimiento legal/regulatorio o propiedad intelectual.', 'Warranty and product/IP claims: If the app fails to conform to any applicable non-excludable warranty, you may notify Apple for a refund of the purchase price (if applicable); to the maximum extent permitted by law, Apple will have no other warranty obligation. NODYT LLC is responsible for addressing product liability, legal/regulatory compliance, or IP infringement claims.', 'Garantia e reclamações de produto/PI: Em caso de descumprimento de garantia aplicável não excludente, você poderá notificar a Apple para reembolso do preço de compra (se aplicável); na máxima extensão permitida por lei, a Apple não terá outra obrigação de garantia. A NODYT LLC é responsável por reclamações de produto, conformidade legal/regulatória ou propriedade intelectual.'),
            tr('Tercero beneficiario (Apple): Aceptas que Apple Inc. y sus subsidiarias son terceros beneficiarios de este EULA respecto de la versión iOS, y que tras tu aceptación Apple tendrá derecho a exigirte el cumplimiento de este EULA como tercero beneficiario.', 'Third-party beneficiary (Apple): You acknowledge and agree that Apple Inc. and its subsidiaries are third-party beneficiaries of this EULA for the iOS version, and upon your acceptance Apple will have the right to enforce this EULA against you as a third-party beneficiary.', 'Terceiro beneficiário (Apple): Você concorda que a Apple Inc. e suas subsidiárias são terceiras beneficiárias deste EULA para a versão iOS, e que após sua aceitação a Apple terá o direito de exigir o cumprimento deste EULA perante você como terceira beneficiária.'),
            tr('Declaración de exportaciones y sanciones: Declaras que no resides en un país sujeto a embargo de EE. UU. ni figuras en listas gubernamentales de personas prohibidas o restringidas.', 'Export & sanctions representation: You represent that you are not located in a US-embargoed country and are not on any US Government list of prohibited or restricted parties.', 'Declaração de exportação e sanções: Você declara não residir em país sujeito a embargo dos EUA nem constar em listas governamentais de pessoas proibidas ou restritas.'),
          ],
        },
        {
          id: 'responsabilidad',
          title: tr('11. Garantías, limitación de responsabilidad, indemnidad y fuerza mayor', '11. Warranties, limitation of liability, indemnification, and force majeure', '11. Garantias, limitação de responsabilidade, indenização e força maior'),
          text: [
            tr(
              'El servicio se ofrece «TAL CUAL» («AS IS») y «SEGÚN DISPONIBILIDAD» («AS AVAILABLE»), sin garantías de disponibilidad continua ni exactitud absoluta de datos meteorológicos/aeronáuticos externos. NODYT LLC no será responsable por eventos de fuerza mayor o caso fortuito (fallos de proveedores de telecomunicaciones, satélites, fuentes meteorológicas o desastres naturales).',
              'The service is provided “AS IS” and “AS AVAILABLE,” without warranties of uninterrupted availability or absolute accuracy of external weather/aeronautical data. NODYT LLC shall not be liable for force majeure events (telecom outages, satellite disruptions, weather source failures, or natural disasters).',
              'O serviço é fornecido «NO ESTADO EM QUE SE ENCONTRA» («AS IS») e «CONFORME DISPONIBILIDADE» («AS AVAILABLE»), sem garantias de disponibilidade contínua ou exatidão absoluta de dados meteorológicos/aeronáuticos externos. A NODYT LLC não será responsável por eventos de força maior (falhas de telecomunicações, satélites, fontes climáticas ou desastres naturais).',
            ),
            tr(
              'Hasta el máximo permitido por ley, NODYT LLC no responderá por daños indirectos, lucro cesante, pérdida de aeronaves, sanciones administrativas o daños a terceros. Nuestra responsabilidad total agregada se limita al mayor entre los importes pagados en los últimos 12 meses o USD $50, salvo dolo, culpa grave o derechos irrenunciables del consumidor. Aceptas mantener indemne a NODYT LLC frente a reclamos derivados de tu uso ilícito o incumplimiento normativo.',
              'To the maximum extent permitted by law, NODYT LLC is not liable for indirect damages, lost profits, aircraft loss, regulatory fines, or third-party damages. Our total aggregate liability is limited to the greater of fees paid in the preceding 12 months or USD $50, except for willful misconduct, gross negligence, or non-waivable consumer rights. You agree to indemnify NODYT LLC against claims arising from your unlawful use or regulatory non-compliance.',
              'Na máxima extensão permitida por lei, a NODYT LLC não responderá por danos indiretos, lucros cessantes, perda de aeronaves, multas administrativas ou danos a terceiros. Nossa responsabilidade total agregada limita-se ao maior valor entre os montantes pagos nos últimos 12 meses ou USD $50, salvo dolo, culpa grave ou direitos irrenunciáveis do consumidor. Você concorda em indenizar a NODYT LLC por reclamações decorrentes de seu uso ilícito ou descumprimento normativo.',
            ),
          ],
        },
        {
          id: 'terminacion-cambios',
          title: tr('12. Terminación, eliminación de cuenta y cambios', '12. Termination, account deletion, and modifications', '12. Rescisão, exclusão de conta e alterações'),
          text: [
            tr(
              'Puedes eliminar tu cuenta en cualquier momento desde la app (Perfil → Configuración y límites → Eliminar mi cuenta) o mediante /cuenta/eliminar. Podemos suspender o cancelar cuentas que violen estos términos. Las cláusulas de propiedad intelectual, descargo aeronáutico, limitación de responsabilidad, indemnidad y ley aplicable sobrevivirán a la terminación.',
              'You may delete your account at any time in the app (Profile → Settings & limits → Delete my account) or via /cuenta/eliminar. We may suspend or terminate accounts that breach these terms. Provisions regarding IP, aeronautical disclaimer, limitation of liability, indemnification, and governing law survive termination.',
              'Você pode excluir sua conta a qualquer momento no aplicativo (Perfil → Configurações e limites → Excluir minha conta) ou via /cuenta/eliminar. Podemos suspender ou encerrar contas que violem estes termos. As cláusulas de PI, isenção aeronáutica, limitação de responsabilidade, indenização e lei aplicável sobrevivem à rescisão.',
            ),
          ],
        },
        {
          id: 'ley-pais',
          title: tr('13. Ley aplicable, resolución de disputas y protección al consumidor por país', '13. Governing law, dispute resolution, and consumer protection by country', '13. Lei aplicável, resolução de disputas e proteção ao consumidor por país'),
          text: [
            tr(
              'Antes de iniciar cualquier acción formal, te invitamos a contactarnos en contact@nodyt.com para intentar resolver cualquier desacuerdo de buena fe en un plazo de 30 días. Estos términos se rigen por las leyes del Estado de Florida, EE. UU. (sin conflicto de leyes), sin perjuicio de las normas imperativas de orden público y protección al consumidor de tu país:',
              'Before initiating formal proceedings, please contact us at contact@nodyt.com so we may attempt to resolve any dispute in good faith within 30 days. These terms are governed by the laws of the State of Florida, USA (without conflict-of-law rules), without prejudice to mandatory public-policy and consumer-protection rules of your country:',
              'Antes de iniciar qualquer procedimento formal, entre em contato pelo e-mail contact@nodyt.com para tentarmos resolver qualquer divergência de boa-fé em até 30 dias. Estes termos são regidos pelas leis do Estado da Flórida, EUA (sem normas de conflito de leis), sem prejuízo das normas imperativas de ordem pública e proteção ao consumidor do seu país:',
            ),
          ],
          bullets: [
            tr('Colombia: Estatuto del Consumidor (Ley 1480 de 2011) y Ley 527 de 1999.', 'Colombia: Consumer Statute (Law 1480 of 2011) and Law 527 of 1999.', 'Colômbia: Estatuto do Consumidor (Lei 1480 de 2011) e Lei 527 de 1999.'),
            tr('Brasil: Código de Defesa do Consumidor (Lei nº 8.078/1990) y Marco Civil da Internet (Lei nº 12.965/2014), preservado el foro del domicilio del consumidor en Brasil.', 'Brazil: Consumer Defense Code (Law No. 8.078/1990) and Internet Civil Framework (Law No. 12.965/2014), preserving consumer domicile venue in Brazil.', 'Brasil: Código de Defesa do Consumidor (Lei nº 8.078/1990) e Marco Civil da Internet (Lei nº 12.965/2014), preservado o foro do domicílio do consumidor no Brasil.'),
            tr('México: Ley Federal de Protección al Consumidor (LFPC), Código de Comercio y competencia de PROFECO.', 'Mexico: Federal Consumer Protection Law (LFPC), Commercial Code, and PROFECO jurisdiction.', 'México: Lei Federal de Proteção ao Consumidor (LFPC), Código Comercial e competência da PROFECO.'),
            tr('Honduras: Ley de Protección al Consumidor (Decreto 24-2008) y Ley sobre Firmas Electrónicas (Decreto 149-2013).', 'Honduras: Consumer Protection Law (Decree 24-2008) and Electronic Signatures Law (Decree 149-2013).', 'Honduras: Lei de Proteção ao Consumidor (Decreto 24-2008) e Lei sobre Assinaturas Eletrônicas (Decreto 149-2013).'),
            tr('Estados Unidos: Tribunales estatales o federales del Condado de Pinellas, Florida, o tribunales de menor cuantía (small claims). En la medida permitida por la ley estadounidense, cualquier disputa se resolverá de manera individual y no mediante demanda colectiva.', 'United States: State or federal courts in Pinellas County, Florida, or eligible small claims courts. To the extent permitted by US law, disputes shall be resolved on an individual basis and not as a class action.', 'Estados Unidos: Tribunais estaduais ou federais do Condado de Pinellas, Flórida, ou juizados de pequenas causas (small claims). Na medida permitida pela lei americana, disputas serão resolvidas individualmente e não por ação coletiva.'),
          ],
        },
        {
          id: 'generales',
          title: tr('14. Idioma, divisibilidad, cesión y contacto', '14. Language, severability, assignment, and contact', '14. Idioma, divisibilidade, cessão e contato'),
          text: [
            tr(
              'Este documento está disponible en español, inglés y portugués; en relaciones de consumo locales prevalecerá la versión en el idioma oficial exigido por la ley del consumidor aplicable. Si alguna cláusula fuera inválida, las demás seguirán vigentes. NODYT LLC podrá ceder este contrato en caso de fusión o reorganización societaria manteniendo tus derechos. Contacto: support@nodyt.com / contact@nodyt.com.',
              'This document is available in Spanish, English, and Portuguese; in local consumer relationships, the official language version required by applicable consumer law prevails. If any clause is held invalid, the remainder stays in effect. NODYT LLC may assign this agreement in a merger or corporate reorganization while preserving your rights. Contact: support@nodyt.com / contact@nodyt.com.',
              'Este documento está disponível em espanhol, inglês e português; nas relações de consumo locais prevalecerá o idioma oficial exigido pela legislação aplicável. Se qualquer cláusula for inválida, as demais permanecem em vigor. A NODYT LLC poderá ceder este contrato em caso de fusão ou reorganização preservando seus direitos. Contato: support@nodyt.com / contact@nodyt.com.',
            ),
          ],
        },
      ]}
    />
  );
}
